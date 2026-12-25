// The light/dark button. public/theme.js applies a saved choice before the page is drawn.
type Theme = 'light' | 'dark';

const GISCUS_ORIGIN = 'https://giscus.app';
const root = document.documentElement;
const systemDark = matchMedia('(prefers-color-scheme: dark)');
const button = document.querySelector<HTMLButtonElement>('.theme-toggle')!;

const systemTheme = (): Theme => (systemDark.matches ? 'dark' : 'light');
const currentTheme = () => (root.dataset.theme as Theme | undefined) ?? systemTheme();

function updateButton() {
  const next = currentTheme() === 'dark' ? 'light' : 'dark';
  button.dataset.next = next;
  button.ariaLabel = button.title = `Switch to ${next} mode`;
}

function updateComments() {
  document.querySelector<HTMLIFrameElement>('iframe.giscus-frame')?.contentWindow?.postMessage(
    { giscus: { setConfig: { theme: root.dataset.theme ?? 'preferred_color_scheme' } } },
    GISCUS_ORIGIN,
  );
}

button.addEventListener('click', () => {
  const next: Theme = currentTheme() === 'dark' ? 'light' : 'dark';
  // Choosing the system's own mode clears the choice, so the site follows the system again.
  const followSystem = next === systemTheme();
  if (followSystem) delete root.dataset.theme;
  else root.dataset.theme = next;
  try {
    if (followSystem) localStorage.removeItem('theme');
    else localStorage.setItem('theme', next);
  } catch {
    // Storage is blocked, so the choice lasts only for this page.
  }
  updateButton();
  updateComments();
});

systemDark.addEventListener('change', updateButton);

// Giscus starts with the system setting. Its first message shows that it is ready for a saved choice.
function onGiscusReady({ origin }: MessageEvent) {
  if (origin !== GISCUS_ORIGIN) return;
  removeEventListener('message', onGiscusReady);
  if (root.dataset.theme) updateComments();
}
addEventListener('message', onGiscusReady);

updateButton();
