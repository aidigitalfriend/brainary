import type { Env } from './types';

export type SupportedProvider = 'gemini' | 'mistral' | 'xai' | 'openai';

export interface ChatTurn {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface AIRequestOptions {
  provider?: string;
  model?: string;
  messages: ChatTurn[];
  temperature?: number;
  maxTokens?: number;
}

export interface ResolvedProvider {
  provider: SupportedProvider;
  apiKey: string;
  model: string;
}

const DEFAULT_MODELS: Record<SupportedProvider, string> = {
  gemini: 'gemini-2.5-flash',
  openai: 'gpt-4.1-mini',
  mistral: 'mistral-large-latest',
  xai: 'grok-3-mini',
};

const OPENAI_COMPAT_ENDPOINTS: Record<'openai' | 'mistral' | 'xai', string> = {
  openai: 'https://api.openai.com/v1/chat/completions',
  mistral: 'https://api.mistral.ai/v1/chat/completions',
  xai: 'https://api.x.ai/v1/chat/completions',
};

export function getConfiguredProviders(env: Env): Record<SupportedProvider, boolean> {
  return {
    gemini: Boolean(env.GEMINI_API_KEY?.trim()),
    mistral: Boolean(env.MISTRAL_API_KEY?.trim()),
    xai: Boolean(env.XAI_API_KEY?.trim()),
    openai: Boolean(env.OPENAI_API_KEY?.trim()),
  };
}

export function resolveProvider(
  env: Env,
  requestedProvider?: string,
  requestedModel?: string
): ResolvedProvider | null {
  const keys: Record<SupportedProvider, string | undefined> = {
    gemini: env.GEMINI_API_KEY?.trim(),
    openai: env.OPENAI_API_KEY?.trim(),
    mistral: env.MISTRAL_API_KEY?.trim(),
    xai: env.XAI_API_KEY?.trim(),
  };

  const normalized = (requestedProvider || '').toLowerCase() as SupportedProvider;
  if (normalized && normalized in keys && keys[normalized]) {
    return {
      provider: normalized,
      apiKey: keys[normalized]!,
      model: requestedModel?.trim() || DEFAULT_MODELS[normalized],
    };
  }

  const order: SupportedProvider[] = ['gemini', 'openai', 'mistral', 'xai'];
  for (const provider of order) {
    const key = keys[provider];
    if (key) {
      return {
        provider,
        apiKey: key,
        model: requestedModel?.trim() || DEFAULT_MODELS[provider],
      };
    }
  }

  return null;
}

function clampMaxTokens(requested?: number, fallback = 8192): number {
  if (typeof requested !== 'number' || !Number.isFinite(requested)) return fallback;
  return Math.min(Math.max(Math.round(requested), 512), 16384);
}

export async function generateCompletion(
  env: Env,
  opts: AIRequestOptions
): Promise<{ text: string; provider: SupportedProvider; model: string }> {
  const resolved = resolveProvider(env, opts.provider, opts.model);
  if (!resolved) {
    throw new Error(
      'No AI provider key configured. Add GEMINI_API_KEY, MISTRAL_API_KEY, XAI_API_KEY, or OPENAI_API_KEY in Cloudflare Pages secrets.'
    );
  }

  const temperature = typeof opts.temperature === 'number' ? opts.temperature : 0.7;
  const maxTokens = clampMaxTokens(opts.maxTokens, 8192);

  if (resolved.provider === 'gemini') {
    const systemMsg = opts.messages.find((m) => m.role === 'system')?.content;
    const contents = opts.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      resolved.model
    )}:generateContent?key=${encodeURIComponent(resolved.apiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(systemMsg ? { systemInstruction: { parts: [{ text: systemMsg }] } } : {}),
        contents,
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini API error (${res.status}): ${errText.slice(0, 300)}`);
    }

    const data: any = await res.json();
    const parts = data?.candidates?.[0]?.content?.parts || [];
    const text = parts.map((p: any) => p.text || '').join('');
    return { text, provider: resolved.provider, model: resolved.model };
  }

  const endpoint = OPENAI_COMPAT_ENDPOINTS[resolved.provider];
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${resolved.apiKey}`,
    },
    body: JSON.stringify({
      model: resolved.model,
      messages: opts.messages,
      temperature,
      max_tokens: maxTokens,
      stream: false,
    }),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`${resolved.provider} API error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const data: any = await res.json();
  const text = data?.choices?.[0]?.message?.content || '';
  return { text, provider: resolved.provider, model: resolved.model };
}

export async function streamCompletion(
  env: Env,
  opts: AIRequestOptions,
  onChunk: (chunk: string) => void
): Promise<{ text: string; provider: SupportedProvider; model: string }> {
  const resolved = resolveProvider(env, opts.provider, opts.model);
  if (!resolved) {
    throw new Error(
      'No AI provider key configured. Add GEMINI_API_KEY, MISTRAL_API_KEY, XAI_API_KEY, or OPENAI_API_KEY in Cloudflare Pages secrets.'
    );
  }

  const temperature = typeof opts.temperature === 'number' ? opts.temperature : 0.7;
  const maxTokens = clampMaxTokens(opts.maxTokens, 8192);
  let fullText = '';

  if (resolved.provider === 'gemini') {
    const systemMsg = opts.messages.find((m) => m.role === 'system')?.content;
    const contents = opts.messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({
        role: m.role === 'assistant' ? 'model' : 'user',
        parts: [{ text: m.content }],
      }));

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      resolved.model
    )}:streamGenerateContent?alt=sse&key=${encodeURIComponent(resolved.apiKey)}`;

    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...(systemMsg ? { systemInstruction: { parts: [{ text: systemMsg }] } } : {}),
        contents,
        generationConfig: {
          temperature,
          maxOutputTokens: maxTokens,
        },
      }),
    });

    if (!res.ok || !res.body) {
      const errText = await res.text().catch(() => '');
      throw new Error(`Gemini stream error (${res.status}): ${errText.slice(0, 300)}`);
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split('\n');
      buffer = lines.pop() || '';
      for (const line of lines) {
        if (!line.startsWith('data: ')) continue;
        const payload = line.slice(6).trim();
        if (!payload || payload === '[DONE]') continue;
        try {
          const parsed: any = JSON.parse(payload);
          const parts = parsed?.candidates?.[0]?.content?.parts || [];
          const chunk = parts.map((p: any) => p.text || '').join('');
          if (chunk) {
            fullText += chunk;
            onChunk(chunk);
          }
        } catch {
          // ignore partial SSE chunks
        }
      }
    }

    return { text: fullText, provider: resolved.provider, model: resolved.model };
  }

  const endpoint = OPENAI_COMPAT_ENDPOINTS[resolved.provider];
  const res = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${resolved.apiKey}`,
    },
    body: JSON.stringify({
      model: resolved.model,
      messages: opts.messages,
      temperature,
      max_tokens: maxTokens,
      stream: true,
    }),
  });

  if (!res.ok || !res.body) {
    const errText = await res.text().catch(() => '');
    throw new Error(`${resolved.provider} stream error (${res.status}): ${errText.slice(0, 300)}`);
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split('\n');
    buffer = lines.pop() || '';
    for (const line of lines) {
      if (!line.startsWith('data: ')) continue;
      const payload = line.slice(6).trim();
      if (!payload || payload === '[DONE]') continue;
      try {
        const parsed: any = JSON.parse(payload);
        const chunk = parsed?.choices?.[0]?.delta?.content || '';
        if (chunk) {
          fullText += chunk;
          onChunk(chunk);
        }
      } catch {
        // ignore partial SSE chunks
      }
    }
  }

  return { text: fullText, provider: resolved.provider, model: resolved.model };
}

function sanitizeRelativePath(raw: string): string | null {
  const cleaned = raw
    .trim()
    .replace(/^['"`]+|['"`]+$/g, '')
    .replace(/\\/g, '/')
    .replace(/^(\.\/|\/)+/, '');
  if (!cleaned || cleaned.includes('..') || cleaned.length > 200) return null;
  return cleaned;
}

