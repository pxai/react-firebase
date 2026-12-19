import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Sparkles, Play, Hammer, ArrowLeft, CircleAlert, Loader2, ImageOff, Shuffle } from 'lucide-react';
import './App.css';
import StagePreview, { stageElements } from './StagePreview';
import { RatingSummary } from './StarRating';
import AuthorLabel from './AuthorLabel';
import { loadLatestStages, pickRandomStage } from './stagePicker';
import { stagePath } from './stageUrls';

// The newest stages from everyone, as a playable gallery (see stagePicker.js).
function LatestStagesPage() {
  const navigate = useNavigate();
  const [state, setState] = useState({ status: 'loading', stages: [] });

  useEffect(() => {
    let cancelled = false;

    const loadStages = async () => {
      try {
        const stages = await loadLatestStages();
        if (cancelled) return;
        setState({ status: 'ready', stages });
      } catch (error) {
        console.error('Error loading the latest stages:', error);
        if (!cancelled) {
          // Reading other people's stages needs Firestore rules that allow it.
          // A denied read lands here, so say something useful rather than
          // showing an empty gallery.
          setState({
            status: error?.code === 'permission-denied' ? 'denied' : 'error',
            stages: [],
          });
        }
      }
    };

    loadStages();

    return () => { cancelled = true; };
  }, []);

  const { status, stages } = state;
  const canPickRandom = status === 'ready' && pickRandomStage(stages) !== null;

  return (
    <>
      <div className="page-head">
        <h1><Sparkles className="icon" aria-hidden="true" />Latest stages</h1>
        <p className="hint">Made by players. Newest first.</p>
        {canPickRandom && (
          <button
            type="button"
            className="primary"
            onClick={() => navigate(stagePath(pickRandomStage(stages)))}
          >
            <Shuffle className="icon" aria-hidden="true" />Play a random one
          </button>
        )}
      </div>

      {status === 'loading' && (
        <p className="hint">
          <Loader2 className="icon spin" aria-hidden="true" />{' '}Loading stages…
        </p>
      )}

      {status === 'denied' && (
        <p className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />
          These stages are not readable with the current Firestore rules.
        </p>
      )}

      {status === 'error' && (
        <p className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />
          Could not load the latest stages.
        </p>
      )}

      {status === 'ready' && stages.length === 0 && (
        <div className="panel">
          <p className="empty">No stages have been shared yet.</p>
          <p className="hint" style={{ marginTop: '10px' }}>
            <Link to="/build"><Hammer className="icon" aria-hidden="true" />Be the first to build one</Link>
          </p>
        </div>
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
                  <span className="sub">
                    {(stage.authorHandle || stage.authorInitials || stage.userName) && (
                      <>by <AuthorLabel stage={stage} /> · </>
                    )}
                    {count} element{count === 1 ? '' : 's'}
                  </span>
                  <RatingSummary stage={stage} />
                  {stage.description && <p className="sub">{stage.description}</p>}
                </div>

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
              </li>
            );
          })}
        </ul>
      )}

      <p className="hint">
        <Link to="/"><ArrowLeft className="icon" aria-hidden="true" />Train</Link>
        {' · '}
        <Link to="/build"><Hammer className="icon" aria-hidden="true" />Build your own</Link>
      </p>
    </>
  );
}

export default LatestStagesPage;
