import React, { useEffect, useRef, useState } from 'react';
import { Bell, CircleAlert, CircleCheck, Loader2, RotateCcw, Shuffle } from 'lucide-react';
import { auth } from './firebase';
import { myRating, rateStage } from './ratingsApi';
import { StarInput } from './StarRating';
import { attemptsText } from './commentsApi';

// Pops up when the bell rings: how many attempts it took, the star rating,
// and then on to another random stage.
//
// Rating moves on by itself (after a short "thanks"); "Skip" moves on without
// rating; "Stay" (or Esc) closes it and keeps this stage. With no other stage
// to go to, rating just closes it.
//
// A native <dialog> opened with showModal(): focus trap, Esc and the backdrop
// for free. jsdom has no showModal, hence the fallback to the open attribute.
const MOVE_ON_DELAY_MS = 900;

function BellModal({ stage, result, canMoveOn, onRated, onNext, onStay }) {
  const dialog = useRef(null);
  const [mine, setMine] = useState(0);
  const [status, setStatus] = useState(null);
  const [busy, setBusy] = useState(false);

  const uid = auth.currentUser?.uid ?? null;
  const isAuthor = !!uid && uid === stage.userId;

  useEffect(() => {
    const node = dialog.current;
    if (node?.showModal && !node.open) node.showModal();
    else node?.setAttribute('open', '');
    return () => { if (node?.open) node.close?.(); };
  }, []);

  useEffect(() => {
    let cancelled = false;
    myRating(stage.id)
      .then((stars) => { if (!cancelled) setMine(stars); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [stage.id]);

  // Leaving after rating, unless the modal is closed first.
  const timer = useRef(null);
  useEffect(() => () => clearTimeout(timer.current), []);

  const handleRate = async (stars) => {
    if (busy) return;
    setBusy(true);
    setStatus({ kind: 'info', text: 'Saving your rating…' });
    try {
      if (stars !== mine) {
        const totals = await rateStage(stage.id, stars);
        onRated?.(totals);
        setMine(stars);
      }
      setStatus({ kind: 'ok', text: canMoveOn ? 'Thanks! Off to another stage…' : 'Thanks for rating!' });
      timer.current = setTimeout(canMoveOn ? onNext : onStay, MOVE_ON_DELAY_MS);
    } catch (error) {
      console.error('Could not rate the stage:', error);
      setStatus({ kind: 'error', text: 'Could not save your rating. Try again, or skip.' });
      setBusy(false);
    }
  };

  const onCancel = (event) => {
    event.preventDefault(); // we close it ourselves, through onStay
    onStay();
  };

  return (
    <dialog
      ref={dialog}
      className="bell-modal panel"
      aria-labelledby="bell-modal-title"
      onCancel={onCancel}
    >
      <h2 id="bell-modal-title">
        <Bell className="icon" aria-hidden="true" />Ding! You rang the bell
      </h2>
      <p className="bell-modal-attempts">
        {attemptsText(result.attempts).replace(/^./, (c) => c.toUpperCase())}.
        {result.kind === 'posted' && ' You are on the bell ringers list.'}
        {result.kind === 'signed-out' && ' Sign in to get on the bell ringers list next time.'}
      </p>

      {isAuthor ? (
        <p className="hint">It’s your own stage, so no rating this time.</p>
      ) : (
        <>
          <p className="hint">How was “{stage.name || 'this stage'}”?</p>
          <StarInput value={mine} onChange={handleRate} disabled={busy} />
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

      <div className="bell-modal-actions">
        {canMoveOn && (
          <button type="button" className="primary" onClick={onNext} disabled={busy && status?.kind !== 'error'}>
            <Shuffle className="icon" aria-hidden="true" />{isAuthor ? 'Play another' : 'Skip, play another'}
          </button>
        )}
        <button type="button" onClick={onStay}>
          <RotateCcw className="icon" aria-hidden="true" />Stay on this stage
        </button>
      </div>
    </dialog>
  );
}

export default BellModal;
