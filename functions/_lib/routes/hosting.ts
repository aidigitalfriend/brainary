import { getAuthenticatedUser } from '../auth';
import { errorResponse, generateSlug, jsonResponse, readJsonBody, safeJsonParse } from '../http';
import type { Env } from '../types';

interface HostedSiteRow {
  id: string;
  user_id: string;
  project_id: string | null;
  slug: string;
  name: string;
  description: string;
  language: string;
  main_file: string;
  files_json: string;
  env_vars_json: string;
  status: string;
  view_count: number;
  source_app: string;
  created_at: string;
  updated_at: string;
}

function getSiteOrigin(request: Request, env: Env): string {
  const configured = env.APP_URL?.trim().replace(/\/+$/, '');
  if (configured) return configured;
  return new URL(request.url).origin;
}

function sanitizeCustomSlug(raw: string): string {
  return raw
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
}

function normalizeFilesMap(
  filesInput: unknown,
  code?: string,
  language?: string
): Record<string, string> {
  const result: Record<string, string> = {};

  if (Array.isArray(filesInput)) {
    for (const item of filesInput) {
      if (item && typeof item === 'object') {
        const path = String((item as any).path || (item as any).name || '')
          .replace(/^\/+/, '')
          .trim();
        const content = (item as any).content;
        if (path && typeof content === 'string') {
          result[path] = content;
        }
      }
    }
  } else if (filesInput && typeof filesInput === 'object') {
    for (const [k, v] of Object.entries(filesInput as Record<string, unknown>)) {
      const path = k.replace(/^\/+/, '').trim();
      if (path && typeof v === 'string') {
        result[path] = v;
      }
    }
  }

  if (Object.keys(result).length === 0 && typeof code === 'string' && code.trim()) {
    const trimmed = code.trim();
    const looksHtml =
      language === 'html' ||
      trimmed.toLowerCase().startsWith('<!doctype') ||
      trimmed.toLowerCase().startsWith('<html');
    const filename = looksHtml
      ? 'index.html'
      : language === 'react'
        ? 'App.tsx'
        : 'index.html';
    result[filename] = code;
  }

  return result;
}

