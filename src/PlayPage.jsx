import React, { useEffect, useRef, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CircleAlert, CircleCheck, Loader2, Bell, Shuffle, Sparkles } from 'lucide-react';
import './App.css';
import { db } from './firebase';
import { doc, getDoc } from 'firebase/firestore';
import Game from './Game';
import StagePreview from './StagePreview';
import RateStage from './RateStage';
import { RatingSummary } from './StarRating';
import { PLAY_ATTEMPTS_KEY, PLAY_KEY } from '../game/src/stage_io.js';
import { recordStageOpen, recordStageAttempt, parseAttemptMessage } from './analytics';
import { attemptsSoFar, countAttempt, resetAttempts } from './attemptCounter';
import { attemptsText, postBellComment } from './commentsApi';
import StageComments from './StageComments';
import BellModal from './BellModal';
import { latestStagesOnce, pickRandomStage } from './stagePicker';
import { stagePath } from './stageUrls';
import ShareStage, { ShareMenu } from './ShareStage';

// Plays a stored stage.
//
// This is the half of the loop that was missing: stages were saved to Firestore
// and never read back. The stage is handed to the game through localStorage,
// which works because the game runs in a same-origin iframe — the same channel
// the editor already uses to hand a stage to the save page. The game converts
// the stored map coordinates itself.
// How long after the bell the rating dialog opens, so the game's own "HIT!"
// and stars (game/src/celebration.js) are seen first.
const BELL_DIALOG_DELAY = 500;

