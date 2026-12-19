// Firestore rules tests, run against the emulator: `npm run test:rules`.
// Plain node:test (not Jest) and an .mjs name so `npm test` never picks them up
// — they need a running emulator.
import { readFileSync } from 'node:fs';
import { after, before, beforeEach, describe, test } from 'node:test';
import {
  initializeTestEnvironment, assertFails, assertSucceeds,
} from '@firebase/rules-unit-testing';
import {
  doc, getDoc, setDoc, updateDoc, deleteDoc, addDoc, collection, runTransaction, serverTimestamp,
  deleteField, writeBatch,
} from 'firebase/firestore';

const STAGE = 'stage-1';
const AUTHOR = 'author-uid';

let env;

const google = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'google.com' } }).firestore();
const anonymous = (uid) => env.authenticatedContext(uid, { firebase: { sign_in_provider: 'anonymous' } }).firestore();
const nobody = () => env.unauthenticatedContext().firestore();

// What src/ratingsApi.js does, against any client.
async function vote(db, uid, stars, { lieAbout } = {}) {
  const stageRef = doc(db, 'stages', STAGE);
  const voteRef = doc(db, 'stages', STAGE, 'ratings', uid);
  return runTransaction(db, async (tx) => {
    const stage = (await tx.get(stageRef)).data();
    const prevSnap = await tx.get(voteRef);
    const previous = prevSnap.exists() ? prevSnap.data().stars : 0;
    const sum = (stage.ratingSum || 0) + stars - previous + (lieAbout === 'sum' ? 10 : 0);
    const count = (stage.ratingCount || 0) + (previous ? 0 : 1) + (lieAbout === 'count' ? 5 : 0);
    tx.set(voteRef, { stars, updatedAt: serverTimestamp() });
    tx.update(stageRef, { ratingSum: sum, ratingCount: count });
  });
}

const totals = async () => {
  let data;
  await env.withSecurityRulesDisabled(async (ctx) => {
    data = (await getDoc(doc(ctx.firestore(), 'stages', STAGE))).data();
  });
  return { sum: data.ratingSum, count: data.ratingCount };
};

before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-txokas',
    firestore: { rules: readFileSync(new URL('../firestore.rules', import.meta.url), 'utf8') },
  });
});

after(async () => { await env?.cleanup(); });

beforeEach(async () => {
  await env.clearFirestore();
  // A legacy stage: no rating fields at all.
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'stages', STAGE), {
      name: 'Castle', userId: AUTHOR, mapData: '[]', published: true,
    });
  });
});

describe('stages', () => {
  test('anyone can read a stage', async () => {
    await assertSucceeds(getDoc(doc(nobody(), 'stages', STAGE)));
  });

  test('a Google user can create their own stage, without rating totals', async () => {
    await assertSucceeds(addDoc(collection(google('u1'), 'stages'), { name: 'x', userId: 'u1' }));
    await assertFails(addDoc(collection(google('u1'), 'stages'), { name: 'x', userId: 'u1', ratingSum: 50, ratingCount: 10 }));
    await assertFails(addDoc(collection(google('u1'), 'stages'), { name: 'x', userId: 'someone-else' }));
  });

  test('a slug must be plain lowercase words joined by dashes', async () => {
    const make = (slug) => addDoc(collection(google('u1'), 'stages'), { name: 'x', userId: 'u1', slug });
    await assertSucceeds(make('castle-of-doom-2'));
    for (const bad of ['../../index', 'Castle', 'a--b', '-a', 'a/b', 'a'.repeat(61), 7]) {
      await assertFails(make(bad));
    }
    await assertSucceeds(updateDoc(doc(google(AUTHOR), 'stages', STAGE), { slug: 'castle' }));
    await assertFails(updateDoc(doc(google(AUTHOR), 'stages', STAGE), { slug: '../x' }));
  });

  test('an anonymous rater cannot create stages', async () => {
    await assertFails(addDoc(collection(anonymous('anon'), 'stages'), { name: 'x', userId: 'anon' }));
  });

  test('the author can edit, but not the rating totals', async () => {
    await assertSucceeds(updateDoc(doc(google(AUTHOR), 'stages', STAGE), { name: 'New name' }));
    await assertFails(updateDoc(doc(google(AUTHOR), 'stages', STAGE), { ratingSum: 5, ratingCount: 1 }));
  });

  test('others cannot edit or delete a stage', async () => {
    await assertFails(updateDoc(doc(google('u2'), 'stages', STAGE), { name: 'Mine now' }));
    await assertFails(deleteDoc(doc(google('u2'), 'stages', STAGE)));
    await assertSucceeds(deleteDoc(doc(google(AUTHOR), 'stages', STAGE)));
  });
});

