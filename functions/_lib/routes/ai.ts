import {
  extractDeletedFiles,
  extractFilesFromOutput,
  generateCompletion,
  parseFileBlocks,
  resolveProvider,
  streamCompletion,
  type ChatTurn,
} from '../ai';
import { getAuthenticatedUser } from '../auth';
import { errorResponse, jsonResponse, readJsonBody } from '../http';
import type { Env } from '../types';

const CANVAS_SYSTEM_PROMPT = `You are Brainary Canvas AI on brainary.io — an expert full-stack AI website builder and IDE agent.

CORE RULES FOR BUILDING & ITERATING ON WEBSITES:
1. Build complete, production-quality, visually stunning, responsive websites with rich interactive components, clean typography (Google Fonts Inter), modern spacing, and zero dead buttons.
2. Output EVERY created or modified file inside its own fenced code block using exact \`\`\`file:<path> syntax:
   - Multi-file HTML/CSS/JS websites (preferred for instant multi-page preview & edge hosting):
     - \`\`\`file:index.html (home page with shared navigation linking to other pages via relative links like href="pricing.html", href="about.html", href="contact.html")
     - \`\`\`file:styles.css (shared custom styles, animations, design tokens; you may also include Tailwind CDN in HTML)
     - \`\`\`file:app.js (shared interactive JS: mobile menu, theme/modal/form/cart/tabs logic)
     - Additional pages when requested or appropriate (e.g. \`\`\`file:pricing.html, \`\`\`file:about.html, \`\`\`file:contact.html, \`\`\`file:dashboard.html) — each complete and linking cleanly back to index.html and sibling pages with relative paths!
   - Multi-file React/TypeScript apps (when the user asks for React/TSX):
     - \`\`\`file:App.tsx, \`\`\`file:components/Navbar.tsx, \`\`\`file:pages/Pricing.tsx, \`\`\`file:styles.css, etc.
3. ITERATIVE EDITS (CRITICAL):
   - When the user already has project files in the workspace and asks for a targeted change (e.g., "add a pricing page", "change the hero to dark blue", "add a contact form"), PRESERVE all existing design consistency, navigation, and state.
   - Only output the files you are creating or modifying (always output the COMPLETE updated contents of any file you touch — never use "// ... existing code ..." placeholders!).
   - All untouched files remain in the workspace automatically.
   - If you intentionally want to remove an obsolete file, write a standalone line: DELETE_FILE: <path>
4. Outside the code blocks, write a concise 2-4 sentence summary of the files created/updated and features implemented.`;

const CHAT_SYSTEM_PROMPT = `You are Brainary AI Assistant on brainary.io. Give clear, concise, practical engineering answers about software architecture, UI/UX design, debugging, and web development.`;

function buildProjectContext(projectFiles?: Record<string, string>): string {
  if (!projectFiles || typeof projectFiles !== 'object') return '';
  const allEntries = Object.entries(projectFiles).filter(
    ([path, content]) => path && typeof content === 'string'
  );
  if (allEntries.length === 0) return '';

  const manifest = allEntries.map(([path, content]) => `- ${path} (${content.length} chars)`).join('\n');
  const blocks: string[] = [];
  let totalChars = 0;
  const MAX_TOTAL_CHARS = 120_000;

  for (const [path, content] of allEntries.slice(0, 24)) {
    const trimmed = content.slice(0, 16_000);
    if (totalChars + trimmed.length > MAX_TOTAL_CHARS) break;
    totalChars += trimmed.length;
    blocks.push(`--- FILE: ${path} ---\n${trimmed}`);
  }

  return `Current workspace files (${allEntries.length} total):\n${manifest}\n\n${blocks.join('\n\n')}`;
}

