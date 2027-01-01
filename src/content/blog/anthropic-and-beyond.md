---
title: Anthropic and beyond
description: Thoughts on recent events concerning Anthropic and what I am doing next
pubDate: 2026-12-31
tags: [anthropic, claude-desktop, frontier, open-weight]
draft: false
commentId: anthropic-and-beyond
---

The past two weeks have been eventful for Anthropic, not in a good way. 
Take a look at screenshot of best HN posts that I took on 22nd Dec:
![Best Hacker News posts on 22 December 2026](/images/hn-screenshot-2026-12-22.png)

Here is another screenshot I took today for best HN posts for the past 4 days:
![Best Hacker News posts on 30 December 2026](/images/hn-screenshot-2026-12-30.png)

## Why developers are not happy
Anthropic has become very restrictive lately. With not allowing basic ML work [refused to help with a tokenizer](https://news.ycombinator.com/item?id=50999227), [putting Trojan](https://x.com/addyosmani/status/2137276318526148657), [silently changing data](https://x.com/WUFang40615703/status/2136311263143874671) etc. I understand that Anthropic has a responsibility to ensure AI is used safely and block distillation, but it has been too restrictive. I do appreciate their [CVP program](https://support.claude.com/en/articles/14604842-cyber-verification-program) for cybersecurity.

## What I am doing next
So far I am happy with Opus 5.6. I have a Pro subscription, but I am beginning to explore other frontier models including open weight models. I don't want to depend on one vendor. I plan to use OpenRouter with OpenCode as harness, that way I can mix and match models based on purpose, while keeping costs down.
My 2019 Macbook Pro has 8 GB VRAM and 64GB RAM which is able to run Qwen 3.6 35B A3B Q6_K in LM Studio giving me 13 tokens/sec. It can do basic stuff but not agentic coding. Haven't had the chance to try Qwen4 35B A3B, been too busy building and learning stuff with Opus. 😄

Found this nice intro article about open weight models in one of the HN comments: [Getting started with open models](https://gist.github.com/abalashov/8d0dcc9f036381b235c0e229541b78c0)

I will share how OpenRouter and OpenCode work out in a future post. Until then I am focusing on revamping one of my old hobby projects using Opus 5.6.

Happy New Year! 🥳