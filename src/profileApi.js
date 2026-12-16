// Profiles and handles.
//
//   users/{uid}         { handle, updatedAt }   public; no name, no email
//   handles/{handle}    { uid }                 public; the doc id IS the
//                                               uniqueness guarantee
//
// Claiming or changing a handle is one transaction over both collections, and
// firestore.rules checks each side against the other (getAfter), so a handle
// can never point at two people or be left half-claimed.
//
// Stage documents carry the author's public identity denormalised
// (authorHandle, authorInitials) so lists need no extra reads. They used to
// carry the full Google name and email (userName, userEmail) on publicly
// readable documents; every author write now removes those, and the rules
// refuse to let them back.
import {
  collection, deleteField, doc, getDoc, getDocs, query, runTransaction,
  serverTimestamp, where, writeBatch,
} from 'firebase/firestore';
import { db } from './firebase';
import { initialsOf, isValidHandle, normalizeHandle } from './handles';

export async function getProfile(uid) {
  if (!uid) return null;
  const snapshot = await getDoc(doc(db, 'users', uid));
  return snapshot.exists() ? { uid, ...snapshot.data() } : null;
}

// The uid behind a handle, or null.
export async function uidForHandle(handle) {
  const clean = normalizeHandle(handle);
  if (!isValidHandle(clean)) return null;
  const snapshot = await getDoc(doc(db, 'handles', clean));
  return snapshot.exists() ? snapshot.data().uid : null;
}

export class HandleTakenError extends Error {}

// Claims `handle` for `user`, releasing their previous one. Resolves with the
// handle; rejects with HandleTakenError if someone else has it.
export async function claimHandle(user, handle) {
  const next = normalizeHandle(handle);
  if (!isValidHandle(next)) throw new Error(`Invalid handle: ${handle}`);

  const userRef = doc(db, 'users', user.uid);
  const nextRef = doc(db, 'handles', next);

  await runTransaction(db, async (tx) => {
    const profile = await tx.get(userRef);
    const owner = await tx.get(nextRef);
    const previous = profile.exists() ? profile.data().handle : null;

    if (owner.exists() && owner.data().uid !== user.uid) throw new HandleTakenError(next);
    if (previous === next) return;

    if (!owner.exists()) tx.set(nextRef, { uid: user.uid });
    if (previous) tx.delete(doc(db, 'handles', previous));
    tx.set(userRef, { handle: next, updatedAt: serverTimestamp() });
  });

  await refreshMyStages(user, next);
  return next;
}

// The identity fields every author write puts on a stage. For updates the
// Google name/email are deleted, which is also how legacy stages get cleaned.
export function authorFields(user, handle, { forUpdate = false } = {}) {
  const fields = { authorInitials: initialsOf(user.displayName || user.email) };
  if (handle) fields.authorHandle = handle;
  else if (forUpdate) fields.authorHandle = deleteField();
  if (forUpdate) {
    fields.userEmail = deleteField();
    fields.userName = deleteField();
  }
  return fields;
}

const needsRefresh = (stage, user, handle) =>
  'userEmail' in stage
  || 'userName' in stage
  || (stage.authorHandle ?? null) !== (handle ?? null)
  || stage.authorInitials !== initialsOf(user.displayName || user.email);

// Brings the author's stages in line with their current identity: new handle,
// initials, and no Google name/email. Pass `stages` when they are already
// loaded (MyStageList) to skip the query. Small batches, because the rules
// read the profile for each stage write.
export async function refreshMyStages(user, handle, stages) {
  const mine = stages ?? (await getDocs(
    query(collection(db, 'stages'), where('userId', '==', user.uid))
  )).docs.map((entry) => ({ id: entry.id, ...entry.data() }));

  const stale = mine.filter((stage) => needsRefresh(stage, user, handle));
  for (let i = 0; i < stale.length; i += 10) {
    const batch = writeBatch(db);
    stale.slice(i, i + 10).forEach((stage) => {
      batch.update(doc(db, 'stages', stage.id), authorFields(user, handle, { forUpdate: true }));
    });
    await batch.commit();
  }
  return stale.length;
}
