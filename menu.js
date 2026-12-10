const menu = document.querySelector('#site-menu');
const menuToggle = document.querySelector('[aria-controls="site-menu"]');

menuToggle.addEventListener('click', () => {
  menu.showModal();
  menu.scrollTop = 0;
  menuToggle.setAttribute('aria-expanded', 'true');
});

menu.addEventListener('close', () => {
  menuToggle.setAttribute('aria-expanded', 'false');
});

menu.addEventListener('click', (event) => {
  if (event.target.closest('a[href]')) menu.close();
});
