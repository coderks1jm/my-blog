interface PagefindResult {
  url: string;
  excerpt: string;
  meta: { title?: string };
}
interface Pagefind {
  /** Resolves to null when a newer call supersedes this one. */
  debouncedSearch(query: string): Promise<{ results: { data(): Promise<PagefindResult> }[] } | null>;
}

const form = document.querySelector<HTMLFormElement>('#search-form')!;
const input = document.querySelector<HTMLInputElement>('#search-input')!;
const status = document.querySelector<HTMLElement>('#search-status')!;
const list = document.querySelector<HTMLElement>('#search-results')!;

let pagefind: Promise<Pagefind> | undefined;
function load(): Promise<Pagefind> {
  // Generated after the Astro build, so Vite must not try to resolve it.
  const path = '/pagefind/pagefind.js';
  pagefind ??= import(/* @vite-ignore */ path);
  return pagefind;
}

/** Rebuilds an excerpt as text and <mark> nodes, dropping any other markup. */
function excerptNodes(html: string): Node[] {
  const { body } = new DOMParser().parseFromString(html, 'text/html');
  return [...body.childNodes].map((node) => {
    const text = node.textContent ?? '';
    if (node.nodeName !== 'MARK') return document.createTextNode(text);
    const mark = document.createElement('mark');
    mark.textContent = text;
    return mark;
  });
}

function renderResult({ url, excerpt, meta }: PagefindResult): HTMLElement {
  const item = document.createElement('li');
  const link = document.createElement('a');
  link.href = url;
  link.textContent = meta.title ?? url;
  const summary = document.createElement('p');
  summary.append(...excerptNodes(excerpt));
  item.append(link, summary);
  return item;
}

let latest = 0;
async function search() {
  const run = ++latest;
  const query = input.value.trim();
  history.replaceState(null, '', query ? `?q=${encodeURIComponent(query)}` : location.pathname);
  if (!query) {
    list.replaceChildren();
    status.textContent = '';
    return;
  }

  try {
    const response = await (await load()).debouncedSearch(query);
    if (!response || run !== latest) return;
    const results = await Promise.all(response.results.slice(0, 20).map((r) => r.data()));
    if (run !== latest) return;
    list.replaceChildren(...results.map(renderResult));
    const total = response.results.length;
    status.textContent =
      total === 0
        ? `No results for "${query}"`
        : `${total} result${total === 1 ? '' : 's'}${total > 20 ? ', showing the first 20' : ''}`;
  } catch (error) {
    console.error(error);
    status.textContent = import.meta.env.DEV
      ? 'Search works only on the built site: npm run build, then npm run preview.'
      : 'Search could not be loaded. Please reload the page.';
  }
}

form.addEventListener('submit', (event) => {
  event.preventDefault();
  void search();
});
input.addEventListener('input', () => void search());

input.value = new URLSearchParams(location.search).get('q') ?? '';
if (input.value) void search();
