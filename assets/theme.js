(() => {
  const root = document.documentElement;
  const system = matchMedia('(prefers-color-scheme: dark)');
  const storageKey = 'gm.theme';
  let preference;
  try { preference = localStorage.getItem(storageKey); } catch {}
  const current = () => ['dark', 'light'].includes(preference)
    ? preference
    : system.matches ? 'dark' : 'light';
  root.dataset.theme = current();

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.querySelector('#themeToggle');
    function update() {
      root.dataset.theme = current();
      button.setAttribute('aria-pressed', String(current() === 'dark'));
    }
    button.hidden = false;
    button.addEventListener('click', () => {
      preference = current() === 'dark' ? 'light' : 'dark';
      try { localStorage.setItem(storageKey, preference); } catch {}
      update();
    });
    system.addEventListener('change', update);
    window.addEventListener('storage', event => {
      if (event.key === storageKey || event.key === null) {
        preference = event.newValue;
        update();
      }
    });
    update();
  });
})();
