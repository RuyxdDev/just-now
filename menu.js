const menu = document.querySelector('#site-menu');

menu.addEventListener('click', (event) => {
  const link = event.target.closest('a');
  if (link) menu.hidePopover();
});
