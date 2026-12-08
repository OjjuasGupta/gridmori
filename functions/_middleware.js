export function onRequest({ request, next }) {
  const url = new URL(request.url);
  const isPageRequest = request.method === 'GET' || request.method === 'HEAD';
  const isVerificationFile = /^\/google[\da-f]+\.html$/i.test(url.pathname);

  if (url.hostname === 'heartopiaarttool.pages.dev' && isPageRequest && !isVerificationFile) {
    url.hostname = 'www.heartopiaarttool.publicvm.com';
    return Response.redirect(url.toString(), 301);
  }

  return next();
}
