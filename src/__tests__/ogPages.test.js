import { addressesOf, pageFor, stageMeta } from '../ogPages';

const template = `<head>
    <title>Txokas</title>
    <meta name="description" content="default" />
    <!-- og:start: x -->
    <meta property="og:title" content="Txokas" />
    <!-- og:end -->
  </head>`;

const image = { url: 'https://txokas.com/og/a.png', width: 240, height: 240, large: false };

describe('pageFor', () => {
  test('puts the stage\'s own title and tags in, and escapes them', () => {
    const page = pageFor(template, stageMeta(
      { name: 'Tom & "Jerry" <3', authorHandle: 'pello' },
      { url: 'https://txokas.com/pello/stage/tom', image }
    ));

    expect(page).toContain('<title>Tom &amp; &quot;Jerry&quot; &lt;3 · Txokas</title>');
    expect(page).toContain('<meta property="og:image" content="https://txokas.com/og/a.png" />');
    expect(page).toContain('<meta name="twitter:card" content="summary" />');
    expect(page).toContain('A Txokas stage by pello. Can you ring the bell?');
    expect(page).not.toContain('content="default"');
    expect(page.match(/og:title/g)).toHaveLength(1);
  });

  test('refuses a template without the markers rather than ship default tags', () => {
    expect(() => pageFor('<title>x</title>', stageMeta({ name: 'x' }, { url: 'u', image }))).toThrow();
  });
});

describe('addressesOf', () => {
  const byAuthor = (...stages) => new Map([['u', stages]]);

  test('the readable address and the plain one', () => {
    const stage = { id: 'abc', userId: 'u', name: 'Bat Patrol', authorHandle: 'pello' };
    expect(addressesOf(stage, byAuthor(stage))).toEqual(['pello/stage/bat-patrol', 'play/abc']);
  });

  test('only the plain one without a handle, or where an older stage has the name', () => {
    const older = { id: 'old', userId: 'u', name: 'Tower', authorHandle: 'pello', createdAt: { seconds: 1 } };
    const newer = { id: 'new', userId: 'u', name: 'Tower', authorHandle: 'pello', createdAt: { seconds: 2 } };
    expect(addressesOf(newer, byAuthor(older, newer))).toEqual(['play/new']);
    expect(addressesOf({ id: 'x', userId: 'u', name: 'A' }, byAuthor())).toEqual(['play/x']);
  });

  test('never a path that could leave the build folder', () => {
    const stage = { id: '../x', userId: 'u', slug: '../../index', authorHandle: '../..' };
    expect(addressesOf(stage, byAuthor(stage))).toEqual([]);
  });
});
