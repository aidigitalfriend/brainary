import { safeJsonParse } from '../_lib/http';
import type { PagesContext } from '../_lib/types';

interface HostedSiteRow {
  id: string;
  slug: string;
  name: string;
  language: string;
  main_file: string;
  files_json: string;
  status: string;
}

const MIME_TYPES: Record<string, string> = {
  html: 'text/html; charset=utf-8',
  htm: 'text/html; charset=utf-8',
  css: 'text/css; charset=utf-8',
  js: 'application/javascript; charset=utf-8',
  mjs: 'application/javascript; charset=utf-8',
  ts: 'application/typescript; charset=utf-8',
  tsx: 'text/plain; charset=utf-8',
  jsx: 'text/plain; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml; charset=utf-8',
  xml: 'application/xml; charset=utf-8',
  txt: 'text/plain; charset=utf-8',
  md: 'text/markdown; charset=utf-8',
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  gif: 'image/gif',
  webp: 'image/webp',
  ico: 'image/x-icon',
  woff: 'font/woff',
  woff2: 'font/woff2',
};

function getMimeType(filePath: string): string {
  const ext = filePath.split('.').pop()?.toLowerCase() || '';
  return MIME_TYPES[ext] || 'text/plain; charset=utf-8';
}

function buildNotFoundPage(slug: string, filePath?: string): Response {
  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Site Not Found — Brainary Hosting</title>
  <style>
    body { margin: 0; min-height: 100vh; display: flex; align-items: center; justify-content: center; background: #09090b; color: #f4f4f5; font-family: Inter, system-ui, -apple-system, sans-serif; padding: 24px; }
    .card { max-width: 440px; width: 100%; background: #18181b; border: 1px solid rgba(255,255,255,0.1); border-radius: 16px; padding: 32px; text-align: center; }
    h1 { margin: 0 0 10px; font-size: 22px; }
    p { margin: 0 0 24px; color: #a1a1aa; font-size: 14px; line-height: 1.6; }
    code { background: #09090b; padding: 2px 6px; border-radius: 6px; color: #34d399; font-size: 12px; }
    a { display: inline-block; padding: 10px 20px; border-radius: 10px; background: #fff; color: #09090b; font-weight: 600; font-size: 14px; text-decoration: none; }
  </style>
</head>
<body>
  <div class="card">
    <h1>404 — Not Found</h1>
    <p>${
      filePath
        ? `File <code>${filePath.replace(/</g, '&lt;')}</code> was not found in hosted site <code>${slug.replace(/</g, '&lt;')}</code>.`
        : `No Brainary hosted site exists at <code>/sites/${slug.replace(/</g, '&lt;')}</code>.`
    }</p>
    <a href="https://brainary.io">Back to Brainary</a>
  </div>
</body>
</html>`;
  return new Response(html, {
    status: 404,
    headers: { 'Content-Type': 'text/html; charset=utf-8' },
  });
}

function wrapReactEntryAsHtml(siteName: string, appCode: string, cssCode?: string): string {
  // Strip ES module imports/exports so Babel standalone can run single-component React apps
  const transformed = appCode
    .replace(/^import\s+[\s\S]*?from\s+['"][^'"]+['"];?\s*$/gm, '')
    .replace(/export\s+default\s+function\s+(\w+)/g, 'function $1; window.__BrainaryApp = $1; function $1')
    .replace(/export\s+default\s+/g, 'window.__BrainaryApp = ');

  const escapedName = siteName.replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapedName}</title>
  <script src="https://cdn.tailwindcss.com"></script>
  <script crossorigin src="https://unpkg.com/react@18/umd/react.production.min.js"></script>
  <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.production.min.js"></script>
  <script src="https://unpkg.com/@babel/standalone/babel.min.js"></script>
  ${cssCode ? `<style>${cssCode}</style>` : ''}
</head>
<body class="bg-zinc-950 text-zinc-100">
  <div id="root"></div>
  <script type="text/babel">
    const { useState, useEffect, useRef, useMemo, useCallback, createContext, useContext } = React;
    ${transformed}
    const RootComp = window.__BrainaryApp || (typeof App !== 'undefined' ? App : null);
    if (RootComp) {
      ReactDOM.createRoot(document.getElementById('root')).render(React.createElement(RootComp));
    }
  </script>
</body>
</html>`;
}

export const onRequest = async (context: PagesContext): Promise<Response> => {
  const { request, env, waitUntil } = context;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return new Response('Method Not Allowed', { status: 405 });
  }

  const url = new URL(request.url);
  const rawAfterSites = url.pathname.replace(/^\/sites\/?/, '');
  if (!rawAfterSites) {
    return Response.redirect(`${url.origin}/`, 302);
  }

  const slashIdx = rawAfterSites.indexOf('/');
  const slug = decodeURIComponent(slashIdx === -1 ? rawAfterSites : rawAfterSites.slice(0, slashIdx)).trim();

  // Redirect /sites/<slug> -> /sites/<slug>/ so relative href="styles.css" and href="pricing.html" work
  if (slashIdx === -1) {
    return Response.redirect(`${url.origin}/sites/${encodeURIComponent(slug)}/${url.search}`, 301);
  }

  const requestedPath = decodeURIComponent(rawAfterSites.slice(slashIdx + 1))
    .replace(/^\/+/, '')
    .trim();

  const site = await env.DB.prepare(
    'SELECT id, slug, name, language, main_file, files_json, status FROM hosted_sites WHERE slug = ? LIMIT 1'
  )
    .bind(slug)
    .first<HostedSiteRow>();

  if (!site || site.status === 'PAUSED') {
    return buildNotFoundPage(slug);
  }

  const rawFiles = safeJsonParse<Record<string, string>>(site.files_json, {});
  // Normalize keys without leading slash
  const files: Record<string, string> = {};
  for (const [k, v] of Object.entries(rawFiles)) {
    if (typeof v === 'string') {
      files[k.replace(/^\/+/, '')] = v;
    }
  }

  // Resolve target file path
  let targetFile = requestedPath;
  if (!targetFile) {
    if ('index.html' in files) {
      targetFile = 'index.html';
    } else if (site.main_file && site.main_file.replace(/^\/+/, '') in files) {
      targetFile = site.main_file.replace(/^\/+/, '');
    } else {
      targetFile = Object.keys(files).find((k) => k.endsWith('.html')) || Object.keys(files)[0] || '';
    }
  }

  // Support clean URLs like /sites/<slug>/pricing -> pricing.html
  if (targetFile && !(targetFile in files)) {
    if (`${targetFile}.html` in files) {
      targetFile = `${targetFile}.html`;
    } else if (`${targetFile}/index.html` in files) {
      targetFile = `${targetFile}/index.html`;
    }
  }

  if (!targetFile || !(targetFile in files)) {
    return buildNotFoundPage(slug, requestedPath || site.main_file);
  }

  let body = files[targetFile];
  let contentType = getMimeType(targetFile);

  // If the root entry is a React/TSX file without an index.html, wrap in live React+Babel runner
  if (!requestedPath && (targetFile.endsWith('.tsx') || targetFile.endsWith('.jsx'))) {
    const css = files['styles.css'] || files['index.css'] || '';
    body = wrapReactEntryAsHtml(site.name, body, css);
    contentType = 'text/html; charset=utf-8';
  }

  // Increment view count asynchronously on HTML page loads
  if (contentType.startsWith('text/html')) {
    waitUntil(
      env.DB.prepare('UPDATE hosted_sites SET view_count = view_count + 1 WHERE id = ?')
        .bind(site.id)
        .run()
        .catch(() => {})
    );
  }

  return new Response(request.method === 'HEAD' ? null : body, {
    status: 200,
    headers: {
      'Content-Type': contentType,
      'Cache-Control': 'public, max-age=60, must-revalidate',
      'X-Brainary-Site': site.slug,
      'X-Content-Type-Options': 'nosniff',
    },
  });
};
