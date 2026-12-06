const kinds = new Set(['guide', 'preview', 'share']);

export async function onRequestPost({request, env}) {
  if (request.headers.get('origin') !== new URL(request.url).origin) return new Response(null, {status: 403});
  const kind = new URL(request.url).searchParams.get('kind');
  if (!kinds.has(kind)) return new Response(null, {status: 400});
  if (!env.EXPORT_COUNTS) return new Response(null, {status: 503});
  const day = new Date().toISOString().slice(0, 10);
  await env.EXPORT_COUNTS.prepare(
    'INSERT INTO daily_exports(day, kind, total) VALUES (?, ?, 1) ON CONFLICT(day,kind) DO UPDATE SET total=total+1'
  ).bind(day,kind).run();
  return new Response(null, {status: 204});
}