describe('ratings', () => {
  test('an anonymous visitor can rate a legacy stage', async () => {
    await assertSucceeds(vote(anonymous('anon-1'), 'anon-1', 4));
    assertTotals(await totals(), 4, 1);
  });

  test('a second visitor adds to the totals', async () => {
    await vote(anonymous('anon-1'), 'anon-1', 4);
    await assertSucceeds(vote(google('u2'), 'u2', 2));
    assertTotals(await totals(), 6, 2);
  });

  test('changing a vote adjusts the sum, not the count', async () => {
    await vote(anonymous('anon-1'), 'anon-1', 4);
    await assertSucceeds(vote(anonymous('anon-1'), 'anon-1', 1));
    assertTotals(await totals(), 1, 1);
  });

  test('forged totals are rejected', async () => {
    await assertFails(vote(anonymous('anon-1'), 'anon-1', 5, { lieAbout: 'sum' }));
    await assertFails(vote(anonymous('anon-1'), 'anon-1', 5, { lieAbout: 'count' }));
  });

  test('totals cannot change without a vote', async () => {
    await assertFails(updateDoc(doc(anonymous('anon-1'), 'stages', STAGE), { ratingSum: 5, ratingCount: 1 }));
  });

  test('a vote cannot be written without moving the totals', async () => {
    await assertFails(setDoc(doc(anonymous('anon-1'), 'stages', STAGE, 'ratings', 'anon-1'), {
      stars: 5, updatedAt: serverTimestamp(),
    }));
  });

  test('stars must be a whole number from 1 to 5', async () => {
    for (const stars of [0, 6, 2.5]) {
      await assertFails(vote(anonymous('anon-1'), 'anon-1', stars));
    }
  });

  test('nobody can vote as someone else', async () => {
    await assertFails(vote(anonymous('anon-1'), 'anon-2', 5));
  });

  test('signed-out clients cannot vote', async () => {
    await assertFails(vote(nobody(), 'anon-1', 5));
  });

  test('the author cannot rate their own stage', async () => {
    await assertFails(vote(google(AUTHOR), AUTHOR, 5));
  });

  test('votes are private and cannot be deleted', async () => {
    await vote(anonymous('anon-1'), 'anon-1', 3);
    await assertSucceeds(getDoc(doc(anonymous('anon-1'), 'stages', STAGE, 'ratings', 'anon-1')));
    await assertFails(getDoc(doc(anonymous('anon-2'), 'stages', STAGE, 'ratings', 'anon-1')));
    await assertFails(deleteDoc(doc(anonymous('anon-1'), 'stages', STAGE, 'ratings', 'anon-1')));
  });
});

// What src/profileApi.js claimHandle does.
async function claim(db, uid, handle) {
  const userRef = doc(db, 'users', uid);
  const nextRef = doc(db, 'handles', handle);
  return runTransaction(db, async (tx) => {
    const profile = await tx.get(userRef);
    const owner = await tx.get(nextRef);
    const previous = profile.exists() ? profile.data().handle : null;
    if (owner.exists() && owner.data().uid !== uid) throw new Error('taken');
    if (previous === handle) return;
    if (!owner.exists()) tx.set(nextRef, { uid });
    if (previous) tx.delete(doc(db, 'handles', previous));
    tx.set(userRef, { handle, updatedAt: serverTimestamp() });
  });
}

