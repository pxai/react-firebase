import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { collection, deleteDoc, doc, getDocs, query, where } from 'firebase/firestore';
import {
  CircleAlert, Hammer, ImageOff, Loader2, Pencil, Play, Settings, Trash2, UserRound, X,
} from 'lucide-react';
import './App.css';
import { auth, db } from './firebase';
import { realUser } from './authUser';
import { isValidHandle, normalizeHandle } from './handles';
import { uidForHandle } from './profileApi';
import StagePreview, { stageElements } from './StagePreview';
import { RatingSummary } from './StarRating';
import { stagePath } from './stageUrls';

// txokas.com/<handle>: a player's public page with their published stages. The
// player themselves also sees their unpublished ones, with edit and delete.
// The buttons are only the UX half: firestore.rules enforce ownership.
// Served by the catch-all "/:handle" route, so any unknown path lands here
// and says "no such player" rather than a blank page.
function UserPage() {
  const { handle: raw } = useParams();
  const navigate = useNavigate();
  const handle = normalizeHandle(raw);
  const [state, setState] = useState({ status: 'loading', stages: [] });
  const [user, setUser] = useState(null);
  // Delete is armed in place, as in MyStageList.
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(null);
  const [deleteError, setDeleteError] = useState(null);

  useEffect(() => onAuthStateChanged(auth, (authUser) => setUser(realUser(authUser))), []);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      setState({ status: 'loading', stages: [] });
      setConfirming(null);
      setDeleteError(null);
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
        const stages = snapshot.docs
          .map((entry) => ({ id: entry.id, ...entry.data() }))
          .sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
        setState({ status: 'ready', stages, uid });
      } catch (error) {
        console.error('Could not load player page:', error);
        if (!cancelled) setState({ status: 'error', stages: [] });
      }
    };

    load();
    return () => { cancelled = true; };
  }, [handle]);

  const { status, uid } = state;
  const isOwner = !!user && user.uid === uid;
  // Unpublished stages stay off the public page (legacy = published).
  const published = state.stages.filter((stage) => stage.published !== false);
  const stages = isOwner ? state.stages : published;
  const hidden = state.stages.length - published.length;

  const handleDelete = async (id) => {
    setBusy(id);
    setDeleteError(null);
    try {
      await deleteDoc(doc(db, 'stages', id));
      setState((previous) => ({
        ...previous,
        stages: previous.stages.filter((stage) => stage.id !== id),
      }));
      setConfirming(null);
    } catch (error) {
      console.error('Error deleting stage:', error);
      setDeleteError('Could not delete that stage.');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <div className="page-head">
        <h1><UserRound className="icon" aria-hidden="true" />@{handle || raw}</h1>
        {status === 'ready' && (
          <p className="hint">
            {published.length} published stage{published.length === 1 ? '' : 's'}
            {isOwner && hidden > 0 && ` · ${hidden} only you can see here`}
          </p>
        )}
        {isOwner && (
          <div className="actions">
            <Link className="button-link" to="/build">
              <Hammer className="icon" aria-hidden="true" />Build a stage
            </Link>
            <Link className="button-link ghost" to="/profile">
              <Settings className="icon" aria-hidden="true" />Edit profile
            </Link>
          </div>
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
        <div className="panel">
          <p className="empty">
            {isOwner ? 'No stages yet. Build one and save it.' : 'No published stages yet.'}
          </p>
        </div>
      )}

      {deleteError && (
        <p className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />
          {deleteError}
        </p>
      )}

      {status === 'ready' && stages.length > 0 && (
        <ul className="stage-gallery">
          {stages.map((stage) => {
            const count = stageElements(stage.mapData).length;
            return (
              <li key={stage.id} className="stage-card">
                <StagePreview mapData={stage.mapData} thumbnail={stage.thumbnail} />
                <div className="stage-card-body">
                  <span className="name">
                    {stage.name || 'Untitled stage'}
                    {isOwner && (
                      <span className={`badge ${stage.published === false ? 'is-private' : 'is-public'}`}>
                        {stage.published === false ? 'Not published' : 'Published'}
                      </span>
                    )}
                  </span>
                  <span className="sub">{count} element{count === 1 ? '' : 's'}</span>
                  <RatingSummary stage={stage} />
                  {stage.description && <p className="sub">{stage.description}</p>}
                </div>
                {isOwner && confirming === stage.id ? (
                  <div className="card-actions">
                    <span className="sub">Delete “{stage.name || 'Untitled stage'}” for good?</span>
                    <button
                      type="button"
                      className="danger"
                      disabled={busy === stage.id}
                      onClick={() => handleDelete(stage.id)}
                    >
                      {busy === stage.id
                        ? <Loader2 className="icon spin" aria-hidden="true" />
                        : <Trash2 className="icon" aria-hidden="true" />}
                      {busy === stage.id ? 'Deleting…' : 'Yes, delete'}
                    </button>
                    <button type="button" disabled={busy === stage.id} onClick={() => setConfirming(null)}>
                      <X className="icon" aria-hidden="true" />Cancel
                    </button>
                  </div>
                ) : (
                  <div className="card-actions">
                    <button
                      type="button"
                      className="primary"
                      disabled={count === 0}
                      onClick={() => navigate(stagePath(stage))}
                    >
                      {count === 0
                        ? <ImageOff className="icon" aria-hidden="true" />
                        : <Play className="icon" aria-hidden="true" />}
                      {count === 0 ? 'No layout' : 'Play'}
                    </button>
                    {isOwner && (
                      <>
                        <button type="button" onClick={() => navigate(`/save/${stage.id}`)}>
                          <Pencil className="icon" aria-hidden="true" />Edit
                        </button>
                        <button type="button" className="danger" onClick={() => setConfirming(stage.id)}>
                          <Trash2 className="icon" aria-hidden="true" />Delete
                        </button>
                      </>
                    )}
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}

export default UserPage;
