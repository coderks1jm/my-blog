export const demos = [
  {
    slug: 'regex-tester',
    title: 'Regex tester',
    description: 'Try JavaScript regular expressions. Slow patterns are stopped after one second.',
  },
];

export function getDemo(slug: string) {
  const demo = demos.find((d) => d.slug === slug);
  if (!demo) throw new Error(`Demo "${slug}" is not listed in src/demos/index.ts`);
  return demo;
}
