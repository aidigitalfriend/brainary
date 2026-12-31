import { errorResponse, jsonResponse } from '../http';

/**
 * Clean, graceful Phase 2/3 stubs so panels never crash with HTML 404s.
 */
export function handlePhaseStubRoutes(request: Request, segments: string[]): Response | null {
  const method = request.method.toUpperCase();
  const root = segments[0];

  // Hosting & Deploy (Phase 2)
  if (root === 'hosting') {
    if (segments[1] === 'my-apps' && method === 'GET') {
      return jsonResponse({ success: true, apps: [] });
    }
    return errorResponse('Built-in app hosting is coming in Phase 2.', 501);
  }
  if (root === 'deploy') {
    return errorResponse('Cloud deployment integrations are coming in Phase 2.', 501);
  }

  // Credentials (Phase 2)
  if (root === 'credentials') {
    if (segments.length === 1 && method === 'GET') {
      return jsonResponse({ success: true, credentials: [] });
    }
    return errorResponse('Deployment credentials management is coming in Phase 2.', 501);
  }

  // Assets (Phase 2 - R2)
  if (root === 'assets') {
    if (segments.length === 1 && method === 'GET') {
      return jsonResponse({ success: true, assets: [] });
    }
    return errorResponse('Asset storage (Cloudflare R2) is coming in Phase 2.', 501);
  }

  // Workspace databases & collaborators (Phase 2 / Phase 3)
  if (root === 'workspace' && segments[1] === 'databases') {
    if (segments.length === 2 && method === 'GET') {
      return jsonResponse({ success: true, databases: [] });
    }
    return errorResponse('Workspace database tools are coming in Phase 2.', 501);
  }
  if (
    root === 'workspace' &&
    segments[1] === 'projects' &&
    (segments[3] === 'collaborators' || segments[3] === 'share-link')
  ) {
    if (segments[3] === 'collaborators' && method === 'GET') {
      return jsonResponse({ success: true, collaborators: [], invites: [] });
    }
    return errorResponse('Realtime collaboration is coming in Phase 3.', 501);
  }

  // Agent Tools & History (Phase 2)
  if (root === 'agent') {
    if (segments[1] === 'tools' && method === 'GET') {
      return jsonResponse({ success: true, tools: [] });
    }
    if (segments[1] === 'tool-history') {
      if (method === 'GET') return jsonResponse({ success: true, items: [] });
      if (method === 'DELETE') return jsonResponse({ success: true });
    }
    if (segments[1] === 'run-tool') {
      return errorResponse('Backend tool execution is coming in Phase 2.', 501);
    }
  }

  // Video Generation (Phase 3)
  if (root === 'video') {
    if (segments[1] === 'providers' && method === 'GET') {
      return jsonResponse({ success: true, providers: [] });
    }
    if (segments[1] === 'history' && method === 'GET') {
      return jsonResponse({ success: true, videos: [] });
    }
    return errorResponse('Video generation is coming in Phase 3.', 501);
  }

  // Billing / Stripe (Deferred)
  if (root === 'billing') {
    if (segments[1] === 'usage' && method === 'GET') {
      return jsonResponse({ success: true, usage: [] });
    }
    if (segments[1] === 'packages' && method === 'GET') {
      return jsonResponse({ success: true, packages: [] });
    }
    if (segments[1] === 'credits' && method === 'GET') {
      return jsonResponse({ success: true, credits: { balance: 0 } });
    }
    return errorResponse('Billing is not enabled yet.', 501);
  }
  if (root === 'stripe') {
    return errorResponse('Stripe billing is deferred to a future phase.', 501);
  }

  // Server-side Code Execution (Phase 2)
  if (root === 'canvas' && segments[1] === 'execute') {
    return jsonResponse(
      {
        stdout: '',
        stderr:
          'Server-side code execution is coming in Phase 2. HTML, React, and JS apps run live in the browser preview.',
        exitCode: 1,
        executionTime: 0,
      },
      501
    );
  }

  // Speech Synthesis (Phase 2)
  if (root === 'speech') {
    return errorResponse('Server-side text-to-speech is coming in Phase 2.', 501);
  }

  // Cloud Sandbox Containers (Phase 3)
  if (root === 'sandbox') {
    return errorResponse('Cloud sandbox containers are coming in Phase 3.', 501);
  }

  return null;
}
