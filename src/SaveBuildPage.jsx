import { useState, useEffect } from 'react'
import { useLocation, useParams, useSearchParams, Link, Navigate } from 'react-router-dom'
import { Save, SquarePen, FilePlus2, Pencil, CircleAlert, Loader2, Lock, Play } from 'lucide-react'
import './App.css'
import { auth, db } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";
import AddStageForm from './AddStageForm';
import MyStagesList from './MyStageList';
import StagePreview, { stageElements } from './StagePreview';
import { realUser } from './authUser';
import { DRAFT_KEY, draftFor, draftStageId, savePath } from '../game/src/stage_io.js';
import { stagePath } from './stageUrls';

const readDraft = () => {
  try {
    return window.localStorage.getItem(DRAFT_KEY);
  } catch (error) {
    console.warn("Could not read the saved stage:", error);
    return null;
  }
};

function SaveBuildPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const { state: navState } = useLocation();
  // /save/:id?draft=1: back from the editor with a changed layout for :id.
  const fromEditor = !!id && searchParams.has('draft');
  const [user, setUser] = useState(null);
  // Auth resolves asynchronously. Without this the page would decide you are
  // not the owner before Firebase has said who you are, and flash a refusal at
  // the actual author on every reload.
  const [authReady, setAuthReady] = useState(false);
  // With an :id this page edits that stored stage (with the editor's new layout
  // if it comes from there); otherwise it saves the stage the editor just
  // handed over through localStorage.
  const [stage, setStage] = useState(null);
  const [mapData, setMapData] = useState(() => (id ? null : readDraft()));
  const [loading, setLoading] = useState(!!id);
  const [error, setError] = useState(null);
  const [reloadKey, setReloadKey] = useState(0);
  // Plain /save with a draft that is an edit of a stored stage: the editor
  // lost the stage id on the way here (an old cached copy of the game, say).
  // Saving it from here would make a duplicate, so go to that stage instead.
  const draftOf = id ? null : draftStageId();

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(realUser(currentUser));
      setAuthReady(true);
    });

    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!id) {
      setStage(null);
      setMapData(readDraft());
      setLoading(false);
      return;
    }

    let cancelled = false;

    const fetchStage = async () => {
      setLoading(true);
      setError(null);

      try {
        const snapshot = await getDoc(doc(db, "stages", id));

        if (cancelled) return;

        if (!snapshot.exists()) {
          setError("That stage no longer exists.");
          return;
        }

        const data = snapshot.data();
        setStage({ id: snapshot.id, ...data });
        setMapData((fromEditor && draftFor(id)) || data.mapData || null);
      } catch (loadError) {
        console.error("Error loading stage:", loadError);
        if (!cancelled) setError("Could not load that stage.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    fetchStage();

    return () => { cancelled = true; };
  }, [id, fromEditor]);

  const elementCount = stageElements(mapData).length;

  if (draftOf) return <Navigate to={savePath(draftOf)} replace />;

  // Only the author may edit a stored stage. A stage played from the gallery
  // can belong to anybody, so without this check /save/<any id> handed out an
  // edit form for someone else's stage — and to signed-out visitors too.
  //
  // This is the UX half only. Firestore rules are what actually prevent a
  // write; see AGENTS.md.
  const editingSomeoneElses = !!id && !!stage && (!user || stage.userId !== user.uid);
  // Moving from one stage to another renders once with the previous one.
  const settling = loading || (!!id && (!authReady || (!error && stage?.id !== id)));
  const layoutChanged = !!stage && !!mapData && mapData !== stage.mapData;

  return (
    <>
      <div className="page-head">
        <h1>
          {id
            ? <SquarePen className="icon" aria-hidden="true" />
            : <Save className="icon" aria-hidden="true" />}
          {id ? `Edit ${stage?.id === id && stage.name ? `“${stage.name}”` : "stage"}` : "Save your stage"}
        </h1>
        <p className="hint">
          {id
            ? "Rename it, publish it or change its layout."
            : "Name it and it goes in your collection."}
        </p>
      </div>

      {settling && (
        <p className="hint">
          <Loader2 className="icon spin" aria-hidden="true" />{' '}Loading stage…
        </p>
      )}
      {error && (
        <p className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />
          {error}
        </p>
      )}

      {!settling && !error && editingSomeoneElses && (
        <div className="panel">
          <div className="save-layout">
            <StagePreview mapData={mapData} thumbnail={stage.thumbnail} />
            <div>
              <h2><Lock className="icon" aria-hidden="true" />{stage.name || 'This stage'}</h2>
              <p className="status is-error">
                <CircleAlert className="icon" aria-hidden="true" />
                {user
                  ? 'This stage belongs to another player, so it cannot be edited here.'
                  : 'Only the author can edit a stage. Sign in from the top bar if it is yours.'}
              </p>
              <div className="actions">
                <Link className="button-link" to={stagePath(stage)}>
                  <Play className="icon" aria-hidden="true" />Play it instead
                </Link>
                <Link className="button-link ghost" to="/stages">
                  Browse stages
                </Link>
              </div>
            </div>
          </div>
        </div>
      )}

      {!settling && !error && !editingSomeoneElses && (
        <div className="panel">
          <div className="save-layout">
            {/* Drawn live, not from the stored thumbnail: this is the
                stage you are about to save, so it must show what is on the
                canvas now. */}
            <StagePreview
              mapData={mapData}
              caption={elementCount ? `${elementCount} element${elementCount === 1 ? "" : "s"}` : null}
            />
            <div>
              {!user && (
                <p className="status is-error">
                  <CircleAlert className="icon" aria-hidden="true" />
                  Sign in from the top bar to save a stage.
                </p>
              )}
              {layoutChanged && (
                <p className="status edit-notice">
                  <Pencil className="icon" aria-hidden="true" />
                  Your layout changes are not saved yet. Choose below where they go.
                </p>
              )}
              <AddStageForm
                key={id || 'new'}
                mapData={mapData}
                stage={stage}
                notice={navState?.notice}
                onSaved={(changes) => {
                  if (changes) setStage((current) => ({ ...current, ...changes }));
                  setReloadKey((key) => key + 1);
                }}
              />
            </div>
          </div>
        </div>
      )}

      <div className="panel">
        <MyStagesList key={reloadKey} />
      </div>

      <p className="hint">
        {/* With an :id the form's "Open in the editor" does this; a plain
            link would open whatever draft was there. */}
        {!id && (
          <>
            <Link to="/build?continue=1">
              <Pencil className="icon" aria-hidden="true" />Keep editing this stage
            </Link>
            {" · "}
          </>
        )}
        <Link to="/build"><FilePlus2 className="icon" aria-hidden="true" />Start a new one</Link>
      </p>
    </>
  )
}

export default SaveBuildPage
