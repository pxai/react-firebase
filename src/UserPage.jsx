import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { CircleAlert, ImageOff, Loader2, Play, UserRound } from 'lucide-react';
import './App.css';
import { db } from './firebase';
import { isValidHandle, normalizeHandle } from './handles';
import { uidForHandle } from './profileApi';
import StagePreview, { stageElements } from './StagePreview';
import { RatingSummary } from './StarRating';

// txokas.com/<handle>: a player's public page with their published stages.
// Served by the catch-all "/:handle" route, so any unknown path lands here
// and says "no such player" rather than a blank page.
function UserPage() {
  const { handle: raw } = useParams();
  const navigate = useNavigate();
  const handle = normalizeHandle(raw);
  const [state, setState] = useState({ status: 'loading', stages: [] });

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setState({ status: 'loading', stages: [] });
      if (!isValidHandle(handle)) {
        setState({ status: 'missing', stages: [] });
        return;
      }
      try {
        const uid = await uidForHandle(handle);
        if (cancelled) return;
        if (!uid) {
          setState({ status: 'missing', stages: [] });
          return;
        }
        const snapshot = await getDocs(query(collection(db, 'stages'), where('userId', '==', uid)));
        if (cancelled) return;
        // Unpublished stages stay off the public page (legacy = published).
        const stages = snapshot.docs
          .map((entry) => ({ id: entry.id, ...entry.data() }))
          .filter((stage) => stage.published !== false)
          .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
        setState({ status: 'ready', stages });
      } catch (error) {
        console.error('Could not load player page:', error);
        if (!cancelled) setState({ status: 'error', stages: [] });
      }
    };

    load();
    return () => { cancelled = true; };
  }, [handle]);

  const { status, stages } = state;

  return (
    <>
      <div className="page-head">
        <h1><UserRound className="icon" aria-hidden="true" />@{handle || raw}</h1>
        {status === 'ready' && (
          <p className="hint">{stages.length} published stage{stages.length === 1 ? '' : 's'}</p>
        )}
      </div>

      {status === 'loading' && (
        <p className="hint"><Loader2 className="icon spin" aria-hidden="true" /> Loading…</p>
      )}

      {status === 'missing' && (
        <div className="panel">
          <p className="status is-error">
            <CircleAlert className="icon" aria-hidden="true" />
            There is no player called @{handle || raw}.
          </p>
          <p className="hint"><Link to="/stages">See the latest stages</Link></p>
        </div>
      )}

      {status === 'error' && (
        <p className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />
          Could not load this player.
        </p>
      )}

      {status === 'ready' && stages.length === 0 && (
        <div className="panel"><p className="empty">No published stages yet.</p></div>
      )}

      {status === 'ready' && stages.length > 0 && (
        <ul className="stage-gallery">
          {stages.map((stage) => {
            const count = stageElements(stage.mapData).length;
            return (
              <li key={stage.id} className="stage-card">
                <StagePreview mapData={stage.mapData} thumbnail={stage.thumbnail} />
                <div className="stage-card-body">
                  <span className="name">{stage.name || 'Untitled stage'}</span>
                  <span className="sub">{count} element{count === 1 ? '' : 's'}</span>
                  <RatingSummary stage={stage} />
                  {stage.description && <p className="sub">{stage.description}</p>}
                </div>
                <button
                  type="button"
                  className="primary"
                  disabled={count === 0}
                  onClick={() => navigate(`/play/${stage.id}`)}
                >
                  {count === 0
                    ? <ImageOff className="icon" aria-hidden="true" />
                    : <Play className="icon" aria-hidden="true" />}
                  {count === 0 ? 'No layout' : 'Play'}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default UserPage;
