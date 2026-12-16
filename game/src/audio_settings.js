// Sound settings shared by the site and the game.
//
// Two levels: `muted` is the master switch (the speaker button in the site's
// navbar), `volume` is the level (the slider inside the game). Muting does not
// touch the volume, so unmuting brings back the level the player chose.
//
// Both live in localStorage. The game runs in a same-origin iframe, so the
// storage is shared, and a change made on one side reaches the other as a
// `storage` event (which the browser fires in every OTHER document of the
// origin, iframes included). Inside the document that made the change, the
// CHANGE_EVENT below is dispatched instead.
//
// Plain module, no Phaser and no React: the site imports it from here.

export const MUTED_KEY = 'txokas.muted';
export const VOLUME_KEY = 'txokas.volume';
export const CHANGE_EVENT = 'txokas:audio';
export const DEFAULT_VOLUME = 0.7;

export const clampVolume = (value) => {
  const n = Number(value);
  if (!Number.isFinite(n)) return DEFAULT_VOLUME;
  return Math.min(1, Math.max(0, n));
};

const storage = () => {
  try {
    return window.localStorage;
  } catch {
    return null; // blocked site data / some private modes
  }
};

const get = (key) => {
  try {
    return storage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

const set = (key, value) => {
  try {
    storage()?.setItem(key, value);
  } catch {
    // Not persisted; the change still applies to this page through the event.
  }
};

export const readAudioSettings = () => {
  const volume = get(VOLUME_KEY);
  return {
    muted: get(MUTED_KEY) === '1',
    volume: volume === null ? DEFAULT_VOLUME : clampVolume(volume),
  };
};

const announce = () => {
  window.dispatchEvent(new CustomEvent(CHANGE_EVENT, { detail: readAudioSettings() }));
};

export const setMuted = (muted) => {
  set(MUTED_KEY, muted ? '1' : '0');
  announce();
};

export const setVolume = (volume) => {
  set(VOLUME_KEY, String(clampVolume(volume)));
  announce();
};

// Calls `listener(settings)` whenever either side changes them. Returns the
// unsubscribe function.
export const onAudioSettingsChange = (listener) => {
  const fromHere = () => listener(readAudioSettings());
  const fromOtherDocument = (event) => {
    if (event.key === null || event.key === MUTED_KEY || event.key === VOLUME_KEY) {
      listener(readAudioSettings());
    }
  };
  window.addEventListener(CHANGE_EVENT, fromHere);
  window.addEventListener('storage', fromOtherDocument);
  return () => {
    window.removeEventListener(CHANGE_EVENT, fromHere);
    window.removeEventListener('storage', fromOtherDocument);
  };
};
