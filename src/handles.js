// Public handles: the only name a player shows. Pure, no Firebase.
//
// A handle is also a URL (txokas.com/<handle>), served by the catch-all
// "/:handle" route, so it must never shadow a real route. Keep RESERVED in
// step with App.jsx routes AND with reservedHandles() in firestore.rules.

export const HANDLE_PATTERN = /^[a-z0-9][a-z0-9_-]{2,19}$/;

export const RESERVED = [
  'about', 'admin', 'api', 'assets', 'build', 'cookies', 'game', 'help', 'legal',
  'login', 'logout', 'play', 'privacy', 'profile', 'save', 'settings', 'stages',
  'terms', 'train', 'txokas', 'u', 'user', 'users', 'www',
];

// Handles are case-insensitive: stored and compared lowercase. A leading "@"
// is accepted and dropped, since people will type it.
export const normalizeHandle = (value) =>
  String(value ?? '').trim().replace(/^@/, '').toLowerCase();

// null when valid, otherwise a message for the form.
export function handleProblem(handle) {
  if (!handle) return 'Choose a handle.';
  if (handle.length < 3) return 'At least 3 characters.';
  if (handle.length > 20) return 'At most 20 characters.';
  if (!/^[a-z0-9]/.test(handle)) return 'Start with a letter or a number.';
  if (!HANDLE_PATTERN.test(handle)) return 'Only letters, numbers, - and _.';
  if (RESERVED.includes(handle)) return 'That one is reserved.';
  return null;
}

export const isValidHandle = (handle) => handleProblem(handle) === null;

// "Pello Xabier Altadill" -> "PA": first and last word. Shown instead of the
// Google name anywhere a person appears without a handle.
export function initialsOf(name) {
  // For an email, only the part before "@": the domain says nothing.
  const words = String(name ?? '')
    .replace(/@.*$/, '')
    .split(/[\s._-]+/)
    .filter((word) => /\p{L}|\p{N}/u.test(word));
  if (words.length === 0) return '?';
  const first = words[0][0];
  const last = words.length > 1 ? words[words.length - 1][0] : '';
  return (first + last).toUpperCase();
}
