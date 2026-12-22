import type { MatchRequest, MatchResponse } from './protocol';

const MAX_MATCHES = 1000;

function findMatches({ pattern, flags, text }: MatchRequest): MatchResponse {
  try {
    const ranges: [number, number][] = [];
    const regex = new RegExp(pattern, flags);

    // matchAll requires the g flag; without it only the first match counts.
    const matches = regex.global ? text.matchAll(regex) : [regex.exec(text)];
    for (const match of matches) {
      if (!match) break;
      if (ranges.length === MAX_MATCHES) return { ok: true, ranges, truncated: true };
      ranges.push([match.index, match.index + match[0].length]);
    }
    return { ok: true, ranges, truncated: false };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) };
  }
}

self.addEventListener('message', (event: MessageEvent<MatchRequest>) => {
  self.postMessage(findMatches(event.data));
});
