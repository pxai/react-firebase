import { attemptsSoFar, countAttempt, resetAttempts } from '../attemptCounter';
import { attemptsText, isValidAttempts } from '../commentsApi';

jest.mock('../firebase', () => ({ auth: {}, db: {}, verifyHuman: jest.fn() }));

beforeEach(() => window.localStorage.clear());

test('counts per stage and survives a reload', () => {
  expect(attemptsSoFar('a')).toBe(0);
  expect(countAttempt('a')).toBe(1);
  expect(countAttempt('a')).toBe(2);
  expect(countAttempt('b')).toBe(1);
  expect(attemptsSoFar('a')).toBe(2);
});

test('reset starts again from zero, and junk reads as zero', () => {
  countAttempt('a');
  resetAttempts('a');
  expect(attemptsSoFar('a')).toBe(0);
  window.localStorage.setItem('txokas.attempts.a', 'lots');
  expect(attemptsSoFar('a')).toBe(0);
});

test('comment wording and validation', () => {
  expect(attemptsText(1)).toBe('on the first try');
  expect(attemptsText(7)).toBe('after 7 attempts');
  expect(isValidAttempts(1)).toBe(true);
  expect(isValidAttempts(0)).toBe(false);
  expect(isValidAttempts(2.5)).toBe(false);
});
