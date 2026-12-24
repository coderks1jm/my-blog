export const SITE = {
  title: 'Tarun Singh',
  author: 'Tarun Singh',
  description: 'Random musings and thoughts on software engineering',
  // Production origin, without a trailing slash. Keep giscus.json in step (a test checks this).
  url: 'https://my-blog.tarun10k.workers.dev',
};

/**
 * Values from https://giscus.app. They are public identifiers, not secrets.
 * Comments are hidden until repo, repoId and categoryId are all set.
 */
export const GISCUS = {
  repo: 'coderks1jm/my-blog',
  repoId: 'R_kgDOWd_Vpw',
  category: 'Comments',
  categoryId: 'DIC_kwDOWd_Vp84DOLvw',
};

export const commentsEnabled = Boolean(GISCUS.repo && GISCUS.repoId && GISCUS.categoryId);
