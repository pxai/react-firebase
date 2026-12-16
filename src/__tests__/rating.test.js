import { ratingSummary, applyVote, isValidStars, formatAverage } from '../rating';

describe('ratingSummary', () => {
  test('legacy stages without totals have no ratings', () => {
    expect(ratingSummary({})).toEqual({ count: 0, average: 0 });
    expect(ratingSummary(undefined)).toEqual({ count: 0, average: 0 });
  });

  test('averages the running totals', () => {
    expect(ratingSummary({ ratingSum: 21, ratingCount: 5 })).toEqual({ count: 5, average: 4.2 });
  });
});

describe('applyVote', () => {
  test('a first vote adds to sum and count', () => {
    expect(applyVote({}, 0, 4)).toEqual({ ratingSum: 4, ratingCount: 1 });
  });

  test('a changed vote moves the sum only', () => {
    expect(applyVote({ ratingSum: 9, ratingCount: 2 }, 5, 1)).toEqual({ ratingSum: 5, ratingCount: 2 });
  });
});

test('isValidStars accepts whole numbers 1-5 only', () => {
  expect([1, 2, 3, 4, 5].every(isValidStars)).toBe(true);
  expect([0, 6, 2.5, '3', null].some(isValidStars)).toBe(false);
});

test('formatAverage keeps one decimal', () => {
  expect(formatAverage(4)).toBe('4.0');
});
