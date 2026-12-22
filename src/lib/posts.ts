import { type CollectionEntry, getCollection } from 'astro:content';

export type Post = CollectionEntry<'blog'>;

/** All visible posts, newest first. Drafts appear only in `npm run dev`. */
export async function getPosts(): Promise<Post[]> {
  const all = await getCollection('blog');

  const seen = new Map<string, string>();
  for (const { id, data } of all) {
    const other = seen.get(data.commentId);
    if (other) {
      throw new Error(`Posts "${other}" and "${id}" share commentId "${data.commentId}"`);
    }
    seen.set(data.commentId, id);
  }

  return all
    .filter((post) => import.meta.env.DEV || !post.data.draft)
    .sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}
