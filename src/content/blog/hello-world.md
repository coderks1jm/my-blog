---
title: 'Sample post: hello, world'
description: A placeholder post that shows code highlighting. Replace it with your own.
pubDate: 2026-12-22
tags: [meta, csharp]
commentId: hello-world
---

This is **placeholder content**. Edit or delete `src/content/blog/hello-world.md`.

## Code highlighting

Code is highlighted when the site is built, so readers download no JavaScript for it.

```csharp
var recent = posts
    .Where(p => !p.IsDraft)
    .OrderByDescending(p => p.PublishedOn)
    .Take(5);
```

```sql
SELECT title, published_on
FROM posts
WHERE is_draft = 0
ORDER BY published_on DESC;
```

## Everything else

| Feature | Syntax         |
| ------- | -------------- |
| Link    | `[text](url)`  |
| Image   | `![alt](path)` |

> Quotes, lists and footnotes work as in any Markdown file.
