import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { collection, getDocs, query, where } from 'firebase/firestore';
import { CircleAlert, Loader2, Sparkles } from 'lucide-react';
import { db } from './firebase';
import { uidForHandle } from './profileApi';
import { normalizeHandle } from './handles';
import { findStageBySlug } from './stageUrls';
import PlayPage from './PlayPage';

// txokas.com/<handle>/stage/<slug>: finds which stage that is, then plays it.
// Anyone with the link can play, published or not, like /play/<id>.
function StageBySlugPage() {
  const { handle: raw, slug } = useParams();
  const handle = normalizeHandle(raw);
  const [found, setFound] = useState({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setFound({ status: 'loading' });

    const load = async () => {
      try {
        const uid = await uidForHandle(handle);
        if (cancelled) return;
        if (!uid) {
          setFound({ status: 'missing' });
          return;
        }
        const snapshot = await getDocs(query(collection(db, 'stages'), where('userId', '==', uid)));
        if (cancelled) return;
        const stage = findStageBySlug(
          snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })),
          slug
        );
        setFound(stage ? { status: 'ready', id: stage.id } : { status: 'missing' });
      } catch (error) {
        console.error('Could not find the stage:', error);
        if (!cancelled) setFound({ status: 'error' });
      }
    };

    load();
    return () => { cancelled = true; };
  }, [handle, slug]);

  if (found.status === 'ready') return <PlayPage stageId={found.id} />;

  return (
    <>
      {found.status === 'loading' && (
        <p className="hint"><Loader2 className="icon spin" aria-hidden="true" />{' '}Loading stage…</p>
      )}
      {found.status !== 'loading' && (
        <p className="status is-error">
          <CircleAlert className="icon" aria-hidden="true" />
          {found.status === 'missing'
            ? `There is no stage called “${slug}” by ${handle}.`
            : 'Could not load that stage.'}
        </p>
      )}
      <p className="hint">
        <Link to={`/${handle}`}>More stages by {handle}</Link>
        {' · '}
        <Link to="/stages"><Sparkles className="icon" aria-hidden="true" />All the latest stages</Link>
      </p>
    </>
  );
}

export default StageBySlugPage;