describe('handles', () => {
  test('a Google user can claim a free handle, and anyone can look it up', async () => {
    await assertSucceeds(claim(google('u1'), 'u1', 'pello'));
    const owner = await getDoc(doc(nobody(), 'handles', 'pello'));
    if (owner.data().uid !== 'u1') throw new Error('wrong owner');
    await assertSucceeds(getDoc(doc(nobody(), 'users', 'u1')));
  });

  test('a taken handle cannot be claimed by someone else', async () => {
    await claim(google('u1'), 'u1', 'pello');
    // Bypassing the client-side check: overwrite the handle doc directly.
    const db = google('u2');
    await assertFails(runTransaction(db, async (tx) => {
      tx.set(doc(db, 'handles', 'pello'), { uid: 'u2' });
      tx.set(doc(db, 'users', 'u2'), { handle: 'pello', updatedAt: serverTimestamp() });
    }));
  });

  test('changing handle frees the old one for others', async () => {
    await claim(google('u1'), 'u1', 'pello');
    await assertSucceeds(claim(google('u1'), 'u1', 'pello2'));
    const old = await getDoc(doc(nobody(), 'handles', 'pello'));
    if (old.exists()) throw new Error('old handle not released');
    await assertSucceeds(claim(google('u2'), 'u2', 'pello'));
  });

  test('cannot keep the old handle doc while moving to a new one', async () => {
    await claim(google('u1'), 'u1', 'pello');
    const db = google('u1');
    await assertFails(runTransaction(db, async (tx) => {
      tx.set(doc(db, 'handles', 'second'), { uid: 'u1' });
      tx.set(doc(db, 'users', 'u1'), { handle: 'second', updatedAt: serverTimestamp() });
    }));
  });

  test('invalid and reserved handles are refused', async () => {
    for (const handle of ['ab', 'Pello', '-dash', 'has space', 'stages', 'a'.repeat(21)]) {
      await assertFails(claim(google('u1'), 'u1', handle));
    }
  });

  test('anonymous raters cannot claim handles', async () => {
    await assertFails(claim(anonymous('anon'), 'anon', 'sneaky'));
  });

  test('a profile holds only the handle', async () => {
    const db = google('u1');
    await assertFails(runTransaction(db, async (tx) => {
      tx.set(doc(db, 'handles', 'pello'), { uid: 'u1' });
      tx.set(doc(db, 'users', 'u1'), { handle: 'pello', updatedAt: serverTimestamp(), email: 'x@y.z' });
    }));
  });
});

describe('author identity on stages', () => {
  test('a new stage cannot carry the Google name or email', async () => {
    await assertFails(addDoc(collection(google('u1'), 'stages'), { name: 'x', userId: 'u1', userEmail: 'a@b.c' }));
    await assertFails(addDoc(collection(google('u1'), 'stages'), { name: 'x', userId: 'u1', userName: 'Ane E' }));
    await assertSucceeds(addDoc(collection(google('u1'), 'stages'), { name: 'x', userId: 'u1', authorInitials: 'AE' }));
  });

  test('authorHandle must be the author\'s own current handle', async () => {
    await claim(google('u1'), 'u1', 'pello');
    await claim(google('u2'), 'u2', 'josu');
    await assertSucceeds(addDoc(collection(google('u1'), 'stages'), { name: 'x', userId: 'u1', authorHandle: 'pello' }));
    await assertFails(addDoc(collection(google('u1'), 'stages'), { name: 'x', userId: 'u1', authorHandle: 'josu' }));
    await assertFails(addDoc(collection(google('u3'), 'stages'), { name: 'x', userId: 'u3', authorHandle: 'nobody' }));
  });

  test('editing a legacy stage must strip the name and email', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'stages', STAGE), { userEmail: 'a@b.c', userName: 'Ane Etxeberria' });
    });
    await assertFails(updateDoc(doc(google(AUTHOR), 'stages', STAGE), { name: 'Renamed' }));
    await assertSucceeds(updateDoc(doc(google(AUTHOR), 'stages', STAGE), {
      name: 'Renamed', userEmail: deleteField(), userName: deleteField(), authorInitials: 'AE',
    }));
  });

  test('a batch of 10 legacy stages can be cleaned at once (rules access limits)', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      for (let i = 0; i < 10; i++) {
        await setDoc(doc(ctx.firestore(), 'stages', `old-${i}`), {
          name: `Old ${i}`, userId: 'u1', userEmail: 'a@b.c', userName: 'Ane Etxeberria',
        });
      }
    });
    await claim(google('u1'), 'u1', 'ane');
    const db = google('u1');
    const batch = writeBatch(db);
    for (let i = 0; i < 10; i++) {
      batch.update(doc(db, 'stages', `old-${i}`), {
        authorHandle: 'ane', authorInitials: 'AE', userEmail: deleteField(), userName: deleteField(),
      });
    }
    await assertSucceeds(batch.commit());
  });

  test('others can still rate a legacy stage that has the old fields', async () => {
    await env.withSecurityRulesDisabled(async (ctx) => {
      await updateDoc(doc(ctx.firestore(), 'stages', STAGE), { userEmail: 'a@b.c', userName: 'Ane Etxeberria' });
    });
    await assertSucceeds(vote(anonymous('anon-1'), 'anon-1', 5));
  });
});

