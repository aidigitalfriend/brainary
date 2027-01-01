import { errorResponse, jsonResponse } from '../http';

/**
 * Honest responses for features that legitimately require external container runtimes
 * or dedicated third-party media/database infrastructure (never returns fake success).
 */
export function handlePhaseStubRoutes(request: Request, segments: string[]): Response | null {
  const method = request.method.toUpperCase();
  const root = segments[0];

  // External workspace databases (requires dedicated user DB server)
  if (root === 'workspace' && segments[1] === 'databases') {
    if (segments.length === 2 && method === 'GET') {
      return jsonResponse({ success: true, databases: [] });
    }
    return errorResponse(
      'Provisioning external SQLite/Postgres database instances requires a dedicated database runtime. Brainary projects, hosted sites, assets, and chat history are persisted in Cloudflare D1 automatically.',
      501
    );
  }

  // Realtime multiplayer collaboration (requires Durable Objects WebSocket room)
  if (
    root === 'workspace' &&
    segments[1] === 'projects' &&
    (segments[3] === 'collaborators' || segments[3] === 'share-link')
  ) {
    if (segments[3] === 'collaborators' && method === 'GET') {
      return jsonResponse({ success: true, collaborators: [], invites: [] });
    }
    return errorResponse(
      'Realtime multiplayer rooms require Cloudflare Durable Objects WebSockets, which are not enabled on this project yet.',
      501
    );
  }

  // External video generation (requires Runway/Luma API key)
  if (root === 'video') {
    if (segments[1] === 'providers' && method === 'GET') {
      return jsonResponse({
        success: true,
        providers: [],
        notice: 'No external video generation API key (Runway / Luma / Replicate) is configured.',
      });
    }
    if (segments[1] === 'history' && method === 'GET') {
      return jsonResponse({ success: true, videos: [] });
    }
    return errorResponse(
      'Video generation requires configuring an external video model API key (e.g. RUNWAY_API_KEY) on the server.',
      501
    );
  }

  // Server-side non-JS language execution (Python/Go/Rust/C++ requires isolated container runner)
  if (root === 'canvas' && segments[1] === 'execute') {
    return jsonResponse(
      {
        stdout: '',
        stderr:
          'Server-side container execution (Python, Go, Rust, C++, Java) requires an external sandbox container runtime. HTML, CSS, JavaScript, and React websites run live directly in the browser preview and deploy to brainary.io/sites/<slug>/.',
        exitCode: 1,
        executionTime: 0,
      },
      501
    );
  }

  // Server-side TTS (frontend falls back automatically to Web Speech Synthesis)
  if (root === 'speech') {
    return errorResponse('Using browser Web Speech Synthesis (server TTS not configured).', 501);
  }

  // Cloud Sandbox Containers (requires ECS/Docker container runner)
  if (root === 'sandbox') {
    return errorResponse(
      'Cloud Docker sandbox containers require an external container runtime. Use the live Browser Preview and Brainary Hosting for instant previews and live URLs.',
      501
    );
  }

  return null;
}
