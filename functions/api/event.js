const events = new Set(['image_selected', 'guide_generated', 'generation_failed']);

export async function onRequestPost({ request, env }) {
  const url = new URL(request.url);
  if (request.headers.get('origin') !== url.origin) return new Response(null, { status: 403 });
  const event = url.searchParams.get('event');
  if (!events.has(event)) return new Response(null, { status: 400 });
  if (!env.EXPORT_COUNTS) return new Response(null, { status: 503 });

  const day = new Date().toISOString().slice(0, 10);
  await env.EXPORT_COUNTS.prepare(
    'INSERT INTO daily_events (day, event, total) VALUES (?, ?, 1) ON CONFLICT(day, event) DO UPDATE SET total = total + 1'
  ).bind(day, event).run();
  return new Response(null, { status: 204 });
}
