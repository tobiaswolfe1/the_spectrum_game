// Apply the saved theme before styles paint. The studio has its own appearance.
(() => {
  const root = document.documentElement;
  const storedTheme = () => { try { return localStorage.getItem('spectrum-theme'); } catch { return null; } };
  function applyTheme(theme) {
    const dark = theme !== 'light';
    const changed = root.dataset.theme && root.dataset.theme !== (dark ? 'dark' : 'light');
    if (changed) root.classList.add('theme-switching');
    root.dataset.theme = dark ? 'dark' : 'light';
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#090b0c' : '#f5f7f2');
    const button = document.getElementById('theme-toggle');
    if (button) {
      button.setAttribute('aria-checked', String(dark));
      button.title = dark ? 'Switch to light mode' : 'Switch to dark mode';
      button.querySelector('.theme-label').textContent = dark ? 'Dark' : 'Light';
    }
    if (changed) requestAnimationFrame(() => requestAnimationFrame(() => root.classList.remove('theme-switching')));
  }
  applyTheme(storedTheme());
  document.addEventListener('DOMContentLoaded', () => {
    applyTheme(root.dataset.theme);
    document.getElementById('theme-toggle').addEventListener('click', () => {
      const theme = root.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(theme);
      try { localStorage.setItem('spectrum-theme', theme); } catch { /* The switch also works without storage. */ }
    });
  });
  window.addEventListener('storage', event => {
    if (event.key === 'spectrum-theme') applyTheme(event.newValue);
  });
})();
