# my-blog

A static blog with browser-only demos. Built with Astro, hosted on Cloudflare, with comments in GitHub Discussions through Giscus.

## Run it

Needs Node 22.23.4 or later.

```sh
npm ci
npm run dev       # http://localhost:4321, with drafts and live reload
npm run build     # writes dist/, including the search index
npm run preview   # serves dist/ on http://localhost:8787 with the production headers
npm run check     # type check
npm test          # browser tests against dist/, so build first
```

Before the first test run: `npx playwright install chromium`.

### With Docker

```sh
docker compose up dev                                 # http://localhost:4321
docker compose --profile preview up --build preview   # http://localhost:8787
```

- After dependencies change, run `docker compose down -v`, then `docker compose up --build dev`.
- The dev container polls for file changes, so live reload works from a Windows drive such as `C:\`. Keeping the repo inside the WSL file system is still faster.
- On Linux, the container runs as user ID 1000, which must be able to write to the project folder.

Docker is for local use only. Production has no container.

## Write a post

Add a `.md` or `.mdx` file to `src/content/blog/`. The file name becomes the URL.

```yaml
---
title: My post
description: One sentence for lists, search engines and RSS.
pubDate: 2026-12-22
tags: [dotnet, sql]
draft: true          # remove to publish
commentId: my-post   # must be unique; never change it after publishing
---
```

`socialImage: /images/my-card.png` is optional. It names a 1200 × 627 image in `public/images` that LinkedIn and other sites show when the post is shared.

`commentId` names the GitHub discussion, so comments survive a renamed file or a new domain. Set `comments: false` to turn comments off for a post.

Drafts are left off the site, but anyone can read them if this repo is public.

## Add a demo

1. Create `src/demos/<slug>/` with an Astro component and its TypeScript. `regex-tester` is an example.
2. List it in `src/demos/index.ts`.
3. Add `src/pages/demos/<slug>.astro`.

The Content Security Policy blocks inline scripts and `<style>` elements. Load code from a `<script>` that imports a file, as `regex-tester` does. Astro `client:*` components will not work. If a demo needs another host, add that host to `public/_headers`. `npm run dev` does not apply these headers, so check new demos with `npm run preview`.

## Light and dark mode

The site follows the visitor's system setting. The button in the header overrides it for that browser. Define colors in `src/styles/global.css` with `light-dark()`, not a `prefers-color-scheme` media query, so they follow the button.

## Deploy

1. In Cloudflare, create a Worker by importing this GitHub repo. Its name must match `name` in `wrangler.jsonc`.
2. Set the build command to `npm run build` and the deploy command to `npx wrangler deploy`.
3. Set `url` in `src/config.ts` and `origins` in `giscus.json` to the `https://….workers.dev` address, then push.

Every push to `main` then deploys. Cloudflare does not wait for GitHub Actions, so protect `main` and require the `test` and `docker` checks on pull requests.

Each pull request also gets a preview site, and Cloudflare posts its URL as a comment there. Preview URLs are public.

### Attach a domain

1. Add the domain to the Worker in Cloudflare.
2. Update `url` in `src/config.ts` and `origins` in `giscus.json`.
3. Add these rules to `public/_headers`, using your own `workers.dev` address:

   ```
   https://my-blog.YOUR-SUBDOMAIN.workers.dev/*
     X-Robots-Tag: noindex

   https://YOUR-DOMAIN/*
     Strict-Transport-Security: max-age=31536000
   ```

## Turn on comments

1. In the public GitHub repo, enable Discussions and create a category called `Comments` with the **Announcement** format. Visitors can then reply but cannot open threads there themselves.
2. Install the [Giscus app](https://github.com/apps/giscus) on this repo only.
3. Enter the repo at [giscus.app](https://giscus.app) and copy the repo and category IDs into `src/config.ts`. They are not secret.

Moderate in the repo's Discussions tab, where you can hide, delete, lock or block. Watch the repo's discussions to be notified of new comments.

## Upkeep

Dependabot opens grouped updates monthly. Also turn on Dependabot security updates in the repo settings. Roll back a bad deploy from the Worker's Deployments page in Cloudflare.

Visitor statistics are in the Cloudflare dashboard under Web Analytics. Nothing is shown on the site.

`npm audit` currently reports advisories in `css-what` and `domutils`, which Astro uses through `svgo` at build time. That code never reaches visitors and only processes files in this repo. Do not run `npm audit fix --force`: it downgrades Astro by two major versions.
