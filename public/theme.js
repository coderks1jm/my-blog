// Applies a saved light or dark choice before the page is drawn.
// ThemeToggle.astro saves it. With no saved choice, the site follows the system setting.
try {
  const saved = localStorage.getItem('theme');
  if (saved === 'light' || saved === 'dark') document.documentElement.dataset.theme = saved;
} catch {
  // Storage is blocked, so follow the system setting.
}
