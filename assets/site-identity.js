(() => {
  const schema = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': 'https://www.heartopiaarttool.publicvm.com/#website',
    name: 'Heartopia Art Tool',
    alternateName: 'Heartopia Pixel Art Generator',
    url: 'https://www.heartopiaarttool.publicvm.com/'
  };
  const head = document.head;
  if (!head) return;
  if (!head.querySelector('meta[property="og:site_name"]')) {
    const meta = document.createElement('meta');
    meta.setAttribute('property', 'og:site_name');
    meta.content = 'Heartopia Art Tool';
    head.appendChild(meta);
  }
  if (!head.querySelector('meta[name="application-name"]')) {
    const meta = document.createElement('meta');
    meta.name = 'application-name';
    meta.content = 'Heartopia Art Tool';
    head.appendChild(meta);
  }
  if (!head.querySelector('script[data-gridmori-site]')) {
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset.gridmoriSite = 'true';
    script.textContent = JSON.stringify(schema);
    head.appendChild(script);
  }
})();
