import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { doc, getDoc } from 'firebase/firestore';
import { CircleAlert, FilePlus2, Hammer, Loader2, MousePointerClick, Pencil } from 'lucide-react';
import './App.css'
import MyStagesList from './MyStageList';
import Game from './Game';
import { db } from './firebase';
import { DRAFT_KEY, draftFor, tagDraft } from '../game/src/stage_io.js';

function BuildPage() {
  const [searchParams] = useSearchParams();
  // /build starts empty, /build?continue=1 resumes the stage in progress, and
  // &stage=<id> says that stage is an edit of a stored one.
  const draft = searchParams.has('continue');
  const stageId = draft ? searchParams.get('stage') : null;
  const [loaded, setLoaded] = useState(null);

  // Not an edit of a stored stage, so the draft must not stay linked to one:
  // the save page would otherwise offer to update that stage with this layout.
  useEffect(() => {
    if (!stageId) tagDraft(null);
  }, [stageId]);

  useEffect(() => {
    if (!stageId) return undefined;
    let cancelled = false;

    const load = async () => {
      try {
        const snapshot = await getDoc(doc(db, 'stages', stageId));
        if (cancelled) return;
        if (!snapshot.exists()) {
          setLoaded({ id: stageId, error: 'That stage no longer exists.' });
          return;
        }
        const { name, mapData } = snapshot.data();
        // Another stage has taken the draft since (other tab, back button):
        // start again from the stored layout, never from someone else's.
        if (draftFor(stageId) === null) {
          window.localStorage.setItem(DRAFT_KEY, mapData || '[]');
          tagDraft(stageId);
        }
        setLoaded({ id: stageId, name: name || 'Untitled stage' });
      } catch (error) {
        console.error('Error loading the stage to edit:', error);
        if (!cancelled) setLoaded({ id: stageId, error: 'Could not load that stage.' });
      }
    };

    load();
    return () => { cancelled = true; };
  }, [stageId]);

  const editing = stageId && loaded?.id === stageId ? loaded : null;
  const ready = !stageId || (editing && !editing.error);

  return (
    <>
      <div className="page-head">
        <h1>
          {stageId
            ? <Pencil className="icon" aria-hidden="true" />
            : <Hammer className="icon" aria-hidden="true" />}
          {stageId
            ? `Editing${editing?.name ? ` “${editing.name}”` : ' stage'}`
            : draft ? 'Keep building' : 'Build a stage'}
        </h1>
        <p className="hint">
          <MousePointerClick className="icon" aria-hidden="true" />
          {' '}Pick an element on the left, click to place it. Save, play or exit on the right.
        </p>
      </div>

      {editing?.name && (
        <p className="status edit-notice">
          <Pencil className="icon" aria-hidden="true" />
          <span>
            You are changing a stage you already saved. Nothing changes until you save, and then you
            can update it or keep it and save a new one.{' '}
            <Link to="/build"><FilePlus2 className="icon" aria-hidden="true" />Build a new stage instead</Link>
          </span>
        </p>
      )}

      {stageId && !editing && (
        <p className="hint"><Loader2 className="icon spin" aria-hidden="true" />{' '}Loading stage…</p>
      )}

      {editing?.error && (
        <p className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />{editing.error}
        </p>
      )}

      {ready && <Game key={stageId || 'new'} mode="build" draft={draft} stageId={stageId} />}

      <div className="panel">
        <MyStagesList />
      </div>
    </>
  )
}

export default BuildPage
