import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Use lowercase words joined by hyphens');

const blog = defineCollection({
  loader: glob({ base: './src/content/blog', pattern: '**/*.{md,mdx}' }),
  schema: z.object({
    title: z.string(),
    description: z.string(),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    tags: z.array(slug).default([]),
    draft: z.boolean().default(false),
    // Shown when the post is shared, for example on LinkedIn. A 1200 x 627 file in public/images.
    socialImage: z.string().startsWith('/images/').optional(),
    comments: z.boolean().default(true),
    // Names the GitHub discussion. Never change it once a post is published.
    commentId: slug,
  }),
});

export const collections = { blog };
