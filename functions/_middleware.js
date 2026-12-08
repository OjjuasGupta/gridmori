const SITE_URL = 'https://www.heartopiaarttool.publicvm.com/';
const SITE_NAME = 'Heartopia Art Tool';
const ORGANIZATION_ID = `${SITE_URL}#organization`;
const WEBSITE_ID = `${SITE_URL}#website`;

const WEBSITE_SCHEMA = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  '@id': WEBSITE_ID,
  name: SITE_NAME,
  alternateName: 'Heartopia Pixel Art Generator',
  url: SITE_URL,
  publisher: {
    '@type': 'Organization',
    '@id': ORGANIZATION_ID,
    name: SITE_NAME,
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: `${SITE_URL}assets/og.png`
    }
  }
};

function buildIdentityHead(html) {
  const additions = [];

  if (!/property=["']og:site_name["']/i.test(html)) {
    additions.push(`<meta property="og:site_name" content="${SITE_NAME}">`);
  }

  if (!/name=["']application-name["']/i.test(html)) {
    additions.push(`<meta name="application-name" content="${SITE_NAME}">`);
  }

  if (!/name=["']apple-mobile-web-app-title["']/i.test(html)) {
    additions.push(`<meta name="apple-mobile-web-app-title" content="${SITE_NAME}">`);
  }

  if (!/name=["']author["']/i.test(html)) {
    additions.push(`<meta name="author" content="${SITE_NAME}">`);
  }

  if (!html.includes(WEBSITE_ID)) {
    additions.push(`<script type="application/ld+json" data-gridmori-website>${JSON.stringify(WEBSITE_SCHEMA)}</script>`);
  }

  return additions.join('');
}

export async function onRequest(context) {
  const response = await context.next();
  const contentType = response.headers.get('content-type') || '';

  if (!contentType.toLowerCase().includes('text/html')) {
    return response;
  }

  const html = await response.text();
  const additions = buildIdentityHead(html);

  if (!additions || !html.includes('</head>')) {
    return new Response(html, response);
  }

  const headers = new Headers(response.headers);
  headers.delete('content-length');

  return new Response(html.replace('</head>', `${additions}</head>`), {
    status: response.status,
    statusText: response.statusText,
    headers
  });
}
