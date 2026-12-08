const menu = document.querySelector('#menuBtn');
if (menu) {
  menu.setAttribute('aria-expanded', 'false');
  menu.addEventListener('click', () => {
    const open = menu.closest('header').classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
  });
}

// Keep the Heartopia Art Tool brand signal consistent on every rendered page.
(() => {
  const head = document.head;
  if (!head) return;

  const ensureMeta = (selector, attribute, value, content) => {
    let meta = head.querySelector(selector);
    if (!meta) {
      meta = document.createElement('meta');
      meta.setAttribute(attribute, value);
      head.appendChild(meta);
    }
    meta.setAttribute('content', content);
  };

  ensureMeta('meta[property="og:site_name"]', 'property', 'og:site_name', 'Heartopia Art Tool');
  ensureMeta('meta[name="application-name"]', 'name', 'application-name', 'Heartopia Art Tool');
  ensureMeta('meta[name="author"]', 'name', 'author', 'Heartopia Art Tool');

  // Google uses WebSite structured data from the home page for the displayed
  // site name. Add one canonical definition only when the page lacks it.
  const isHome = location.pathname === '/' || location.pathname === '/index.html';
  const hasWebsiteSchema = Array.from(head.querySelectorAll('script[type="application/ld+json"]'))
    .some((node) => /"@type"\s*:\s*"WebSite"/.test(node.textContent || ''));

  if (isHome && !hasWebsiteSchema) {
    const schema = document.createElement('script');
    schema.type = 'application/ld+json';
    schema.dataset.gridmoriSite = 'true';
    schema.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      '@id': 'https://www.heartopiaarttool.publicvm.com/#website',
      name: 'Heartopia Art Tool',
      alternateName: 'Heartopia Pixel Art Generator',
      url: 'https://www.heartopiaarttool.publicvm.com/',
      publisher: {
        '@type': 'Organization',
        '@id': 'https://www.heartopiaarttool.publicvm.com/#organization',
        name: 'Heartopia Art Tool',
        url: 'https://www.heartopiaarttool.publicvm.com/',
        logo: {
          '@type': 'ImageObject',
          url: 'https://www.heartopiaarttool.publicvm.com/assets/og.png'
        }
      }
    });
    head.appendChild(schema);
  }
})();
