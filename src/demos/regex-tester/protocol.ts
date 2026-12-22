export interface MatchRequest {
  pattern: string;
  flags: string;
  text: string;
}

export type MatchResponse =
  | { ok: true; ranges: [start: number, end: number][]; truncated: boolean }
  | { ok: false; error: string };
