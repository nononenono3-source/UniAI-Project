document.addEventListener('DOMContentLoaded', () => {
  const navToggle = document.getElementById('navToggle');
  const navMenu = document.getElementById('navMenu');
  navToggle?.addEventListener('click', () => navMenu.classList.toggle('active'));

  document.getElementById('ctaBtn')?.addEventListener('click', () =>
    document.getElementById('login-options')?.classList.remove('hidden')
  );
});
