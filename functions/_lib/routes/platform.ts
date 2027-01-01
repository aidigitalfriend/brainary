import { generateCompletion } from '../ai';
import { getAuthenticatedUser } from '../auth';
import { errorResponse, jsonResponse, readJsonBody, safeJsonParse } from '../http';
import type { Env } from '../types';

// ============================================================================
// CRYPTO HELPERS (AES-256-GCM for deploy_credentials)
// ============================================================================

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function getCredentialKey(env: Env): Promise<CryptoKey> {
  const seed =
    env.STRIPE_WEBHOOK_SECRET ||
    env.STRIPE_SECRET_KEY ||
    env.GEMINI_API_KEY ||
    env.OPENAI_API_KEY ||
    'brainary-d1-credential-encryption-seed-v1';
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(seed));
  return crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
}

async function encryptToken(env: Env, plaintext: string): Promise<{ cipher: string; iv: string }> {
  const key = await getCredentialKey(env);
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const encrypted = await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    new TextEncoder().encode(plaintext)
  );
  return {
    cipher: bytesToBase64(new Uint8Array(encrypted)),
    iv: bytesToBase64(iv),
  };
}

async function decryptToken(env: Env, cipherB64: string, ivB64: string): Promise<string> {
  const key = await getCredentialKey(env);
  const iv = base64ToBytes(ivB64);
  const cipher = base64ToBytes(cipherB64);
  const decrypted = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: iv as unknown as BufferSource },
    key,
    cipher as unknown as BufferSource
  );
  return new TextDecoder().decode(decrypted);
}

// ============================================================================
// REAL PROVIDER TOKEN VALIDATION
// ============================================================================

async function validateProviderToken(
  provider: string,
  token: string
): Promise<{ valid: boolean; username: string | null; error?: string }> {
  const upper = provider.toUpperCase();
  try {
    if (upper === 'VERCEL') {
      const res = await fetch('https://api.vercel.com/v2/user', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return { valid: false, username: null, error: `Vercel rejected token (HTTP ${res.status}).` };
      const data: any = await res.json();
      return { valid: true, username: data?.user?.username || data?.user?.email || 'Vercel User' };
    }

    if (upper === 'NETLIFY') {
      const res = await fetch('https://api.netlify.com/api/v1/user', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return { valid: false, username: null, error: `Netlify rejected token (HTTP ${res.status}).` };
      const data: any = await res.json();
      return { valid: true, username: data?.slug || data?.email || data?.full_name || 'Netlify User' };
    }

    if (upper === 'GITHUB') {
      const res = await fetch('https://api.github.com/user', {
        headers: {
          Authorization: `Bearer ${token}`,
          'User-Agent': 'Brainary-Canvas/2.0',
          Accept: 'application/vnd.github+json',
        },
      });
      if (!res.ok) return { valid: false, username: null, error: `GitHub rejected token (HTTP ${res.status}).` };
      const data: any = await res.json();
      return { valid: true, username: data?.login || data?.name || 'GitHub User' };
    }

    if (upper === 'CLOUDFLARE') {
      const res = await fetch('https://api.cloudflare.com/client/v4/user/tokens/verify', {
        headers: { Authorization: `Bearer ${token}` },
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || !data?.success) {
        return { valid: false, username: null, error: 'Cloudflare API token verification failed.' };
      }
      return { valid: true, username: data?.result?.status === 'active' ? 'Active CF Token' : 'Cloudflare User' };
    }

    if (upper === 'RAILWAY') {
      const res = await fetch('https://backboard.railway.app/graphql/v2', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ query: 'query { me { email name } }' }),
      });
      const data: any = await res.json().catch(() => ({}));
      if (!res.ok || data?.errors || !data?.data?.me) {
        return { valid: false, username: null, error: 'Railway rejected API token.' };
      }
      return { valid: true, username: data.data.me.name || data.data.me.email || 'Railway User' };
    }

    return { valid: false, username: null, error: `Unsupported provider: ${provider}` };
  } catch (err: any) {
    return { valid: false, username: null, error: err?.message || 'Upstream validation request failed.' };
  }
}

// ============================================================================
// REAL BUILD / STATIC VALIDATION & MINIFICATION
// ============================================================================

