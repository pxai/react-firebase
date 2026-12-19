// "Rang the bell after N attempts" comments on a stage.
//
// stages/{stageId}/comments/{auto} = {
//   userId, authorInitials, authorHandle?, attempts, createdAt
// }
//
// Written automatically when a signed-in player rings a stage's bell; there is
// no free text, so nothing to moderate. Public, like the stage itself, and
// showing the same identity as stage authors: handle or initials, never the
// Google name. firestore.rules checks the identity and the shape.
import {
  addDoc, collection, getDocs, limit, orderBy, query, serverTimestamp,
} from 'firebase/firestore';
import { auth, db, verifyHuman } from './firebase';
import { realUser } from './authUser';
import { getProfile } from './profileApi';
import { initialsOf } from './handles';

export const MAX_ATTEMPTS = 100000;
export const COMMENTS_SHOWN = 20;

const commentsOf = (stageId) => collection(db, 'stages', stageId, 'comments');

export const isValidAttempts = (attempts) =>
  Number.isInteger(attempts) && attempts >= 1 && attempts <= MAX_ATTEMPTS;

// Resolves with the new comment (createdAt as a Date for immediate display),
// or null when nobody is signed in with Google.
export async function postBellComment(stageId, attempts) {
  const user = realUser(auth.currentUser);
  if (!user) return null;
  if (!isValidAttempts(attempts)) throw new Error(`Invalid attempts: ${attempts}`);

  await verifyHuman();
  const profile = await getProfile(user.uid);

  const comment = {
    userId: user.uid,
    authorInitials: initialsOf(user.displayName || user.email),
    attempts,
    createdAt: serverTimestamp(),
  };
  if (profile?.handle) comment.authorHandle = profile.handle;

  const ref = await addDoc(commentsOf(stageId), comment);
  return { id: ref.id, ...comment, createdAt: new Date() };
}

export async function listComments(stageId) {
  const snapshot = await getDocs(
    query(commentsOf(stageId), orderBy('createdAt', 'desc'), limit(COMMENTS_SHOWN))
  );
  return snapshot.docs.map((entry) => {
    const data = entry.data();
    return { id: entry.id, ...data, createdAt: data.createdAt?.toDate?.() ?? null };
  });
}

export const attemptsText = (attempts) =>
  attempts === 1 ? 'on the first try' : `after ${attempts} attempts`;