/**
 * Extract all completed fenced file blocks from markdown output.
 * Supports:
 *   ```file:index.html
 *   ```file:pages/pricing.html
 *   ```html:pricing.html
 *   ```html filename="pricing.html"
 *   ```tsx file="components/Hero.tsx"
 *   First-line comment markers: <!-- file: about.html -->, /* file: styles.css * /, // file: app.js
 *   Language-tagged fallback (index.html, styles.css, app.js, App.tsx, main.py, etc.)
 */
export function parseFileBlocks(text: string): Record<string, string> {
  const extracted: Record<string, string> = {};
  const fenceRegex = /```([^\n`]*)\n([\s\S]*?)```/g;
  let match: RegExpExecArray | null;

  while ((match = fenceRegex.exec(text)) !== null) {
    const header = (match[1] || '').trim();
    const rawContent = (match[2] || '').trim();
    if (!rawContent) continue;

    // 1. Explicit file:path or lang:path or filename="path" syntax
    const explicitMatch =
      header.match(/^file:([^\s]+)$/i) ||
      header.match(/^[a-z0-9_+-]+:([^\s]+)$/i) ||
      header.match(/(?:file|filename|path)=["']?([^\s"']+)["']?/i) ||
      header.match(/^[a-z0-9_+-]+\s+([^\s]+\.[a-z0-9]{1,8})$/i);

    if (explicitMatch && explicitMatch[1]) {
      const safePath = sanitizeRelativePath(explicitMatch[1]);
      if (safePath) {
        extracted[safePath] = rawContent;
        continue;
      }
    }

    // 2. First-line comment header inside code block (<!-- file: ... -->, // file: ..., /* file: ... */)
    const firstLine = rawContent.split('\n')[0] || '';
    const commentMatch = firstLine.match(
      /^(?:<!--\s*file:\s*([^\s>]+)\s*-->|\/\/\s*file:\s*([^\s]+)|\/\*\s*file:\s*([^\s*]+)\s*\*\/)/i
    );
    const commentPath = commentMatch?.[1] || commentMatch?.[2] || commentMatch?.[3];
    if (commentPath) {
      const safePath = sanitizeRelativePath(commentPath);
      if (safePath) {
        extracted[safePath] = rawContent;
        continue;
      }
    }

    // 3. Direct path as fence header (e.g. ```pricing.html or ```css/styles.css)
    if (/^[a-zA-Z0-9._/-]+\.[a-zA-Z0-9]{1,8}$/.test(header)) {
      const safePath = sanitizeRelativePath(header);
      if (safePath) {
        extracted[safePath] = rawContent;
        continue;
      }
    }

    // 4. Language-tagged fallback
    const lang = header.split(/\s+/)[0]?.toLowerCase() || '';
    if (lang === 'html' || lang === 'htm') {
      extracted['index.html'] = rawContent;
    } else if (lang === 'tsx' || lang === 'jsx') {
      extracted['App.tsx'] = rawContent;
    } else if (lang === 'css') {
      extracted['styles.css'] = rawContent;
    } else if (lang === 'javascript' || lang === 'js') {
      extracted['app.js'] = rawContent;
    } else if (lang === 'typescript' || lang === 'ts') {
      extracted['index.ts'] = rawContent;
    } else if (lang === 'python' || lang === 'py') {
      extracted['main.py'] = rawContent;
    } else if (lang === 'json') {
      extracted['data.json'] = rawContent;
    }
  }

  return extracted;
}

/**
 * Extract any explicit DELETE_FILE: <path> directives from AI output.
 */
export function extractDeletedFiles(text: string): string[] {
  const deleted: string[] = [];
  const regex = /^DELETE_FILE:\s*([^\s]+)\s*$/gim;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    const safePath = sanitizeRelativePath(match[1]);
    if (safePath) deleted.push(safePath);
  }
  return deleted;
}

export function extractFilesFromOutput(
  text: string,
  existingFiles: Record<string, string> = {}
): Record<string, string> {
  const extracted = parseFileBlocks(text);
  const deleted = extractDeletedFiles(text);
  const merged: Record<string, string> = { ...existingFiles, ...extracted };
  for (const path of deleted) {
    delete merged[path];
  }
  return merged;
}