function serializeHostedApp(row: HostedSiteRow, origin: string) {
  const files = safeJsonParse<Record<string, string>>(row.files_json, {});
  const url = `${origin}/sites/${encodeURIComponent(row.slug)}/`;
  return {
    id: row.id,
    projectId: row.project_id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    url,
    previewUrl: url,
    status: row.status || 'ACTIVE',
    language: row.language || 'html',
    mainFile: row.main_file || 'index.html',
    fileCount: Object.keys(files).length,
    viewCount: Number(row.view_count || 0),
    sslEnabled: true,
    lastDeployedAt: row.updated_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function handleHostingRoutes(
  request: Request,
  env: Env,
  segments: string[]
): Promise<Response | null> {
  const method = request.method.toUpperCase();
  const origin = getSiteOrigin(request, env);

  // GET /api/hosting/my-apps
  if (segments[0] === 'hosting' && segments[1] === 'my-apps' && method === 'GET') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) {
      return jsonResponse({ success: true, apps: [] });
    }
    const rows = await env.DB.prepare(
      `SELECT * FROM hosted_sites WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50`
    )
      .bind(user.id)
      .all<HostedSiteRow>();

    return jsonResponse({
      success: true,
      apps: (rows.results || []).map((r) => serializeHostedApp(r, origin)),
    });
  }

  // DELETE /api/hosting/apps/:slug
  if (segments[0] === 'hosting' && segments[1] === 'apps' && segments[2] && method === 'DELETE') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    const slug = segments[2];
    await env.DB.prepare('DELETE FROM hosted_sites WHERE slug = ? AND user_id = ?')
      .bind(slug, user.id)
      .run();

    return jsonResponse({ success: true, slug });
  }

  // POST /api/hosting/deploy  OR  POST /api/deploy (for Brainary built-in hosting)
  const isHostingDeploy =
    (segments[0] === 'hosting' && segments[1] === 'deploy' && method === 'POST') ||
    (segments[0] === 'deploy' && segments.length === 1 && method === 'POST');

  if (isHostingDeploy) {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required to deploy a site.', 401);

    const body = await readJsonBody<{
      name?: string;
      projectName?: string;
      slug?: string;
      projectSlug?: string;
      code?: string;
      files?: unknown;
      mainFile?: string;
      language?: string;
      description?: string;
      originalPrompt?: string;
      envVars?: Record<string, string>;
      sourceApp?: string;
    }>(request);

    let filesMap = normalizeFilesMap(body?.files, body?.code, body?.language);
    let projectId: string | null = null;
    let projectNameFromDb: string | null = null;
    let projectLangFromDb: string | null = null;

    // If projectSlug is provided and no files were sent, load directly from D1 projects table
    if (body?.projectSlug) {
      const proj = await env.DB.prepare(
        'SELECT id, name, language, main_file, files_json, description FROM projects WHERE slug = ? AND user_id = ? LIMIT 1'
      )
        .bind(body.projectSlug, user.id)
        .first<{
          id: string;
          name: string;
          language: string;
          main_file: string;
          files_json: string;
          description: string;
        }>();

      if (proj) {
        projectId = proj.id;
        projectNameFromDb = proj.name;
        projectLangFromDb = proj.language;
        if (Object.keys(filesMap).length === 0) {
          const parsedProjFiles = safeJsonParse<unknown>(proj.files_json, []);
          filesMap = normalizeFilesMap(parsedProjFiles, undefined, proj.language);
        }
      }
    }

    if (Object.keys(filesMap).length === 0) {
      return errorResponse('No website files or code provided to deploy.', 400);
    }

    const name = (body?.name || body?.projectName || projectNameFromDb || 'Brainary Site')
      .trim()
      .slice(0, 120);
    const language = body?.language || projectLangFromDb || 'html';
    const description = (body?.description || body?.originalPrompt || '').slice(0, 500);
    const mainFile =
      (body?.mainFile && body.mainFile.replace(/^\/+/, '') in filesMap
        ? body.mainFile.replace(/^\/+/, '')
        : null) ||
      ('index.html' in filesMap ? 'index.html' : null) ||
      Object.keys(filesMap).find((k) => k.endsWith('.html')) ||
      ('App.tsx' in filesMap ? 'App.tsx' : null) ||
      Object.keys(filesMap)[0];

    const filesJson = JSON.stringify(filesMap);
    const envVarsJson = JSON.stringify(body?.envVars || {});
    const logs: string[] = [
      `Validated ${Object.keys(filesMap).length} file(s) (${(filesJson.length / 1024).toFixed(1)} KB)`,
      `Entry point resolved: ${mainFile}`,
    ];

    // Check if updating an existing hosted site for this project or requested slug
    let targetSlug = sanitizeCustomSlug(body?.slug || body?.projectName || body?.projectSlug || '');
    let existingOwned: HostedSiteRow | null = null;

    if (targetSlug) {
      const found = await env.DB.prepare('SELECT * FROM hosted_sites WHERE slug = ? LIMIT 1')
        .bind(targetSlug)
        .first<HostedSiteRow>();
      if (found) {
        if (found.user_id === user.id) {
          existingOwned = found;
        } else {
          // Slug owned by another user -> append unique suffix
          targetSlug = generateSlug(targetSlug);
        }
      }
    } else if (projectId) {
      const foundByProject = await env.DB.prepare(
        'SELECT * FROM hosted_sites WHERE project_id = ? AND user_id = ? LIMIT 1'
      )
        .bind(projectId, user.id)
        .first<HostedSiteRow>();
      if (foundByProject) {
        existingOwned = foundByProject;
        targetSlug = foundByProject.slug;
      }
    }

    if (!targetSlug) {
      targetSlug = generateSlug(name);
    }

    let siteId: string;
    if (existingOwned) {
      siteId = existingOwned.id;
      await env.DB.prepare(
        `UPDATE hosted_sites
         SET name = ?, description = ?, language = ?, main_file = ?, files_json = ?, env_vars_json = ?,
             project_id = COALESCE(?, project_id), status = 'ACTIVE', updated_at = datetime('now')
         WHERE id = ? AND user_id = ?`
      )
        .bind(name, description, language, mainFile, filesJson, envVarsJson, projectId, siteId, user.id)
        .run();
      logs.push(`Updated existing Brainary Hosting deployment: ${targetSlug}`);
    } else {
      siteId = crypto.randomUUID();
      await env.DB.prepare(
        `INSERT INTO hosted_sites (
          id, user_id, project_id, slug, name, description, language, main_file,
          files_json, env_vars_json, status, source_app
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`
      )
        .bind(
          siteId,
          user.id,
          projectId,
          targetSlug,
          name,
          description,
          language,
          mainFile,
          filesJson,
          envVarsJson,
          body?.sourceApp || 'canvas'
        )
        .run();
      logs.push(`Published new live site to Cloudflare D1 Edge Hosting: ${targetSlug}`);
    }

    const saved = await env.DB.prepare('SELECT * FROM hosted_sites WHERE id = ? LIMIT 1')
      .bind(siteId)
      .first<HostedSiteRow>();

    const app = saved ? serializeHostedApp(saved, origin) : {
      id: siteId,
      slug: targetSlug,
      name,
      url: `${origin}/sites/${encodeURIComponent(targetSlug)}/`,
      previewUrl: `${origin}/sites/${encodeURIComponent(targetSlug)}/`,
      status: 'ACTIVE',
      language,
      fileCount: Object.keys(filesMap).length,
      viewCount: 0,
      sslEnabled: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    logs.push(`Live URL active: ${app.url}`);

    return jsonResponse(
      {
        success: true,
        deploymentId: app.id,
        slug: app.slug,
        url: app.url,
        previewUrl: app.url,
        app,
        logs,
      },
      201
    );
  }

  return null;
}
