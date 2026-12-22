export const SITE = {
  title: 'Your Site Name',
  author: 'Your Name',
  description: 'Notes on software engineering, with demos you can run.',
  // Production origin, without a trailing slash. Keep giscus.json in step (a test checks this).
  url: 'https://example.com',
};

/**
 * Values from https://giscus.app. They are public identifiers, not secrets.
 * Comments are hidden until repo, repoId and categoryId are all set.
 */
export const GISCUS = {
  repo: '', // 'owner/name'
  repoId: '',
  category: 'Comments',
  categoryId: '',
};

export const commentsEnabled = Boolean(GISCUS.repo && GISCUS.repoId && GISCUS.categoryId);
