import { slugify, uniqueSlug, slugForSave, findStageBySlug, stagePath, slugOf } from '../stageUrls';

describe('slugify', () => {
  test('makes a readable, URL-safe slug', () => {
    expect(slugify('Castle of Doom!')).toBe('castle-of-doom');
    expect(slugify('  Árbol  Ñandú ')).toBe('arbol-nandu');
    expect(slugify('Bad Finale (copy)')).toBe('bad-finale-copy');
  });

  test('never returns an empty slug', () => {
    expect(slugify('!!!')).toBe('stage');
    expect(slugify(undefined)).toBe('stage');
  });

  test('stays short, without a trailing dash', () => {
    const slug = slugify(`${'a'.repeat(59)} b`);
    expect(slug.length).toBeLessThanOrEqual(60);
    expect(slug.endsWith('-')).toBe(false);
  });
});

test('uniqueSlug numbers clashes', () => {
  expect(uniqueSlug('tower', [])).toBe('tower');
  expect(uniqueSlug('tower', ['tower', 'tower-2'])).toBe('tower-3');
});

test('slugForSave keeps a stored slug and ignores the stage itself', () => {
  expect(slugForSave({ id: 'a', slug: 'old', name: 'New' }, 'New')).toBe('old');
  expect(slugForSave({ id: 'a', name: 'Tower' }, 'Renamed', [{ id: 'a', name: 'Tower' }])).toBe('tower');
  expect(slugForSave(null, 'Tower', [{ id: 'b', name: 'Tower' }])).toBe('tower-2');
});

describe('findStageBySlug', () => {
  const stages = [
    { id: 'new', name: 'Tower', createdAt: { seconds: 20 } },
    { id: 'old', name: 'Tower', createdAt: { seconds: 10 } },
    { id: 'kept', name: 'Renamed', slug: 'castle' },
  ];

  test('finds a stored slug even after a rename', () => {
    expect(findStageBySlug(stages, 'castle').id).toBe('kept');
  });

  test('works out older stages from their name, oldest first', () => {
    expect(findStageBySlug(stages, 'tower').id).toBe('old');
  });

  test('accepts a stage id, and returns null for nothing', () => {
    expect(findStageBySlug(stages, 'new').id).toBe('new');
    expect(findStageBySlug(stages, 'nope')).toBeNull();
  });
});

test('stagePath uses the readable address only when there is a handle', () => {
  expect(stagePath({ id: 'x', name: 'Bat Patrol', authorHandle: 'pello' })).toBe('/pello/stage/bat-patrol');
  expect(stagePath({ id: 'x', name: 'Bat Patrol' })).toBe('/play/x');
  expect(slugOf({ name: 'A', slug: 'b' })).toBe('b');
});
