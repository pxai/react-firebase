import React, { useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { CircleAlert, CircleCheck, Loader2, Star } from 'lucide-react';
import { auth } from './firebase';
import { myRating, rateStage } from './ratingsApi';
import { StarInput } from './StarRating';

// "Rate this stage" panel under the game. Works without signing in: the first
// vote creates an invisible anonymous session (see ratingsApi.js).
function RateStage({ stage, onRated }) {
  const [uid, setUid] = useState(undefined);
  const [mine, setMine] = useState(0);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => onAuthStateChanged(auth, (user) => setUid(user?.uid ?? null)), []);

  // The vote this browser already gave, so the stars show it and a second
  // click changes it rather than looking like a fresh vote.
  useEffect(() => {
    if (!uid) {
      setMine(0);
      return undefined;
    }
    let cancelled = false;
    myRating(stage.id)
      .then((stars) => { if (!cancelled) setMine(stars); })
      .catch((error) => console.warn('Could not load your rating:', error));
    return () => { cancelled = true; };
  }, [stage.id, uid]);

  const isAuthor = !!uid && uid === stage.userId;

  const handleRate = async (stars) => {
    if (busy || stars === mine) return;
    setBusy(true);
    setStatus({ kind: 'info', text: 'Saving your rating…' });
    try {
      const totals = await rateStage(stage.id, stars);
      setMine(stars);
      onRated?.(totals);
      setStatus({ kind: 'ok', text: mine ? 'Rating updated. Thanks!' : 'Thanks for rating!' });
    } catch (error) {
      console.error('Could not rate the stage:', error);
      setStatus({ kind: 'error', text: 'Could not save your rating. Reload the page and try again.' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="panel rate-panel" aria-labelledby="rate-heading">
      <div className="rate-head">
        <h2 id="rate-heading"><Star className="icon" aria-hidden="true" />Rate this stage</h2>
        {/* No summary here: the page head already shows it, next to the title. */}
      </div>

      {isAuthor ? (
        <p className="hint">This is your stage, so you can’t rate it. Share it and let others decide!</p>
      ) : (
        <>
          <StarInput value={mine} onChange={handleRate} disabled={busy || uid === undefined} />
          <p className="hint">
            {mine ? `You gave it ${mine} star${mine === 1 ? '' : 's'}. Click to change.` : 'How was it? No sign-in needed.'}
          </p>
        </>
      )}

      {status && (
        <p className={`status ${status.kind === 'error' ? 'is-error' : status.kind === 'ok' ? 'is-ok' : ''}`}>
          {status.kind === 'error' && <CircleAlert className="icon" aria-hidden="true" />}
          {status.kind === 'ok' && <CircleCheck className="icon" aria-hidden="true" />}
          {status.kind === 'info' && <Loader2 className="icon spin" aria-hidden="true" />}
          {status.text}
        </p>
      )}
    </section>
  );
}

export default RateStage;
