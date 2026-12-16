import { handleProblem, initialsOf, isValidHandle, normalizeHandle, RESERVED } from '../handles';
import { readFileSync } from 'fs';
import { join } from 'path';

describe('normalizeHandle', () => {
  test('lowercases, trims and drops a leading @', () => {
    expect(normalizeHandle('  @Pello ')).toBe('pello');
  });
});

describe('handleProblem', () => {
  test.each([
    ['pello', null],
    ['p3llo_x-y', null],
    ['ab', 'At least 3 characters.'],
    ['a'.repeat(21), 'At most 20 characters.'],
    ['-pello', 'Start with a letter or a number.'],
    ['pel lo', 'Only letters, numbers, - and _.'],
    ['peño', 'Only letters, numbers, - and _.'],
    ['stages', 'That one is reserved.'],
    ['', 'Choose a handle.'],
  ])('%p -> %p', (handle, problem) => {
    expect(handleProblem(handle)).toBe(problem);
  });

  test('every real route is reserved', () => {
    for (const route of ['build', 'save', 'play', 'stages', 'about', 'profile', 'train']) {
      expect(isValidHandle(route)).toBe(false);
    }
  });

  // The rules repeat the list (they cannot import JS); drift would let the
  // client allow a handle the server refuses, or vice versa.
  test('matches the reserved list in firestore.rules', () => {
    const rules = readFileSync(join(__dirname, '../../firestore.rules'), 'utf8');
    const block = rules.match(/function reservedHandles\(\) \{\s*return \[([^\]]*)\]/)[1];
    const inRules = [...block.matchAll(/'([^']+)'/g)].map((m) => m[1]).sort();
    expect(inRules).toEqual([...RESERVED].sort());
  });
});

describe('initialsOf', () => {
  test('first and last word', () => {
    expect(initialsOf('Pello Xabier Altadill')).toBe('PA');
    expect(initialsOf('josu')).toBe('J');
  });

  test('an email falls back to its parts, never shown whole', () => {
    expect(initialsOf('ane.etxe@example.com')).toBe('AE');
  });

  test('nothing gives a placeholder', () => {
    expect(initialsOf('')).toBe('?');
    expect(initialsOf(null)).toBe('?');
  });
});