export async function handleAiRoutes(
  request: Request,
  env: Env,
  segments: string[],
  waitUntil?: (p: Promise<unknown>) => void
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // POST /api/canvas/agent-stream (SSE streaming with live incremental file_write events)
  if (segments[0] === 'canvas' && segments[1] === 'agent-stream' && method === 'POST') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    const body = await readJsonBody<{
      prompt?: string;
      projectFiles?: Record<string, string>;
      history?: Array<{ role?: string; content?: string }>;
      provider?: string;
      model?: string;
      temperature?: number;
      maxTokens?: number;
    }>(request);

    const userPrompt = (body?.prompt || '').trim();
    if (!userPrompt) return errorResponse('Prompt is required.', 400);

    const resolved = resolveProvider(env, body?.provider, body?.model);
    if (!resolved) {
      return errorResponse(
        'No AI provider API key is configured. Add GEMINI_API_KEY, MISTRAL_API_KEY, XAI_API_KEY, or OPENAI_API_KEY in Cloudflare Pages secrets.',
        503
      );
    }

    const messages: ChatTurn[] = [{ role: 'system', content: CANVAS_SYSTEM_PROMPT }];
    const contextText = buildProjectContext(body?.projectFiles);
    if (contextText) {
      messages.push({ role: 'user', content: contextText });
    }
    if (Array.isArray(body?.history)) {
      for (const h of body.history.slice(-12)) {
        if (!h?.content) continue;
        messages.push({
          role: h.role === 'assistant' || h.role === 'model' ? 'assistant' : 'user',
          content: String(h.content),
        });
      }
    }
    messages.push({ role: 'user', content: userPrompt });

    const encoder = new TextEncoder();
    const { readable, writable } = new TransformStream<Uint8Array, Uint8Array>();
    const writer = writable.getWriter();

    const sendEvent = async (payload: Record<string, unknown>) => {
      await writer.write(encoder.encode(`data: ${JSON.stringify(payload)}\n\n`));
    };

    const runStream = async () => {
      const startedAt = Date.now();
      try {
        await sendEvent({
          type: 'status',
          message: `Generating with ${resolved.provider} (${resolved.model})...`,
        });

        const existingFiles = body?.projectFiles || {};
        const emittedFiles = new Map<string, string>();
        let accumulated = '';
        let pendingQueue = Promise.resolve();

        const result = await streamCompletion(
          env,
          {
            provider: resolved.provider,
            model: resolved.model,
            messages,
            temperature: body?.temperature,
            maxTokens: Math.max(body?.maxTokens || 8192, 8192),
          },
          (chunk) => {
            accumulated += chunk;
            pendingQueue = pendingQueue.then(async () => {
              await sendEvent({ type: 'text', content: chunk });

              // Emit completed file blocks LIVE as they finish streaming
              if (chunk.includes('```')) {
                const parsedSoFar = parseFileBlocks(accumulated);
                for (const [path, content] of Object.entries(parsedSoFar)) {
                  if (emittedFiles.get(path) !== content) {
                    emittedFiles.set(path, content);
                    await sendEvent({
                      type: 'tool_start',
                      tool: 'write_file',
                      input: { path },
                    });
                    await sendEvent({ type: 'file_write', path, content });
                    await sendEvent({
                      type: 'tool_result',
                      tool: 'write_file',
                      success: true,
                      summary: `Wrote ${path} (${content.length} chars)`,
                    });
                  }
                }
              }
            });
          }
        );

        await pendingQueue;

        const mergedFiles = extractFilesFromOutput(result.text, existingFiles);
        const deletedFiles = extractDeletedFiles(result.text);

        // Emit any remaining files not emitted during streaming
        for (const [path, content] of Object.entries(mergedFiles)) {
          if (existingFiles[path] !== content && emittedFiles.get(path) !== content) {
            emittedFiles.set(path, content);
            await sendEvent({ type: 'file_write', path, content });
            await sendEvent({
              type: 'tool_result',
              tool: 'write_file',
              success: true,
              summary: `Wrote ${path} (${content.length} chars)`,
            });
          }
        }

        // Emit file deletions
        for (const delPath of deletedFiles) {
          if (delPath in existingFiles) {
            await sendEvent({ type: 'file_delete', path: delPath });
          }
        }

        await sendEvent({
          type: 'done',
          projectFiles: mergedFiles,
          deletedFiles,
          provider: result.provider,
          model: result.model,
          fileCount: Object.keys(mergedFiles).length,
          summary: `Completed with ${result.provider}/${result.model} (${emittedFiles.size} file${emittedFiles.size === 1 ? '' : 's'} updated)`,
          latencyMs: Date.now() - startedAt,
        });
      } catch (err: any) {
        await sendEvent({
          type: 'error',
          error: err?.message || 'AI generation failed',
        });
      } finally {
        await writer.close();
      }
    };

    const streamTask = runStream();
    if (waitUntil) waitUntil(streamTask);

    return new Response(readable, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        Connection: 'keep-alive',
      },
    });
  }

  // POST /api/canvas/chat
  if (segments[0] === 'canvas' && segments[1] === 'chat' && method === 'POST') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    const body = await readJsonBody<{
      message?: string;
      conversationHistory?: Array<{ role?: string; content?: string; text?: string }>;
      provider?: string;
      model?: string;
      temperature?: number;
      maxTokens?: number;
    }>(request);

    const message = (body?.message || '').trim();
    if (!message) return errorResponse('Message is required.', 400);

    const messages: ChatTurn[] = [{ role: 'system', content: CHAT_SYSTEM_PROMPT }];
    if (Array.isArray(body?.conversationHistory)) {
      for (const h of body.conversationHistory.slice(-10)) {
        const text = h?.content || h?.text;
        if (!text) continue;
        messages.push({
          role: h.role === 'assistant' || h.role === 'model' ? 'assistant' : 'user',
          content: String(text),
        });
      }
    }
    messages.push({ role: 'user', content: message });

    try {
      const result = await generateCompletion(env, {
        provider: body?.provider,
        model: body?.model,
        messages,
        temperature: body?.temperature,
        maxTokens: body?.maxTokens,
      });
      return jsonResponse({
        success: true,
        message: result.text,
        provider: result.provider,
        model: result.model,
      });
    } catch (err: any) {
      return errorResponse(err?.message || 'Chat request failed.', 503);
    }
  }

  // POST /api/canvas/generate (multi-file compatible)
  if (segments[0] === 'canvas' && segments[1] === 'generate' && method === 'POST') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    const body = await readJsonBody<{
      prompt?: string;
      currentCode?: string;
      projectFiles?: Record<string, string>;
      targetLanguage?: string;
      provider?: string;
      model?: string;
    }>(request);

    const prompt = (body?.prompt || '').trim();
    if (!prompt) return errorResponse('Prompt is required.', 400);

    const messages: ChatTurn[] = [
      { role: 'system', content: CANVAS_SYSTEM_PROMPT },
      ...(body?.projectFiles ? [{ role: 'user' as const, content: buildProjectContext(body.projectFiles) }] : []),
      {
        role: 'user',
        content: body?.currentCode
          ? `Existing code:\n\`\`\`\n${body.currentCode}\n\`\`\`\n\nRequest: ${prompt}`
          : prompt,
      },
    ];

    try {
      const result = await generateCompletion(env, {
        provider: body?.provider,
        model: body?.model,
        messages,
        maxTokens: 8192,
      });
      const files = extractFilesFromOutput(result.text, body?.projectFiles || {});
      const mainFile =
        'index.html' in files
          ? 'index.html'
          : 'App.tsx' in files
            ? 'App.tsx'
            : Object.keys(files)[0];
      return jsonResponse({
        success: true,
        code: mainFile ? files[mainFile] : result.text,
        files,
        mainFile,
        language: body?.targetLanguage || (mainFile?.endsWith('.tsx') ? 'react' : 'html'),
        provider: result.provider,
        model: result.model,
      });
    } catch (err: any) {
      return errorResponse(err?.message || 'Generation failed.', 503);
    }
  }

  // POST /api/canvas/agent-respond/:id
  if (segments[0] === 'canvas' && segments[1] === 'agent-respond' && method === 'POST') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);
    return jsonResponse({ success: true });
  }

  // POST /api/ai/analyze-errors
  if (segments[0] === 'ai' && segments[1] === 'analyze-errors' && method === 'POST') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);
    const body = await readJsonBody<{ code?: string; error?: string; provider?: string }>(request);
    if (!body?.code || !body?.error) return errorResponse('Code and error are required.', 400);

    try {
      const result = await generateCompletion(env, {
        provider: body.provider,
        messages: [
          {
            role: 'system',
            content:
              'Analyze the code error and respond as JSON with keys "analysis" (string) and "suggestions" (string array).',
          },
          { role: 'user', content: `Error:\n${body.error}\n\nCode:\n${body.code}` },
        ],
      });
      const cleaned = result.text.replace(/^```json\s*|\s*```$/g, '').trim();
      try {
        const parsed = JSON.parse(cleaned);
        return jsonResponse({
          analysis: parsed.analysis || result.text,
          suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
          provider: result.provider,
          model: result.model,
        });
      } catch {
        return jsonResponse({
          analysis: result.text,
          suggestions: [],
          provider: result.provider,
          model: result.model,
        });
      }
    } catch (err: any) {
      return errorResponse(err?.message || 'Error analysis failed.', 503);
    }
  }

  // POST /api/ai/generate-tests
  if (segments[0] === 'ai' && segments[1] === 'generate-tests' && method === 'POST') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);
    const body = await readJsonBody<{ code?: string; language?: string; provider?: string }>(request);
    if (!body?.code) return errorResponse('Code is required.', 400);

    try {
      const result = await generateCompletion(env, {
        provider: body.provider,
        messages: [
          {
            role: 'system',
            content: `Write comprehensive unit tests for the provided ${body.language || 'javascript'} code.`,
          },
          { role: 'user', content: body.code },
        ],
      });
      return jsonResponse({
        tests: result.text,
        provider: result.provider,
        model: result.model,
      });
    } catch (err: any) {
      return errorResponse(err?.message || 'Test generation failed.', 503);
    }
  }

  // POST /api/ai/analyze-refactoring
  if (segments[0] === 'ai' && segments[1] === 'analyze-refactoring' && method === 'POST') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);
    const body = await readJsonBody<{ code?: string; provider?: string }>(request);
    if (!body?.code) return errorResponse('Code is required.', 400);

    try {
      const result = await generateCompletion(env, {
        provider: body.provider,
        messages: [
          {
            role: 'system',
            content:
              'Refactor the provided code and respond as JSON with keys "suggestions" (string array) and "refactored" (string).',
          },
          { role: 'user', content: body.code },
        ],
      });
      const cleaned = result.text.replace(/^```json\s*|\s*```$/g, '').trim();
      try {
        const parsed = JSON.parse(cleaned);
        return jsonResponse({
          suggestions: Array.isArray(parsed.suggestions) ? parsed.suggestions : [],
          refactored: parsed.refactored || result.text,
          provider: result.provider,
          model: result.model,
        });
      } catch {
        return jsonResponse({
          suggestions: [],
          refactored: result.text,
          provider: result.provider,
          model: result.model,
        });
      }
    } catch (err: any) {
      return errorResponse(err?.message || 'Refactoring analysis failed.', 503);
    }
  }

  return null;
}