function minifyContent(path: string, content: string): string {
  const ext = path.split('.').pop()?.toLowerCase() || '';
  if (ext === 'html' || ext === 'htm') {
    return content
      .replace(/<!--(?!\[if)[\s\S]*?-->/g, '')
      .replace(/>\s+</g, '><')
      .trim();
  }
  if (ext === 'css') {
    return content
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ')
      .replace(/\s*([{}:;,])\s*/g, '$1')
      .trim();
  }
  if (ext === 'json') {
    try {
      return JSON.stringify(JSON.parse(content));
    } catch {
      return content;
    }
  }
  if (ext === 'js' || ext === 'ts') {
    return content
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/^\s+/gm, '')
      .replace(/\n{2,}/g, '\n')
      .trim();
  }
  return content;
}

function checkBalancedBraces(content: string): boolean {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  let inTemplate = false;
  for (let i = 0; i < content.length; i++) {
    const ch = content[i];
    const prev = i > 0 ? content[i - 1] : '';
    if (prev === '\\') continue;
    if (!inDouble && !inTemplate && ch === "'") inSingle = !inSingle;
    else if (!inSingle && !inTemplate && ch === '"') inDouble = !inDouble;
    else if (!inSingle && !inDouble && ch === '`') inTemplate = !inTemplate;
    else if (!inSingle && !inDouble && !inTemplate) {
      if (ch === '{') depth++;
      else if (ch === '}') depth--;
      if (depth < 0) return false;
    }
  }
  return depth === 0;
}

// ============================================================================
// REAL TOOL RUNTIME CHECKS & DETERMINISTIC EDGE TOOLS
// ============================================================================

const EXTERNAL_RUNTIME_PREFIXES: Array<{ match: RegExp; requirement: string }> = [
  {
    match: /^(docker|container|compose|k8s|kubernetes)/i,
    requirement:
      'Requires a connected Docker daemon or container host. Cloudflare Pages Functions run in V8 isolates without a local Docker socket.',
  },
  {
    match: /^(video|ffmpeg|transcode|runway|sora|luma)/i,
    requirement:
      'Requires an external media processing worker (FFmpeg) or configured video generation API key (e.g. RUNWAY_API_KEY).',
  },
  {
    match: /^(ssh|shell_exec|bash_exec|terminal|aws_|gcp_|azure_)/i,
    requirement:
      'Requires external cloud CLI credentials or a dedicated remote compute runner.',
  },
];

