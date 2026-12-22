import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { SITE } from '../src/config';

// These read files only, so one browser project is enough.
test.skip(({ colorScheme }) => colorScheme === 'dark');

const files = readdirSync('dist', { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile())
  .map((entry) => join(entry.parentPath, entry.name));

test('drafts are not published', () => {
  for (const file of files) {
    expect(file).not.toMatch(/draft-example|draft-only-tag/);
    expect(readFileSync(file, 'utf8'), file).not.toMatch(
      /unpublished-draft-marker|draft-example|draft-only-tag/,
    );
  }
});

test('pages contain no inline scripts or style elements', () => {
  for (const file of files.filter((f) => f.endsWith('.html'))) {
    const html = readFileSync(file, 'utf8');
    expect(html, file).not.toMatch(/<style[\s>]/);
    expect(html, file).not.toMatch(/<script(?![^>]*\ssrc=)/);
  }
});

test('giscus.json allows only the site origin', () => {
  const { origins } = JSON.parse(readFileSync('giscus.json', 'utf8'));
  expect(origins).toEqual([SITE.url]);
});