// `stageId` when the stage was reached by its readable address
// (StageBySlugPage); otherwise the id comes from /play/:id.
function PlayPage({ stageId }) {
  const params = useParams();
  const id = stageId ?? params.id;
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading', stage: null });
  // Open from the moment the bell rings until the player rates, skips or
  // stays (BellModal).
  const [bellOpen, setBellOpen] = useState(false);
  const bellTimer = useRef(null);
  // The latest published stages, to jump to a random other one.
  const [others, setOthers] = useState([]);
  // Attempts in this browser since the bell last rang (attemptCounter.js).
  const [attempts, setAttempts] = useState(() => attemptsSoFar(id));
  // What happened when the bell rang: posting the comment, posted, or not
  // signed in. And the comment itself, for the list to show at once.
  const [bellResult, setBellResult] = useState(null);
  const [newComment, setNewComment] = useState(null);

  useEffect(() => {
    setAttempts(attemptsSoFar(id));
    setBellResult(null);
    setNewComment(null);
    setBellOpen(false);
    // Moving on (or leaving) before the dialog opens: it must not open later.
    return () => clearTimeout(bellTimer.current);
  }, [id]);

  useEffect(() => {
    let cancelled = false;
    latestStagesOnce()
      .then((stages) => { if (!cancelled) setOthers(stages); })
      .catch((error) => console.warn('Could not load other stages:', error));
    return () => { cancelled = true; };
  }, []);

  const canMoveOn = pickRandomStage(others, id) !== null;
  const playAnother = () => {
    const next = pickRandomStage(others, id);
    if (next) navigate(stagePath(next));
  };

  useEffect(() => {
    let cancelled = false;

    const loadStage = async () => {
      // Also when moving from one stage to another: unmounts the game, so the
      // new one boots with the new stage (see the Game key below).
      setState({ status: 'loading', stage: null });
      try {
        const snapshot = await getDoc(doc(db, 'stages', id));
        if (cancelled) return;

        if (!snapshot.exists()) {
          setState({ status: 'missing', stage: null });
          return;
        }

        const stage = { id: snapshot.id, ...snapshot.data() };

        if (!stage.mapData) {
          setState({ status: 'empty', stage });
          return;
        }

        // Written before the iframe mounts, so the game finds it on boot.
        window.localStorage.setItem(PLAY_KEY, stage.mapData);
        window.localStorage.setItem(PLAY_ATTEMPTS_KEY, String(attemptsSoFar(id)));
        setState({ status: 'ready', stage });
      } catch (error) {
        console.error('Error loading stage:', error);
        if (!cancelled) setState({ status: 'error', stage: null });
      }
    };

    loadStage();

    return () => { cancelled = true; };
  }, [id]);

  // One open per stage actually loaded. The ref is needed because StrictMode
  // runs effects twice in development, which would double every count.
  const opened = useRef(null);

  useEffect(() => {
    if (state.status !== 'ready' || opened.current === id) return;

    opened.current = id;
    recordStageOpen(id);
  }, [id, state.status]);

  // Attempts are reported by the game over postMessage, because the game has
  // no Firebase of its own. The stage id comes from the route, never from the
  // message.
  useEffect(() => {
    if (!id) return undefined;

    const onMessage = (event) => {
      const attempt = parseAttemptMessage(event, window.location.origin);
      if (!attempt) return;

      recordStageAttempt({ stageId: id, ...attempt });

      const count = countAttempt(id);
      if (!attempt.completed) {
        setAttempts(count);
        return;
      }

      // The bell rang: start counting afresh and leave the result as a
      // comment, if the player is signed in.
      resetAttempts(id);
      setAttempts(0);
      setBellResult({ kind: 'posting', attempts: count });
      clearTimeout(bellTimer.current);
      bellTimer.current = setTimeout(() => setBellOpen(true), BELL_DIALOG_DELAY);
      postBellComment(id, count)
        .then((comment) => {
          if (!comment) {
            setBellResult({ kind: 'signed-out', attempts: count });
            return;
          }
          setNewComment(comment);
          setBellResult({ kind: 'posted', attempts: count });
        })
        .catch((error) => {
          console.error('Could not post the bell comment:', error);
          setBellResult({ kind: 'error', attempts: count });
        });
    };

    window.addEventListener('message', onMessage);

    return () => window.removeEventListener('message', onMessage);
  }, [id]);

  const { status, stage } = state;

  useEffect(() => {
    if (!stage?.name) return undefined;
    const previous = document.title;
    document.title = `${stage.name} · Txokas`;
    return () => { document.title = previous; };
  }, [stage?.name]);
  const onRated = (totals) => setState((prev) => ({ ...prev, stage: { ...prev.stage, ...totals } }));

  return (
    <>
      {/* One line: share and the name on the left (cut short with an
          ellipsis), Another stage in the middle. The empty third column keeps
          it centred. Another stage is there from the start, and also when this
          stage is missing or will not load. */}
      <div className="play-head">
        <div className="play-name">
          {status === 'ready' && <ShareMenu stage={stage} />}
          <h1 title={stage?.name || undefined}>
            <span className="play-title">{stage?.name || 'Play stage'}</span>
          </h1>
        </div>
        <div className="play-next">
          {canMoveOn && (
            <button
              type="button"
              className="primary"
              onClick={playAnother}
              aria-label="Another stage"
              title="Another stage"
            >
              <Shuffle className="icon" aria-hidden="true" /><span className="wide-only">Another stage</span>
            </button>
          )}
        </div>
        <div className="play-spacer" aria-hidden="true" />
      </div>

      {status === 'loading' && (
        <p className="hint">
          <Loader2 className="icon spin" aria-hidden="true" />{' '}Loading stage…
        </p>
      )}

      {status === 'missing' && (
        <p className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />
          That stage no longer exists.
        </p>
      )}

      {status === 'error' && (
        <p className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />
          Could not load that stage.
        </p>
      )}

      {status === 'empty' && (
        <div className="panel">
          <p className="status is-error">
            <CircleAlert className="icon" aria-hidden="true" />
            This stage has no layout saved.
          </p>
          <StagePreview mapData={null} size={260} />
        </div>
      )}

      {/* Mounted only once the stage is in localStorage: the game reads it
          during boot, so an earlier iframe would load the previous stage.
          Keyed per stage so moving to another one remounts it. Sibling keys
          must differ: `key={id}` here AND on RateStage made React duplicate
          the game on every "Another stage". */}
      {status === 'ready' && <Game key={`game-${id}`} mode="play" />}

      {/* Under the game, like the attempts and the bell result. */}
      {status === 'ready' && (
        <div className="stage-info">
          {stage.description && <p className="stage-description">{stage.description}</p>}
          <RatingSummary stage={stage} />
        </div>
      )}

      {status === 'ready' && (
        <div className="attempt-bar" aria-live="polite">
          <span className="attempt-count">
            Attempts: <strong>{attempts}</strong>
          </span>
          {bellResult && <BellResult result={bellResult} />}
        </div>
      )}

      {/* Under the game, which stays at the top on phones. */}
      {status === 'ready' && <ShareStage stage={stage} />}

      {status === 'ready' && bellOpen && bellResult && (
        <BellModal
          stage={stage}
          result={bellResult}
          canMoveOn={canMoveOn}
          onRated={onRated}
          onNext={playAnother}
          onStay={() => setBellOpen(false)}
        />
      )}

      {status === 'ready' && (
        <RateStage key={`rate-${id}`} stage={stage} onRated={onRated} />
      )}

      {status === 'ready' && <StageComments stageId={id} added={newComment} />}

      <p className="hint">
        <Link to="/stages"><Sparkles className="icon" aria-hidden="true" />All the latest stages</Link>
        {' · '}
        <Link to="/save"><ArrowLeft className="icon" aria-hidden="true" />Back to your stages</Link>
      </p>
    </>
  );
}

function BellResult({ result }) {
  const how = attemptsText(result.attempts);
  switch (result.kind) {
    case 'posting':
      return (
        <span className="status">
          <Loader2 className="icon spin" aria-hidden="true" />You rang the bell {how}! Saving…
        </span>
      );
    case 'posted':
      return (
        <span className="status is-ok">
          <CircleCheck className="icon" aria-hidden="true" />You rang the bell {how}! Added to the bell ringers.
        </span>
      );
    case 'signed-out':
      return (
        <span className="status">
          <Bell className="icon" aria-hidden="true" />You rang the bell {how}! Sign in to get on the list next time.
        </span>
      );
    default:
      return (
        <span className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />You rang the bell {how}, but it could not be saved.
        </span>
      );
  }
}

export default PlayPage;