async function runDeterministicTool(
  tool: string,
  input: Record<string, any>
): Promise<{ handled: boolean; success: boolean; result: unknown }> {
  const id = tool.toLowerCase();

  // Real HTTP / URL inspection tools
  if (
    id.includes('http') ||
    id.includes('fetch') ||
    id.includes('api_test') ||
    id.includes('url_check') ||
    id.includes('ping') ||
    id.includes('scrape') ||
    id.includes('seo_audit')
  ) {
    const rawUrl = String(input.url || input.endpoint || input.target || '').trim();
    if (rawUrl && /^https?:\/\//i.test(rawUrl)) {
      const method = String(input.method || 'GET').toUpperCase();
      const started = Date.now();
      try {
        const res = await fetch(rawUrl, {
          method,
          headers:
            input.headers && typeof input.headers === 'object'
              ? input.headers
              : { 'User-Agent': 'Brainary-Studio-Edge/2.0' },
          ...(method !== 'GET' && method !== 'HEAD' && input.body
            ? { body: typeof input.body === 'string' ? input.body : JSON.stringify(input.body) }
            : {}),
        });
        const text = await res.text();
        const titleMatch = text.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
        const descMatch = text.match(/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)["']/i);
        const headersObj: Record<string, string> = {};
        res.headers.forEach((v, k) => {
          headersObj[k] = v;
        });
        return {
          handled: true,
          success: res.ok,
          result: {
            url: rawUrl,
            method,
            status: res.status,
            statusText: res.statusText,
            latencyMs: Date.now() - started,
            contentType: res.headers.get('content-type'),
            contentLength: text.length,
            ...(titleMatch ? { pageTitle: titleMatch[1].trim() } : {}),
            ...(descMatch ? { metaDescription: descMatch[1].trim() } : {}),
            headers: headersObj,
            bodyPreview: text.slice(0, 3000),
          },
        };
      } catch (err: any) {
        return {
          handled: true,
          success: false,
          result: { url: rawUrl, error: err?.message || 'HTTP request failed' },
        };
      }
    }
  }

  // Real SHA-256 / Hash / Base64 / UUID / JWT inspection
  if (id.includes('hash') || id.includes('sha256') || id.includes('checksum')) {
    const text = String(input.text || input.input || input.data || '');
    const algo = String(input.algorithm || 'SHA-256').toUpperCase();
    const safeAlgo = ['SHA-1', 'SHA-256', 'SHA-384', 'SHA-512'].includes(algo) ? algo : 'SHA-256';
    const digest = await crypto.subtle.digest(safeAlgo, new TextEncoder().encode(text));
    const hex = Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
    return {
      handled: true,
      success: true,
      result: { algorithm: safeAlgo, inputLength: text.length, hex },
    };
  }

  if (id.includes('jwt') && (input.token || input.jwt)) {
    const token = String(input.token || input.jwt).trim();
    const parts = token.split('.');
    if (parts.length >= 2) {
      try {
        const decodePart = (p: string) =>
          JSON.parse(atob(p.replace(/-/g, '+').replace(/_/g, '/')));
        return {
          handled: true,
          success: true,
          result: {
            header: decodePart(parts[0]),
            payload: decodePart(parts[1]),
            hasSignature: Boolean(parts[2]),
          },
        };
      } catch {
        return { handled: true, success: false, result: { error: 'Invalid JWT format' } };
      }
    }
  }

  if (id.includes('json') && (input.json || input.code || input.text)) {
    const raw = String(input.json || input.code || input.text);
    try {
      const parsed = JSON.parse(raw);
      return {
        handled: true,
        success: true,
        result: {
          valid: true,
          formatted: JSON.stringify(parsed, null, 2),
          minified: JSON.stringify(parsed),
          keys: typeof parsed === 'object' && parsed ? Object.keys(parsed) : [],
        },
      };
    } catch (err: any) {
      return {
        handled: true,
        success: false,
        result: { valid: false, error: err?.message || 'Invalid JSON' },
      };
    }
  }

  if (id.includes('regex') && input.pattern) {
    try {
      const regex = new RegExp(String(input.pattern), String(input.flags || 'g'));
      const target = String(input.text || input.input || '');
      const matches = Array.from(target.matchAll(regex)).map((m) => ({
        match: m[0],
        index: m.index,
        groups: m.slice(1),
      }));
      return {
        handled: true,
        success: true,
        result: { pattern: String(input.pattern), flags: String(input.flags || 'g'), matchCount: matches.length, matches },
      };
    } catch (err: any) {
      return { handled: true, success: false, result: { error: err?.message || 'Invalid regular expression' } };
    }
  }

  return { handled: false, success: false, result: null };
}

// ============================================================================
// MAIN PLATFORM ROUTER
// ============================================================================

export async function handlePlatformRoutes(
  request: Request,
  env: Env,
  segments: string[]
): Promise<Response | null> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);
  const origin = env.APP_URL?.trim().replace(/\/+$/, '') || url.origin;

  // =========================================================================
  // 1. REAL BUILD, STATIC ANALYSIS & BUNDLING (POST /api/canvas/build)
  // =========================================================================
  if (segments[0] === 'canvas' && segments[1] === 'build' && method === 'POST') {
    const startedAt = Date.now();
    const body = await readJsonBody<{
      files?: Record<string, string>;
      minify?: boolean;
      sourceMaps?: boolean;
      analyzeBundle?: boolean;
    }>(request);

    const rawFiles = body?.files || {};
    const entries = Object.entries(rawFiles).filter(
      ([p, c]) => p && typeof c === 'string'
    );

    if (entries.length === 0) {
      return errorResponse('No workspace files to build. Generate or load a project first.', 400);
    }

    const minify = body?.minify !== false;
    const logs: Array<{ type: 'info' | 'warning' | 'error' | 'success'; message: string }> = [];
    const minifiedFiles: Record<string, string> = {};
    const fileStats: Array<{ path: string; rawBytes: number; outputBytes: number; type: string }> = [];
    const allPaths = new Set(entries.map(([p]) => p.replace(/^\/+/, '')));
    const htmlPages: string[] = [];
    let errorCount = 0;
    let warningCount = 0;
    let totalRawBytes = 0;
    let totalOutputBytes = 0;

    logs.push({ type: 'info', message: `Scanning ${entries.length} workspace file(s)...` });

    for (const [rawPath, content] of entries) {
      const path = rawPath.replace(/^\/+/, '');
      const ext = path.split('.').pop()?.toLowerCase() || 'txt';
      const rawBytes = new TextEncoder().encode(content).length;
      totalRawBytes += rawBytes;

      // Real validation per file type
      if (ext === 'html' || ext === 'htm') {
        htmlPages.push(path);
        const lower = content.toLowerCase();
        if (!lower.includes('<html') && !lower.includes('<!doctype')) {
          warningCount++;
          logs.push({ type: 'warning', message: `${path}: missing <!DOCTYPE html> or <html> root element.` });
        }
        // Check local href/src references against workspace files
        const refRegex = /(?:href|src)=["']([^"'#?]+)["']/gi;
        let refMatch: RegExpExecArray | null;
        while ((refMatch = refRegex.exec(content)) !== null) {
          const ref = refMatch[1].trim();
          if (
            !ref ||
            /^https?:\/\//i.test(ref) ||
            ref.startsWith('//') ||
            ref.startsWith('data:') ||
            ref.startsWith('mailto:') ||
            ref.startsWith('tel:') ||
            ref.startsWith('/api/')
          ) {
            continue;
          }
          const normalizedRef = ref.replace(/^(\.\/|\/)+/, '');
          if (!allPaths.has(normalizedRef)) {
            warningCount++;
            logs.push({ type: 'warning', message: `${path}: local reference "${ref}" not found in workspace.` });
          }
        }
      } else if (ext === 'json') {
        try {
          JSON.parse(content);
        } catch (err: any) {
          errorCount++;
          logs.push({ type: 'error', message: `${path}: JSON syntax error — ${err?.message}` });
        }
      } else if (ext === 'css' || ext === 'js' || ext === 'ts' || ext === 'jsx' || ext === 'tsx') {
        if (!checkBalancedBraces(content)) {
          errorCount++;
          logs.push({ type: 'error', message: `${path}: unbalanced curly braces "{ }" detected.` });
        }
      }

      const output = minify ? minifyContent(path, content) : content;
      minifiedFiles[path] = output;
      const outputBytes = new TextEncoder().encode(output).length;
      totalOutputBytes += outputBytes;
      fileStats.push({ path, rawBytes, outputBytes, type: ext });
    }

    if (body?.analyzeBundle) {
      const largest = [...fileStats].sort((a, b) => b.outputBytes - a.outputBytes)[0];
      if (largest) {
        logs.push({
          type: 'info',
          message: `Bundle analysis: largest asset is ${largest.path} (${(largest.outputBytes / 1024).toFixed(2)} KB)`,
        });
      }
    }

    const savingsBytes = Math.max(0, totalRawBytes - totalOutputBytes);
    const savingsPercent = totalRawBytes > 0 ? Math.round((savingsBytes / totalRawBytes) * 100) : 0;

    if (errorCount > 0) {
      logs.push({
        type: 'error',
        message: `Build failed with ${errorCount} error(s) and ${warningCount} warning(s).`,
      });
    } else {
      logs.push({
        type: 'success',
        message: `Build passed in ${Date.now() - startedAt}ms — ${entries.length} file(s), ${(totalOutputBytes / 1024).toFixed(2)} KB${minify ? ` (saved ${savingsPercent}%)` : ''}${warningCount ? `, ${warningCount} warning(s)` : ''}.`,
      });
    }

    return jsonResponse({
      success: errorCount === 0,
      status: errorCount === 0 ? 'success' : 'failed',
      logs,
      stats: {
        fileCount: entries.length,
        htmlPages,
        totalBytes: totalRawBytes,
        outputBytes: totalOutputBytes,
        savingsBytes,
        savingsPercent,
        errorCount,
        warningCount,
        files: fileStats,
      },
      minifiedFiles,
      durationMs: Date.now() - startedAt,
    });
  }

  // =========================================================================
  // 2. REAL DEPLOY CREDENTIALS (AES-256-GCM in D1 + Live Upstream Validation)
  // =========================================================================
  if (segments[0] === 'credentials') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    // GET /api/credentials
    if (segments.length === 1 && method === 'GET') {
      const rows = await env.DB.prepare(
        `SELECT id, provider, label, username, is_valid, extras_json, last_validated_at, created_at
         FROM deploy_credentials WHERE user_id = ? ORDER BY created_at DESC`
      )
        .bind(user.id)
        .all<any>();

      return jsonResponse({
        success: true,
        credentials: (rows.results || []).map((r: any) => ({
          id: r.id,
          provider: r.provider,
          label: r.label,
          username: r.username,
          isValid: Boolean(r.is_valid),
          extras: safeJsonParse(r.extras_json, null),
          lastValidatedAt: r.last_validated_at,
          createdAt: r.created_at,
        })),
      });
    }

    // POST /api/credentials (validate live + encrypt + store)
    if (segments.length === 1 && method === 'POST') {
      const body = await readJsonBody<{
        provider?: string;
        token?: string;
        label?: string;
        extras?: Record<string, string>;
      }>(request);

      const provider = (body?.provider || '').trim().toUpperCase();
      const token = (body?.token || '').trim();
      if (!provider || !token) {
        return errorResponse('Provider and API token are required.', 400);
      }

      const validation = await validateProviderToken(provider, token);
      if (!validation.valid) {
        return errorResponse(validation.error || `Invalid ${provider} token.`, 400);
      }

      const { cipher, iv } = await encryptToken(env, token);
      const id = crypto.randomUUID();

      await env.DB.prepare(
        `INSERT INTO deploy_credentials (
          id, user_id, provider, label, username, token_encrypted, iv, extras_json, is_valid, last_validated_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, datetime('now'), datetime('now'))
        ON CONFLICT(user_id, provider) DO UPDATE SET
          label = excluded.label,
          username = excluded.username,
          token_encrypted = excluded.token_encrypted,
          iv = excluded.iv,
          extras_json = excluded.extras_json,
          is_valid = 1,
          last_validated_at = datetime('now'),
          updated_at = datetime('now')`
      )
        .bind(
          id,
          user.id,
          provider,
          body?.label || provider,
          validation.username,
          cipher,
          iv,
          JSON.stringify(body?.extras || {})
        )
        .run();

      return jsonResponse({
        success: true,
        message: `${provider} connected${validation.username ? ` as ${validation.username}` : ''}!`,
        username: validation.username,
      });
    }

    // POST /api/credentials/deploy (real Vercel / Netlify deployment using decrypted token)
    if (segments[1] === 'deploy' && method === 'POST') {
      const body = await readJsonBody<{
        provider?: string;
        projectName?: string;
        files?: Record<string, string>;
      }>(request);

      const provider = (body?.provider || '').trim().toUpperCase();
      const projectName = (body?.projectName || 'brainary-app')
        .toLowerCase()
        .replace(/[^a-z0-9-]/g, '-')
        .slice(0, 50);
      const files = body?.files || {};

      if (Object.keys(files).length === 0) {
        return errorResponse('No files provided to deploy.', 400);
      }

      const cred = await env.DB.prepare(
        'SELECT token_encrypted, iv, extras_json FROM deploy_credentials WHERE user_id = ? AND provider = ? LIMIT 1'
      )
        .bind(user.id, provider)
        .first<{ token_encrypted: string; iv: string; extras_json: string }>();

      if (!cred) {
        return errorResponse(`No ${provider} credential found. Add your token in Deploy Credentials first.`, 400);
      }

      const token = await decryptToken(env, cred.token_encrypted, cred.iv);

      if (provider === 'VERCEL') {
        const vercelFiles = Object.entries(files).map(([file, data]) => ({
          file: file.replace(/^\/+/, ''),
          data,
        }));
        const res = await fetch('https://api.vercel.com/v13/deployments', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            name: projectName,
            files: vercelFiles,
            projectSettings: { framework: null },
            target: 'production',
          }),
        });
        const data: any = await res.json().catch(() => ({}));
        if (!res.ok || !data?.url) {
          return errorResponse(data?.error?.message || `Vercel deployment failed (HTTP ${res.status}).`, 502);
        }
        return jsonResponse({
          success: true,
          deploymentId: data.id,
          url: data.url.startsWith('http') ? data.url : `https://${data.url}`,
          message: 'Deployed live to Vercel.',
        });
      }

      if (provider === 'NETLIFY') {
        // Create site and upload files via Netlify Digest API
        const siteRes = await fetch('https://api.netlify.com/api/v1/sites', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({}),
        });
        const siteData: any = await siteRes.json().catch(() => ({}));
        if (!siteRes.ok || !siteData?.id) {
          return errorResponse(siteData?.message || `Netlify site creation failed (HTTP ${siteRes.status}).`, 502);
        }

        const fileDigests: Record<string, string> = {};
        const filePayloads: Record<string, string> = {};
        for (const [path, content] of Object.entries(files)) {
          const clean = `/${path.replace(/^\/+/, '')}`;
          const hashBuf = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(content));
          const sha1 = Array.from(new Uint8Array(hashBuf))
            .map((b) => b.toString(16).padStart(2, '0'))
            .join('');
          fileDigests[clean] = sha1;
          filePayloads[clean] = content;
        }

        const deployRes = await fetch(`https://api.netlify.com/api/v1/sites/${siteData.id}/deploys`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ files: fileDigests }),
        });
        const deployData: any = await deployRes.json().catch(() => ({}));
        if (!deployRes.ok || !deployData?.id) {
          return errorResponse(deployData?.message || 'Netlify deploy initialization failed.', 502);
        }

        for (const [clean, content] of Object.entries(filePayloads)) {
          await fetch(`https://api.netlify.com/api/v1/deploys/${deployData.id}/files${clean}`, {
            method: 'PUT',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/octet-stream',
            },
            body: content,
          });
        }

        return jsonResponse({
          success: true,
          deploymentId: deployData.id,
          url: deployData.ssl_url || deployData.deploy_ssl_url || siteData.ssl_url,
          message: 'Deployed live to Netlify.',
        });
      }

      return errorResponse(
        `Direct browser-to-API deployment is live for Brainary Hosting, Vercel, and Netlify. ${provider} requires a Git repository or CLI runner — export your project ZIP or use Brainary Hosting for instant live URLs.`,
        501
      );
    }

    // POST /api/credentials/:provider/validate
    if (segments[1] && segments[2] === 'validate' && method === 'POST') {
      const provider = segments[1].toUpperCase();
      const cred = await env.DB.prepare(
        'SELECT id, token_encrypted, iv FROM deploy_credentials WHERE user_id = ? AND provider = ? LIMIT 1'
      )
        .bind(user.id, provider)
        .first<{ id: string; token_encrypted: string; iv: string }>();
      if (!cred) return errorResponse('Credential not found.', 404);

      const token = await decryptToken(env, cred.token_encrypted, cred.iv);
      const validation = await validateProviderToken(provider, token);

      await env.DB.prepare(
        `UPDATE deploy_credentials
         SET is_valid = ?, username = COALESCE(?, username), last_validated_at = datetime('now'), updated_at = datetime('now')
         WHERE id = ?`
      )
        .bind(validation.valid ? 1 : 0, validation.username, cred.id)
        .run();

      return jsonResponse({
        success: true,
        valid: validation.valid,
        username: validation.username,
        error: validation.error,
      });
    }

    // DELETE /api/credentials/:provider
    if (segments[1] && segments.length === 2 && method === 'DELETE') {
      const provider = segments[1].toUpperCase();
      await env.DB.prepare('DELETE FROM deploy_credentials WHERE user_id = ? AND provider = ?')
        .bind(user.id, provider)
        .run();
      return jsonResponse({ success: true });
    }
  }

  // =========================================================================
  // 3. REAL ASSETS STORAGE IN D1 (/api/assets*)
  // =========================================================================
  if (segments[0] === 'assets') {
    // Public binary serving route: GET /api/assets/:id/raw
    if (segments[1] && segments[2] === 'raw' && method === 'GET') {
      const row = await env.DB.prepare(
        'SELECT name, mime_type, data_base64 FROM user_assets WHERE id = ? LIMIT 1'
      )
        .bind(segments[1])
        .first<{ name: string; mime_type: string; data_base64: string }>();
      if (!row) return errorResponse('Asset not found.', 404);

      const bytes = base64ToBytes(row.data_base64);
      return new Response(bytes as unknown as BodyInit, {
        status: 200,
        headers: {
          'Content-Type': row.mime_type || 'application/octet-stream',
          'Cache-Control': 'public, max-age=31536000, immutable',
          'Content-Disposition': `inline; filename="${row.name.replace(/"/g, '')}"`,
        },
      });
    }

    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    // GET /api/assets
    if (segments.length === 1 && method === 'GET') {
      const rows = await env.DB.prepare(
        `SELECT id, name, type, mime_type, size, created_at
         FROM user_assets WHERE user_id = ? ORDER BY created_at DESC LIMIT 100`
      )
        .bind(user.id)
        .all<any>();

      return jsonResponse({
        success: true,
        assets: (rows.results || []).map((a: any) => ({
          id: a.id,
          name: a.name,
          type: a.type,
          mimeType: a.mime_type,
          size: a.size,
          url: `${origin}/api/assets/${encodeURIComponent(a.id)}/raw`,
          createdAt: a.created_at,
        })),
      });
    }

    // POST /api/assets/upload
    if (segments[1] === 'upload' && method === 'POST') {
      const formData = await request.formData();
      const uploadedFiles = formData.getAll('files');
      if (uploadedFiles.length === 0) {
        const single = formData.get('file');
        if (single) uploadedFiles.push(single);
      }
      if (uploadedFiles.length === 0) {
        return errorResponse('No files uploaded.', 400);
      }

      const MAX_BYTES = 1_500_000; // 1.5 MB per file in D1
      const savedAssets: any[] = [];

      for (const entry of uploadedFiles) {
        if (!(entry instanceof File)) continue;
        if (entry.size > MAX_BYTES) {
          return errorResponse(
            `File "${entry.name}" exceeds the 1.5 MB direct upload limit.`,
            413
          );
        }

        const buf = new Uint8Array(await entry.arrayBuffer());
        const b64 = bytesToBase64(buf);
        const mime = entry.type || 'application/octet-stream';
        const assetType = mime.startsWith('image/')
          ? 'image'
          : mime.startsWith('video/')
            ? 'video'
            : mime.startsWith('audio/')
              ? 'audio'
              : mime.startsWith('font/') || /\.(woff2?|ttf|otf)$/i.test(entry.name)
                ? 'font'
                : 'document';

        const id = crypto.randomUUID();
        await env.DB.prepare(
          `INSERT INTO user_assets (id, user_id, name, type, mime_type, size, data_base64, source_app)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'canvas')`
        )
          .bind(id, user.id, entry.name.slice(0, 180), assetType, mime, entry.size, b64)
          .run();

        savedAssets.push({
          id,
          name: entry.name,
          type: assetType,
          mimeType: mime,
          size: entry.size,
          url: `${origin}/api/assets/${encodeURIComponent(id)}/raw`,
          createdAt: new Date().toISOString(),
        });
      }

      return jsonResponse({ success: true, assets: savedAssets }, 201);
    }

    // DELETE /api/assets/:id
    if (segments[1] && segments.length === 2 && method === 'DELETE') {
      await env.DB.prepare('DELETE FROM user_assets WHERE id = ? AND user_id = ?')
        .bind(segments[1], user.id)
        .run();
      return jsonResponse({ success: true });
    }
  }

  // =========================================================================
  // 4. REAL AGENT TOOL EXECUTION & D1 HISTORY (/api/agent/*)
  // =========================================================================
  if (segments[0] === 'agent') {
    if (segments[1] === 'tools' && method === 'GET') {
      return jsonResponse({
        success: true,
        tools: [
          { id: 'http_request', category: 'api', runtime: 'edge' },
          { id: 'seo_audit', category: 'marketing', runtime: 'edge' },
          { id: 'hash_sha256', category: 'security', runtime: 'edge' },
          { id: 'jwt_inspect', category: 'security', runtime: 'edge' },
          { id: 'json_validate', category: 'code', runtime: 'edge' },
          { id: 'regex_test', category: 'code', runtime: 'edge' },
          { id: 'ai_code_analysis', category: 'ai', runtime: 'llm' },
        ],
      });
    }

    const user = await getAuthenticatedUser(request, env);
    if (!user) {
      if (segments[1] === 'tool-history' && method === 'GET') {
        return jsonResponse({ success: true, items: [] });
      }
      return errorResponse('Authentication required to execute tools.', 401);
    }

    // GET /api/agent/tool-history
    if (segments[1] === 'tool-history' && segments.length === 2 && method === 'GET') {
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 50), 1), 100);
      const rows = await env.DB.prepare(
        `SELECT id, tool, input_json, result_json, success, execution_ms, created_at
         FROM tool_executions WHERE user_id = ? ORDER BY created_at DESC LIMIT ?`
      )
        .bind(user.id, limit)
        .all<any>();

      return jsonResponse({
        success: true,
        items: (rows.results || []).map((r: any) => ({
          id: r.id,
          tool: r.tool,
          input: safeJsonParse(r.input_json, {}),
          result: safeJsonParse(r.result_json, {}),
          success: Boolean(r.success),
          executionMs: Number(r.execution_ms || 0),
          timestamp: Date.parse(r.created_at) || Date.now(),
        })),
      });
    }

    // DELETE /api/agent/tool-history (clear all) or /api/agent/tool-history/:id
    if (segments[1] === 'tool-history' && method === 'DELETE') {
      if (segments[2]) {
        await env.DB.prepare('DELETE FROM tool_executions WHERE id = ? AND user_id = ?')
          .bind(segments[2], user.id)
          .run();
      } else {
        await env.DB.prepare('DELETE FROM tool_executions WHERE user_id = ?')
          .bind(user.id)
          .run();
      }
      return jsonResponse({ success: true });
    }

    // POST /api/agent/run-tool
    if (segments[1] === 'run-tool' && method === 'POST') {
      const started = Date.now();
      const body = await readJsonBody<{
        tool?: string;
        input?: Record<string, any>;
        params?: Record<string, any>;
      }>(request);

      const tool = (body?.tool || '').trim();
      const input = body?.input || body?.params || {};
      if (!tool) return errorResponse('Tool name is required.', 400);

      // 1. Honest check for external container / media / OS runtimes
      const externalMatch = EXTERNAL_RUNTIME_PREFIXES.find((rule) => rule.match.test(tool));
      if (externalMatch) {
        return jsonResponse({
          id: crypto.randomUUID(),
          success: false,
          requiresExternalRuntime: true,
          executionMs: Date.now() - started,
          timestamp: Date.now(),
          result: {
            status: 'external_runtime_required',
            tool,
            message: externalMatch.requirement,
          },
        });
      }

      // 2. Try deterministic real edge utilities first
      let success = true;
      let result: unknown;
      const deterministic = await runDeterministicTool(tool, input);

      if (deterministic.handled) {
        success = deterministic.success;
        result = deterministic.result;
      } else {
        // 3. Execute real AI-powered analysis / generation / security / marketing / code tool
        try {
          const aiRes = await generateCompletion(env, {
            messages: [
              {
                role: 'system',
                content: `You are executing the Brainary Studio tool "${tool}". Return a concise, accurate, actionable engineering result based strictly on the provided input parameters. Never invent fake execution IDs, fake server logs, or fake external side effects; if an action would require an external API key or container not provided here, state that clearly.`,
              },
              {
                role: 'user',
                content: `Tool: ${tool}\nInput Parameters:\n${JSON.stringify(input, null, 2)}`,
              },
            ],
            temperature: 0.3,
            maxTokens: 2048,
          });
          result = {
            output: aiRes.text,
            provider: aiRes.provider,
            model: aiRes.model,
          };
          success = true;
        } catch (err: any) {
          success = false;
          result = { error: err?.message || 'Tool execution failed.' };
        }
      }

      const executionMs = Date.now() - started;
      const execId = crypto.randomUUID();

      await env.DB.prepare(
        `INSERT INTO tool_executions (id, user_id, tool, input_json, result_json, success, execution_ms)
         VALUES (?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          execId,
          user.id,
          tool,
          JSON.stringify(input).slice(0, 20_000),
          JSON.stringify(result).slice(0, 40_000),
          success ? 1 : 0,
          executionMs
        )
        .run()
        .catch(() => {});

      return jsonResponse({
        id: execId,
        success,
        result,
        sideEffects: null,
        executionMs,
        timestamp: Date.now(),
      });
    }
  }

  return null;
}
