// Rating a stage: one vote per visitor, 1 to 5 stars, changeable.
//
// Visitors do not need a Google account. The first vote signs them in
// anonymously (invisible, no UI), which gives the browser a stable uid so the
// vote can be stored as stages/{stageId}/ratings/{uid} and changed later
// instead of counted twice. App Check (reCAPTCHA Enterprise) is what stops a
// script from minting anonymous users to stuff the ballot.
//
// The vote and the stage's running totals are written in one transaction; the
// Firestore rules check each side against the other (getAfter), so a client
// cannot move the average without a matching vote. See AGENTS.md.
import { doc, getDoc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { signInAnonymously } from 'firebase/auth';
import { auth, db, verifyHuman } from './firebase';
import { applyVote, isValidStars } from './rating';

const ratingRef = (stageId, uid) => doc(db, 'stages', stageId, 'ratings', uid);

// The current visitor's earlier vote, or 0. Never creates an anonymous user:
// just opening a stage should not sign anybody in.
export async function myRating(stageId) {
  const uid = auth.currentUser?.uid;
  if (!uid) return 0;
  const snapshot = await getDoc(ratingRef(stageId, uid));
  return snapshot.exists() ? snapshot.data().stars : 0;
}

// Resolves with the stage's new { ratingSum, ratingCount }.
export async function rateStage(stageId, stars) {
  if (!isValidStars(stars)) throw new Error(`Invalid rating: ${stars}`);

  await verifyHuman();
  const user = auth.currentUser || (await signInAnonymously(auth)).user;

  const stageRef = doc(db, 'stages', stageId);
  const voteRef = ratingRef(stageId, user.uid);

  return runTransaction(db, async (tx) => {
    const stageSnap = await tx.get(stageRef);
    if (!stageSnap.exists()) throw new Error('That stage no longer exists.');
    const stage = stageSnap.data();
    if (stage.userId === user.uid) throw new Error('You cannot rate your own stage.');

    const voteSnap = await tx.get(voteRef);
    const previous = voteSnap.exists() ? voteSnap.data().stars : 0;
    const current = { ratingSum: stage.ratingSum || 0, ratingCount: stage.ratingCount || 0 };
    if (previous === stars) return current;

    const totals = applyVote(current, previous, stars);
    tx.set(voteRef, { stars, updatedAt: serverTimestamp() });
    tx.update(stageRef, totals);
    return totals;
  });
}
