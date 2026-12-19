// The latest published stages, and picking a random one to play next.
//
// Shared by the "Play latest" gallery and the play page's "Another stage" /
// after-the-bell jump, so "another one" always means one from the same list
// the gallery shows.
import { collection, query, orderBy, limit, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import { stageElements } from './StagePreview';

export const HOW_MANY = 24;
// Unpublished stages are filtered out here rather than in the query: stages
// saved before the `published` flag existed have no such field, and a
// Firestore where() on it would silently drop them. Fetch extra so a few
// unpublished ones do not leave the gallery short.
const FETCH = HOW_MANY * 3;

// Every stage ever saved carries `createdAt`, so ordering on it will not
// silently drop older documents the way orderBy does when the field is missing.
export async function loadLatestStages() {
  const snapshot = await getDocs(
    query(collection(db, 'stages'), orderBy('createdAt', 'desc'), limit(FETCH))
  );
  return snapshot.docs
    .map((entry) => ({ id: entry.id, ...entry.data() }))
    .filter((stage) => stage.published !== false)
    .slice(0, HOW_MANY);
}

export const isPlayable = (stage) => stageElements(stage.mapData).length > 0;

// A random playable stage other than `excludeId`, or null if there is none.
export function pickRandomStage(stages, excludeId = null, rand = Math.random) {
  const candidates = stages.filter((stage) => stage.id !== excludeId && isPlayable(stage));
  if (candidates.length === 0) return null;
  return candidates[Math.floor(rand() * candidates.length)];
}

// Loaded once per page visit and shared: the play page asks on every jump.
let cached = null;
export function latestStagesOnce() {
  if (!cached) {
    cached = loadLatestStages().catch((error) => {
      cached = null; // let the next call try again
      throw error;
    });
  }
  return cached;
}
