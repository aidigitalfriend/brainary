import { getConfiguredProviders } from '../_lib/ai';
import { errorResponse, jsonResponse } from '../_lib/http';
import { handleAiRoutes } from '../_lib/routes/ai';
import { handleAuthRoutes } from '../_lib/routes/auth';
import { handleHostingRoutes } from '../_lib/routes/hosting';
import { handlePlatformRoutes } from '../_lib/routes/platform';
import { handlePhaseStubRoutes } from '../_lib/routes/stubs';
import { handleWorkspaceRoutes } from '../_lib/routes/workspace';
import type { PagesContext } from '../_lib/types';

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/^\/api\/?/, '').replace(/\/+$/, '');
  const segments = path ? path.split('/').map((s) => decodeURIComponent(s)) : [];

  try {
    // GET /api/health
    if (segments.length === 1 && segments[0] === 'health' && request.method === 'GET') {
      return jsonResponse({
        ok: true,
        service: 'brainary-canvas',
        domain: 'brainary.io',
        providers: getConfiguredProviders(env),
        features: {
          hosting: true,
          credentials: true,
          assets: true,
          build: true,
          tools: true,
        },
        timestamp: new Date().toISOString(),
      });
    }

    const authRes = await handleAuthRoutes(request, env, segments);
    if (authRes) return authRes;

    const aiRes = await handleAiRoutes(request, env, segments, context.waitUntil.bind(context));
    if (aiRes) return aiRes;

    const hostingRes = await handleHostingRoutes(request, env, segments);
    if (hostingRes) return hostingRes;

    const workspaceRes = await handleWorkspaceRoutes(request, env, segments);
    if (workspaceRes) return workspaceRes;

    const platformRes = await handlePlatformRoutes(request, env, segments);
    if (platformRes) return platformRes;

    const stubRes = handlePhaseStubRoutes(request, segments);
    if (stubRes) return stubRes;

    return errorResponse(`API route not found: /api/${path}`, 404);
  } catch (err: any) {
    console.error('[brainary-api] Unhandled error:', err);
    return errorResponse(err?.message || 'Internal server error', 500);
  }
};
