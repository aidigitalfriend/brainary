import { getAuthenticatedUser } from '../auth';
import { errorResponse, generateSlug, jsonResponse, readJsonBody, safeJsonParse } from '../http';
import type { Env } from '../types';

interface ProjectRow {
  id: string;
  user_id: string;
  slug: string;
  name: string;
  description: string;
  language: string;
  project_type: string;
  main_file: string;
  original_prompt: string;
  files_json: string;
  editor_state_json: string;
  source_app: string;
  created_at: string;
  updated_at: string;
}

function serializeProject(
  row: ProjectRow,
  includeFiles = true,
  extra?: { deployedUrl?: string | null; deployedSlug?: string | null }
) {
  const parsedFiles = safeJsonParse<any[]>(row.files_json, []);
  const editorState = includeFiles ? safeJsonParse<Record<string, unknown>>(row.editor_state_json, {}) : undefined;
  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    description: row.description,
    language: row.language,
    projectType: row.project_type,
    mainFile: row.main_file,
    originalPrompt: row.original_prompt,
    fileCount: Array.isArray(parsedFiles) ? parsedFiles.length : 0,
    ...(extra?.deployedUrl ? { deployedUrl: extra.deployedUrl, deployedSlug: extra.deployedSlug } : {}),
    ...(includeFiles ? { files: parsedFiles, editorState } : {}),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function handleWorkspaceRoutes(
  request: Request,
  env: Env,
  segments: string[]
): Promise<Response | null> {
  const method = request.method.toUpperCase();
  const url = new URL(request.url);

  // =========================================================================
  // PREFERENCES (/api/preferences & /api/preferences/ui-flags)
  // =========================================================================
  if (segments[0] === 'preferences') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    if (segments.length === 1 && method === 'GET') {
      const row = await env.DB.prepare(
        'SELECT data_json, ui_flags_json FROM preferences WHERE user_id = ? LIMIT 1'
      )
        .bind(user.id)
        .first<{ data_json: string; ui_flags_json: string }>();

      const data = safeJsonParse<Record<string, unknown>>(row?.data_json, {});
      const uiFlags = safeJsonParse<Record<string, unknown>>(row?.ui_flags_json, {});
      return jsonResponse({
        success: true,
        preferences: { ...data, uiFlags },
      });
    }

    if (segments.length === 1 && method === 'PUT') {
      const body = (await readJsonBody<Record<string, unknown>>(request)) || {};
      const existing = await env.DB.prepare(
        'SELECT data_json, ui_flags_json FROM preferences WHERE user_id = ? LIMIT 1'
      )
        .bind(user.id)
        .first<{ data_json: string; ui_flags_json: string }>();

      const currentData = safeJsonParse<Record<string, unknown>>(existing?.data_json, {});
      const mergedData = { ...currentData, ...body };
      delete mergedData.uiFlags;

      const uiFlagsJson = existing?.ui_flags_json || '{}';
      await env.DB.prepare(
        `INSERT INTO preferences (user_id, data_json, ui_flags_json, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(user_id) DO UPDATE SET
           data_json = excluded.data_json,
           updated_at = datetime('now')`
      )
        .bind(user.id, JSON.stringify(mergedData), uiFlagsJson)
        .run();

      return jsonResponse({ success: true });
    }

    if (segments[1] === 'ui-flags' && (method === 'PATCH' || method === 'PUT')) {
      const body = (await readJsonBody<Record<string, unknown>>(request)) || {};
      const existing = await env.DB.prepare(
        'SELECT data_json, ui_flags_json FROM preferences WHERE user_id = ? LIMIT 1'
      )
        .bind(user.id)
        .first<{ data_json: string; ui_flags_json: string }>();

      const currentFlags = safeJsonParse<Record<string, unknown>>(existing?.ui_flags_json, {});
      const mergedFlags = { ...currentFlags, ...body };
      const dataJson = existing?.data_json || '{}';

      await env.DB.prepare(
        `INSERT INTO preferences (user_id, data_json, ui_flags_json, updated_at)
         VALUES (?, ?, ?, datetime('now'))
         ON CONFLICT(user_id) DO UPDATE SET
           ui_flags_json = excluded.ui_flags_json,
           updated_at = datetime('now')`
      )
        .bind(user.id, dataJson, JSON.stringify(mergedFlags))
        .run();

      return jsonResponse({ success: true, uiFlags: mergedFlags });
    }
  }

  // =========================================================================
  // WORKSPACE PROJECTS (/api/workspace/projects* & /api/project/*)
  // =========================================================================
  if (
    (segments[0] === 'workspace' && segments[1] === 'projects') ||
    (segments[0] === 'project' && (segments[1] === 'list' || segments[1] === 'create'))
  ) {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    // List projects: GET /api/workspace/projects or GET /api/project/list
    if (
      (segments[0] === 'workspace' && segments.length === 2 && method === 'GET') ||
      (segments[0] === 'project' && segments[1] === 'list' && method === 'GET')
    ) {
      const limit = Math.min(Math.max(Number(url.searchParams.get('limit') || 20), 1), 100);
      const result = await env.DB.prepare(
        `SELECT * FROM projects WHERE user_id = ? ORDER BY updated_at DESC LIMIT ?`
      )
        .bind(user.id, limit)
        .all<ProjectRow>();

      // Fetch user's hosted sites to attach live deployed URLs to matching projects
      const origin = env.APP_URL?.trim().replace(/\/+$/, '') || url.origin;
      const sitesRes = await env.DB.prepare(
        `SELECT project_id, slug FROM hosted_sites WHERE user_id = ? AND status = 'ACTIVE'`
      )
        .bind(user.id)
        .all<{ project_id: string | null; slug: string }>()
        .catch(() => ({ results: [] as Array<{ project_id: string | null; slug: string }> }));

      const byProjectId = new Map<string, string>();
      const bySlug = new Map<string, string>();
      for (const s of sitesRes.results || []) {
        if (s.project_id) byProjectId.set(s.project_id, s.slug);
        bySlug.set(s.slug, s.slug);
      }

      return jsonResponse({
        success: true,
        projects: (result.results || []).map((r) => {
          const siteSlug = byProjectId.get(r.id) || bySlug.get(r.slug) || null;
          return serializeProject(r, false, {
            deployedSlug: siteSlug,
            deployedUrl: siteSlug ? `${origin}/sites/${encodeURIComponent(siteSlug)}/` : null,
          });
        }),
      });
    }

    // Create project: POST /api/workspace/projects or POST /api/project/create
    if (
      (segments[0] === 'workspace' && segments.length === 2 && method === 'POST') ||
      (segments[0] === 'project' && segments[1] === 'create' && method === 'POST')
    ) {
      const body = await readJsonBody<{
        name?: string;
        description?: string;
        language?: string;
        projectType?: string;
        mainFile?: string;
        originalPrompt?: string;
        files?: unknown[];
        editorState?: Record<string, unknown>;
        sourceApp?: string;
      }>(request);

      const id = crypto.randomUUID();
      const name = (body?.name || 'Untitled Project').trim().slice(0, 120);
      const slug = generateSlug(name);

      await env.DB.prepare(
        `INSERT INTO projects (
          id, user_id, slug, name, description, language, project_type,
          main_file, original_prompt, files_json, editor_state_json, source_app
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          id,
          user.id,
          slug,
          name,
          body?.description || '',
          body?.language || 'html',
          body?.projectType || 'STATIC',
          body?.mainFile || 'index.html',
          body?.originalPrompt || body?.description || '',
          JSON.stringify(Array.isArray(body?.files) ? body!.files : []),
          JSON.stringify(body?.editorState || {}),
          body?.sourceApp || 'canvas'
        )
        .run();

      const created = await env.DB.prepare('SELECT * FROM projects WHERE id = ? LIMIT 1')
        .bind(id)
        .first<ProjectRow>();

      return jsonResponse(
        {
          success: true,
          id,
          slug,
          project: created ? serializeProject(created, true) : { id, slug, name },
        },
        201
      );
    }

    // Project by slug routes: /api/workspace/projects/:slug[/save]
    if (segments[0] === 'workspace' && segments[1] === 'projects' && segments.length >= 3) {
      const slug = segments[2];
      const sub = segments[3];

      // Let stubs handle collaborators / share-link
      if (sub === 'collaborators' || sub === 'share-link') {
        return null;
      }

      // GET /api/workspace/projects/:slug
      if (!sub && method === 'GET') {
        const row = await env.DB.prepare(
          'SELECT * FROM projects WHERE slug = ? AND user_id = ? LIMIT 1'
        )
          .bind(slug, user.id)
          .first<ProjectRow>();
        if (!row) return errorResponse('Project not found.', 404);
        return jsonResponse({ success: true, project: serializeProject(row, true) });
      }

      // PUT or PATCH /api/workspace/projects/:slug (rename / update description)
      if (!sub && (method === 'PUT' || method === 'PATCH')) {
        const body = await readJsonBody<{ name?: string; description?: string }>(request);
        const existing = await env.DB.prepare(
          'SELECT id, name, description FROM projects WHERE slug = ? AND user_id = ? LIMIT 1'
        )
          .bind(slug, user.id)
          .first<{ id: string; name: string; description: string }>();
        if (!existing) return errorResponse('Project not found.', 404);

        const nextName = (body?.name !== undefined ? body.name.trim() : existing.name).slice(0, 120) || existing.name;
        const nextDesc = body?.description !== undefined ? body.description : existing.description;

        await env.DB.prepare(
          `UPDATE projects SET name = ?, description = ?, updated_at = datetime('now') WHERE id = ?`
        )
          .bind(nextName, nextDesc, existing.id)
          .run();

        return jsonResponse({ success: true, slug, name: nextName, description: nextDesc });
      }

      // POST /api/workspace/projects/:slug/duplicate
      if (sub === 'duplicate' && method === 'POST') {
        const existing = await env.DB.prepare(
          'SELECT * FROM projects WHERE slug = ? AND user_id = ? LIMIT 1'
        )
          .bind(slug, user.id)
          .first<ProjectRow>();
        if (!existing) return errorResponse('Project not found.', 404);

        const newId = crypto.randomUUID();
        const newName = `${existing.name} (Copy)`.slice(0, 120);
        const newSlug = generateSlug(newName);

        await env.DB.prepare(
          `INSERT INTO projects (
            id, user_id, slug, name, description, language, project_type,
            main_file, original_prompt, files_json, editor_state_json, source_app
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
        )
          .bind(
            newId,
            user.id,
            newSlug,
            newName,
            existing.description,
            existing.language,
            existing.project_type,
            existing.main_file,
            existing.original_prompt,
            existing.files_json,
            existing.editor_state_json,
            existing.source_app
          )
          .run();

        const created = await env.DB.prepare('SELECT * FROM projects WHERE id = ? LIMIT 1')
          .bind(newId)
          .first<ProjectRow>();

        return jsonResponse(
          {
            success: true,
            project: created ? serializeProject(created, false) : { id: newId, slug: newSlug, name: newName },
          },
          201
        );
      }

      // DELETE /api/workspace/projects/:slug
      if (!sub && method === 'DELETE') {
        await env.DB.prepare('DELETE FROM projects WHERE slug = ? AND user_id = ?')
          .bind(slug, user.id)
          .run();
        return jsonResponse({ success: true });
      }

      // POST /api/workspace/projects/:slug/save
      if (sub === 'save' && method === 'POST') {
        const body = await readJsonBody<{
          files?: unknown[];
          editorState?: Record<string, unknown>;
          mainFile?: string;
          name?: string;
        }>(request);

        const existing = await env.DB.prepare(
          'SELECT id, main_file, name FROM projects WHERE slug = ? AND user_id = ? LIMIT 1'
        )
          .bind(slug, user.id)
          .first<{ id: string; main_file: string; name: string }>();
        if (!existing) return errorResponse('Project not found.', 404);

        await env.DB.prepare(
          `UPDATE projects
           SET files_json = ?, editor_state_json = ?, main_file = ?, name = ?, updated_at = datetime('now')
           WHERE id = ?`
        )
          .bind(
            JSON.stringify(Array.isArray(body?.files) ? body!.files : []),
            JSON.stringify(body?.editorState || {}),
            body?.mainFile || existing.main_file,
            body?.name ? body.name.slice(0, 120) : existing.name,
            existing.id
          )
          .run();

        return jsonResponse({
          success: true,
          project: { id: existing.id, slug },
          savedAt: new Date().toISOString(),
        });
      }
    }
  }

  // =========================================================================
  // CHAT SESSIONS (/api/chat/sessions*)
  // =========================================================================
  if (segments[0] === 'chat' && segments[1] === 'sessions') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    // GET /api/chat/sessions
    if (segments.length === 2 && method === 'GET') {
      const result = await env.DB.prepare(
        `SELECT id, name, chat_mode, provider, model, is_archived, created_at, updated_at
         FROM chat_sessions WHERE user_id = ? ORDER BY updated_at DESC LIMIT 50`
      )
        .bind(user.id)
        .all();

      return jsonResponse({
        success: true,
        sessions: (result.results || []).map((s: any) => ({
          id: s.id,
          name: s.name,
          chatMode: s.chat_mode,
          provider: s.provider,
          model: s.model,
          isArchived: Boolean(s.is_archived),
          createdAt: s.created_at,
          updatedAt: s.updated_at,
        })),
      });
    }

    // POST /api/chat/sessions
    if (segments.length === 2 && method === 'POST') {
      const body = await readJsonBody<{ name?: string; chatMode?: string }>(request);
      const id = crypto.randomUUID();
      const name = (body?.name || 'New Chat').trim().slice(0, 120);
      const chatMode = body?.chatMode || 'agent';

      await env.DB.prepare(
        'INSERT INTO chat_sessions (id, user_id, name, chat_mode) VALUES (?, ?, ?, ?)'
      )
        .bind(id, user.id, name, chatMode)
        .run();

      return jsonResponse({ success: true, session: { id, name, chatMode } }, 201);
    }

    // POST /api/chat/sessions/archive-from-conversation
    if (segments[2] === 'archive-from-conversation' && method === 'POST') {
      const body = await readJsonBody<{
        name?: string;
        chatMode?: string;
        provider?: string;
        model?: string;
        messages?: Array<{ role: string; content: string; [k: string]: unknown }>;
      }>(request);

      const sessionId = crypto.randomUUID();
      const name = (body?.name || 'Archived Conversation').trim().slice(0, 120);

      await env.DB.prepare(
        `INSERT INTO chat_sessions (id, user_id, name, chat_mode, provider, model, is_archived)
         VALUES (?, ?, ?, ?, ?, ?, 1)`
      )
        .bind(
          sessionId,
          user.id,
          name,
          body?.chatMode || 'agent',
          body?.provider || '',
          body?.model || ''
        )
        .run();

      if (Array.isArray(body?.messages) && body.messages.length > 0) {
        const stmts = body.messages.slice(0, 200).map((m) =>
          env.DB.prepare(
            `INSERT INTO chat_messages (id, session_id, user_id, role, content, chat_mode, provider, model)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
          ).bind(
            crypto.randomUUID(),
            sessionId,
            user.id,
            m.role || 'user',
            String(m.content || ''),
            body?.chatMode || 'agent',
            body?.provider || '',
            body?.model || ''
          )
        );
        await env.DB.batch(stmts);
      }

      return jsonResponse({ success: true, session: { id: sessionId, name } }, 201);
    }

    const sessionId = segments[2];
    const sub = segments[3];

    // GET /api/chat/sessions/:id
    if (!sub && method === 'GET') {
      const session = await env.DB.prepare(
        'SELECT * FROM chat_sessions WHERE id = ? AND user_id = ? LIMIT 1'
      )
        .bind(sessionId, user.id)
        .first<any>();
      if (!session) return errorResponse('Session not found.', 404);

      const msgs = await env.DB.prepare(
        `SELECT id, role, content, chat_mode, provider, model, tokens_used, metadata_json, created_at
         FROM chat_messages WHERE session_id = ? AND user_id = ? ORDER BY created_at ASC`
      )
        .bind(sessionId, user.id)
        .all();

      return jsonResponse({
        success: true,
        session: {
          id: session.id,
          name: session.name,
          chatMode: session.chat_mode,
          isArchived: Boolean(session.is_archived),
          createdAt: session.created_at,
          updatedAt: session.updated_at,
          messages: (msgs.results || []).map((m: any) => ({
            id: m.id,
            role: m.role,
            content: m.content,
            chatMode: m.chat_mode,
            provider: m.provider,
            model: m.model,
            tokensUsed: m.tokens_used,
            metadata: safeJsonParse(m.metadata_json, {}),
            createdAt: m.created_at,
          })),
        },
      });
    }

    // DELETE /api/chat/sessions/:id
    if (!sub && method === 'DELETE') {
      await env.DB.prepare('DELETE FROM chat_sessions WHERE id = ? AND user_id = ?')
        .bind(sessionId, user.id)
        .run();
      return jsonResponse({ success: true });
    }

    // POST /api/chat/sessions/:id/messages
    if (sub === 'messages' && method === 'POST') {
      const owner = await env.DB.prepare(
        'SELECT id FROM chat_sessions WHERE id = ? AND user_id = ? LIMIT 1'
      )
        .bind(sessionId, user.id)
        .first();
      if (!owner) return errorResponse('Session not found.', 404);

      const body = await readJsonBody<{
        role?: string;
        content?: string;
        chatMode?: string;
        provider?: string;
        model?: string;
        tokensUsed?: number;
        metadata?: unknown;
      }>(request);

      const msgId = crypto.randomUUID();
      await env.DB.prepare(
        `INSERT INTO chat_messages (
          id, session_id, user_id, role, content, chat_mode, provider, model, tokens_used, metadata_json
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
        .bind(
          msgId,
          sessionId,
          user.id,
          body?.role || 'user',
          String(body?.content || ''),
          body?.chatMode || 'agent',
          body?.provider || '',
          body?.model || '',
          Number(body?.tokensUsed || 0),
          JSON.stringify(body?.metadata || {})
        )
        .run();

      await env.DB.prepare(`UPDATE chat_sessions SET updated_at = datetime('now') WHERE id = ?`)
        .bind(sessionId)
        .run();

      return jsonResponse({ success: true, id: msgId }, 201);
    }

    // PATCH /api/chat/sessions/:id/archive
    if (sub === 'archive' && method === 'PATCH') {
      const body = await readJsonBody<{ isArchived?: boolean }>(request);
      const isArchived = body?.isArchived === false ? 0 : 1;
      await env.DB.prepare(
        `UPDATE chat_sessions SET is_archived = ?, updated_at = datetime('now') WHERE id = ? AND user_id = ?`
      )
        .bind(isArchived, sessionId, user.id)
        .run();
      return jsonResponse({ success: true });
    }
  }

  return null;
}
