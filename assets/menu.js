const menu = document.querySelector('#menuBtn');
if (menu) {
  menu.setAttribute('aria-expanded', 'false');
  menu.addEventListener('click', () => {
    const open = menu.closest('header').classList.toggle('open');
    menu.setAttribute('aria-expanded', String(open));
  });
}
