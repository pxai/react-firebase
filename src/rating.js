// Pure rating helpers (no Firebase), shared by the summary and the rules'
// arithmetic in ratingsApi.js.

export const MIN_STARS = 1;
export const MAX_STARS = 5;

export const isValidStars = (stars) =>
  Number.isInteger(stars) && stars >= MIN_STARS && stars <= MAX_STARS;

// A stage document carries running totals, not an average, so a vote can be
// added or changed with plain arithmetic the Firestore rules can verify.
// Stages saved before ratings existed have neither field.
export function ratingSummary(stage) {
  const count = Number(stage?.ratingCount) || 0;
  const sum = Number(stage?.ratingSum) || 0;
  if (count <= 0) return { count: 0, average: 0 };
  return { count, average: Math.min(MAX_STARS, Math.max(MIN_STARS, sum / count)) };
}

// New totals after this visitor's vote. `previous` is their earlier vote, or 0
// if they have not voted on this stage before.
export function applyVote({ ratingSum = 0, ratingCount = 0 } = {}, previous, stars) {
  return {
    ratingSum: ratingSum + stars - previous,
    ratingCount: ratingCount + (previous ? 0 : 1),
  };
}

export const formatAverage = (average) => average.toFixed(1);