describe('bell comments', () => {
  const comments = (db, stageId = STAGE) => collection(db, 'stages', stageId, 'comments');
  const comment = (uid, extra = {}) => ({
    userId: uid, authorInitials: 'AE', attempts: 7, createdAt: serverTimestamp(), ...extra,
  });

  test('a Google player can post their result, and anyone can read it', async () => {
    const ref = await assertSucceeds(addDoc(comments(google('u1')), comment('u1')));
    await assertSucceeds(getDoc(doc(nobody(), 'stages', STAGE, 'comments', ref.id)));
  });

  test('with their own handle, never someone else\'s', async () => {
    await claim(google('u1'), 'u1', 'pello');
    await claim(google('u2'), 'u2', 'josu');
    await assertSucceeds(addDoc(comments(google('u1')), comment('u1', { authorHandle: 'pello' })));
    await assertFails(addDoc(comments(google('u1')), comment('u1', { authorHandle: 'josu' })));
    await assertFails(addDoc(comments(google('u3')), comment('u3', { authorHandle: 'ghost' })));
  });

  test('not as someone else, not anonymous, not signed out', async () => {
    await assertFails(addDoc(comments(google('u1')), comment('u2')));
    await assertFails(addDoc(comments(anonymous('anon')), comment('anon')));
    await assertFails(addDoc(comments(nobody()), comment('x')));
  });

  test('attempts must be a whole number from 1, and nothing else is stored', async () => {
    const db = google('u1');
    for (const attempts of [0, -3, 2.5, '7', 100001]) {
      await assertFails(addDoc(comments(db), comment('u1', { attempts })));
    }
    await assertFails(addDoc(comments(db), comment('u1', { text: 'spam' })));
    await assertFails(addDoc(comments(db), comment('u1', { userName: 'Ane Etxeberria' })));
    await assertFails(addDoc(comments(db), comment('u1', { createdAt: new Date(0) })));
  });

  test('only on a stage that exists', async () => {
    await assertFails(addDoc(comments(google('u1'), 'no-such-stage'), comment('u1')));
  });

  test('never edited; only the poster can delete it', async () => {
    const ref = await addDoc(comments(google('u1')), comment('u1'));
    await assertFails(updateDoc(doc(google('u1'), 'stages', STAGE, 'comments', ref.id), { attempts: 1 }));
    await assertFails(deleteDoc(doc(google('u2'), 'stages', STAGE, 'comments', ref.id)));
    await assertSucceeds(deleteDoc(doc(google('u1'), 'stages', STAGE, 'comments', ref.id)));
  });
});

describe('analytics', () => {
  test('write-only', async () => {
    await assertSucceeds(addDoc(collection(nobody(), 'stage_opens'), { stageId: STAGE }));
    await assertFails(getDoc(doc(nobody(), 'stage_opens', 'x')));
  });
});

function assertTotals({ sum, count }, expectedSum, expectedCount) {
  if (sum !== expectedSum || count !== expectedCount) {
    throw new Error(`totals ${sum}/${count}, expected ${expectedSum}/${expectedCount}`);
  }
}
