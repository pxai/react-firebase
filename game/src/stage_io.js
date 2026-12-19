// Reading and writing stages.
//
// A stage is stored in MAP coordinates (0,0 = the map's top-left corner) while
// everything in the running game works in CANVAS coordinates, which include the
// UI gutter offset. This module is the only place that conversion happens, in
// both directions, so a stage saved today still loads if the gutters change.
//
// It is also the handoff between the site and the game: both run on the same
// origin (the game is an iframe), so localStorage is shared. The React side
// imports the key names from here rather than repeating the strings.
import { fromMapX, fromMapY, toMapX, toMapY } from './layout.js';

// The stage the editor is working on, handed to the save page. Historic name,
// kept so drafts already in a browser keep working.
export const DRAFT_KEY = 'currentMap';

// The id of the stored stage the draft belongs to, or absent for a brand-new
// one. The draft is a single shared slot, so without this an old tab or the
// browser's back button could pair one stage's id with another's layout, and
// "Update stage" would overwrite the wrong thing.
export const DRAFT_STAGE_KEY = 'txokas:draftStage';

// A stored stage the site has asked the game to play.
export const PLAY_KEY = 'txokas:playMap';

// How many attempts the player has already made at that stage, so the number the
// game shows after a miss is the same one the page shows under it.
export const PLAY_ATTEMPTS_KEY = 'txokas:playAttempts';

export const readAttempts = () => {
  try {
    const n = Number.parseInt(localStorage.getItem(PLAY_ATTEMPTS_KEY), 10);
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
};

// Canvas coordinates -> the stored form.
export const serializeStage = (bricks = []) =>
  bricks
    .filter((brick) => brick && typeof brick.name === 'string')
    .map((brick) => ({ x: toMapX(brick.x), y: toMapY(brick.y), name: brick.name }));

// The stored form -> canvas coordinates.
//
// Tolerant on purpose: this parses data that has been through localStorage and
// Firestore and may have been hand-edited, so anything unusable is dropped
// rather than allowed to reach the scene as a NaN position.
// Accepts a number or a numeric string. Deliberately not Number(): Number(null),
// Number('') and Number(false) are all 0, which would place a bad element at the
// map's edge rather than drop it.
const coordinate = (value) => {
  if (typeof value === 'number') return Number.isFinite(value) ? value : null;

  if (typeof value === 'string' && value.trim() !== '') {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }

  return null;
};

export const parseStage = (raw) => {
  let data = raw;

  if (typeof raw === 'string') {
    try {
      data = JSON.parse(raw);
    } catch {
      return [];
    }
  }

  if (!Array.isArray(data)) return [];

  return data.reduce((stage, item) => {
    if (!item || typeof item.name !== 'string' || !item.name) return stage;

    const x = coordinate(item.x);
    const y = coordinate(item.y);
    if (x === null || y === null) return stage;

    stage.push({ x: fromMapX(x), y: fromMapY(y), name: item.name });
    return stage;
  }, []);
};

// Gravity is a property of the whole stage, but a stage is stored as a plain
// list of elements. It travels as one extra entry with this name, only when
// gravity is OFF, so every stage saved before the setting existed keeps it on.
// It is not something to draw or count: use placedElements() for that.
export const GRAVITY_OFF = 'gravity:off';

export const hasGravity = (bricks = []) =>
  !bricks.some((brick) => brick?.name === GRAVITY_OFF);

export const placedElements = (bricks = []) =>
  bricks.filter((brick) => brick?.name !== GRAVITY_OFF);

export const withGravity = (bricks, gravityOn) =>
  (gravityOn
    ? placedElements(bricks)
    : [...placedElements(bricks), { x: fromMapX(0), y: fromMapY(0), name: GRAVITY_OFF }]);

// localStorage access is wrapped: it throws in private mode and with site data
// blocked, and an unplayable stage is better than a scene that fails to boot.
export const readStage = (key) => {
  try {
    return parseStage(window.localStorage.getItem(key));
  } catch (error) {
    console.warn(`Could not read stage "${key}":`, error);
    return [];
  }
};

export const writeStage = (key, bricks) => {
  try {
    window.localStorage.setItem(key, JSON.stringify(serializeStage(bricks)));
    return true;
  } catch (error) {
    console.warn(`Could not save stage "${key}":`, error);
    return false;
  }
};

// Record which stored stage (if any) the draft is an edit of.
export const tagDraft = (stageId) => {
  try {
    if (stageId) window.localStorage.setItem(DRAFT_STAGE_KEY, stageId);
    else window.localStorage.removeItem(DRAFT_STAGE_KEY);
  } catch (error) {
    console.warn('Could not record which stage is being edited:', error);
  }
};

// The stored stage the draft is an edit of, or null for a new stage.
export const draftStageId = () => {
  try {
    return window.localStorage.getItem(DRAFT_STAGE_KEY) || null;
  } catch {
    return null;
  }
};

// The raw draft, but only if it is an edit of this stored stage.
export const draftFor = (stageId) => {
  try {
    return stageId && window.localStorage.getItem(DRAFT_STAGE_KEY) === stageId
      ? window.localStorage.getItem(DRAFT_KEY)
      : null;
  } catch {
    return null;
  }
};

// The stored stage the editor was opened on (?builder&draft&stage=<id>).
export const editedStageId = (search = globalThis.location?.search ?? '') =>
  new URLSearchParams(search).get('stage') || null;

// Site pages. An edit of a stored stage keeps its id all the way round, which
// is what makes saving update it instead of creating another one.
export const editorPath = (stageId) =>
  `/build?continue=1${stageId ? `&stage=${encodeURIComponent(stageId)}` : ''}`;

export const savePath = (stageId) =>
  (stageId ? `/save/${encodeURIComponent(stageId)}?draft=1` : '/save');
