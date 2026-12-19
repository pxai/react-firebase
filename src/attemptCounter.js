// Counts a player's attempts at a stage in this browser, until the bell rings.
//
// Kept in localStorage per stage, so a reload or coming back later carries on
// counting rather than starting over: "attempts until hit" should mean all of
// them. The successful attempt counts too (first-try = 1). Reset once the bell
// rings, so the next run starts again from zero.
const PREFIX = 'txokas.attempts.';

const key = (stageId) => `${PREFIX}${stageId}`;

export function attemptsSoFar(stageId) {
  try {
    const n = Number.parseInt(window.localStorage.getItem(key(stageId)), 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

// Adds one attempt and returns the new total.
export function countAttempt(stageId) {
  const next = attemptsSoFar(stageId) + 1;
  try {
    window.localStorage.setItem(key(stageId), String(next));
  } catch {
    // Not persisted (private mode / blocked storage); the count still works
    // for this page through the caller's state.
  }
  return next;
}

export function resetAttempts(stageId) {
  try {
    window.localStorage.removeItem(key(stageId));
  } catch {
    // nothing to do
  }
}
