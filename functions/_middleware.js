export function onRequest({ request, next }) {
  const url = new URL(request.url);
  const isPageRequest = request.method === 'GET' || request.method === 'HEAD';
  const isVerificationFile = /^\/google[\da-f]+\.html$/i.test(url.pathname);

  if (url.hostname === 'heartopiaarttool.pages.dev' && isPageRequest && !isVerificationFile) {
    const headers = new Headers({ 'X-Robots-Tag': 'noindex' });

    if (url.pathname === '/robots.txt') {
      return new Response(null, { status: 404, headers });
    }

    url.hostname = 'www.heartopiaarttool.publicvm.com';
    headers.set('Location', url.toString());
    return new Response(null, { status: 301, headers });
  }

  return next();
}
