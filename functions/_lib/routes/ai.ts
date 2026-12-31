import {
  extractFilesFromOutput,
  generateCompletion,
  resolveProvider,
  streamCompletion,
  type ChatTurn,
} from '../ai';
import { getAuthenticatedUser } from '../auth';
import { errorResponse, jsonResponse, readJsonBody } from '../http';
import type { Env } from '../types';

const CANVAS_SYSTEM_PROMPT = `You are Brainary Canvas AI on brainary.io — an expert full-stack web app builder.
When building or modifying an application:
1. Produce clean, complete, working, responsive code with modern UI styling.
2. Wrap each file in a fenced code block using \`\`\`file:<path> (for example \`\`\`file:index.html, \`\`\`file:styles.css, \`\`\`file:index.js, or \`\`\`file:App.tsx).
3. For single-file web apps, prefer a complete self-contained \`\`\`file:index.html with embedded CSS/JS (or Tailwind CDN) so the live preview renders immediately with zero dead buttons.
4. Briefly explain what you built or changed outside the code blocks.`;

const CHAT_SYSTEM_PROMPT = `You are Brainary AI Assistant on brainary.io. Give clear, concise, helpful answers about software architecture, debugging, UI design, and web development.`;

function buildProjectContext(projectFiles?: Record<string, string>): string {
  if (!projectFiles || typeof projectFiles !== 'object') return '';
  const entries = Object.entries(projectFiles).slice(0, 12);
  if (entries.length === 0) return '';
  const blocks = entries.map(([path, content]) => {
    const trimmed = typeof content === 'string' ? content.slice(0, 12_000) : '';
    return `--- FILE: ${path} ---\n${trimmed}`;
  });
  return `Current workspace files:\n${blocks.join('\n\n')}`;
}

export async function handleAiRoutes(
  request: Request,
  env: Env,
  segments: string[],
  waitUntil?: (p: Promise<unknown>) => void
): Promise<Response | null> {
  const method = request.method.toUpperCase();

  // POST /api/canvas/agent-stream (SSE streaming)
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
      for (const h of body.history.slice(-10)) {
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

        let pendingQueue = Promise.resolve();
        const result = await streamCompletion(
          env,
          {
            provider: resolved.provider,
            model: resolved.model,
            messages,
            temperature: body?.temperature,
            maxTokens: body?.maxTokens,
          },
          (chunk) => {
            pendingQueue = pendingQueue.then(() => sendEvent({ type: 'text', content: chunk }));
          }
        );

        await pendingQueue;

        const existingFiles = body?.projectFiles || {};
        const mergedFiles = extractFilesFromOutput(result.text, existingFiles);

        for (const [path, content] of Object.entries(mergedFiles)) {
          if (existingFiles[path] !== content) {
            await sendEvent({ type: 'file_write', path, content });
          }
        }

        await sendEvent({
          type: 'done',
          projectFiles: mergedFiles,
          summary: `Completed with ${result.provider}/${result.model}`,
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

  // POST /api/canvas/generate (legacy compatibility)
  if (segments[0] === 'canvas' && segments[1] === 'generate' && method === 'POST') {
    const user = await getAuthenticatedUser(request, env);
    if (!user) return errorResponse('Authentication required.', 401);

    const body = await readJsonBody<{
      prompt?: string;
      currentCode?: string;
      targetLanguage?: string;
      provider?: string;
      model?: string;
    }>(request);

    const prompt = (body?.prompt || '').trim();
    if (!prompt) return errorResponse('Prompt is required.', 400);

    const messages: ChatTurn[] = [
      { role: 'system', content: CANVAS_SYSTEM_PROMPT },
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
      });
      const files = extractFilesFromOutput(result.text);
      const firstFile = Object.keys(files)[0];
      return jsonResponse({
        success: true,
        code: firstFile ? files[firstFile] : result.text,
        language: body?.targetLanguage || (firstFile?.endsWith('.tsx') ? 'react' : 'html'),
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
