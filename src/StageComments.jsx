import React, { useEffect, useState } from 'react';
import { Bell, Loader2 } from 'lucide-react';
import AuthorLabel from './AuthorLabel';
import { attemptsText, listComments } from './commentsApi';

const formatDate = (date) =>
  date ? date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : 'just now';

// The "who rang the bell" list under a stage. `added` is a comment this page
// just posted, shown at once without reloading the list.
function StageComments({ stageId, added }) {
  const [state, setState] = useState({ status: 'loading', comments: [] });

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading', comments: [] });
    listComments(stageId)
      .then((comments) => { if (!cancelled) setState({ status: 'ready', comments }); })
      .catch((error) => {
        console.warn('Could not load comments:', error);
        if (!cancelled) setState({ status: 'error', comments: [] });
      });
    return () => { cancelled = true; };
  }, [stageId]);

  useEffect(() => {
    if (!added) return;
    setState((prev) => (prev.comments.some((c) => c.id === added.id)
      ? prev
      : { status: 'ready', comments: [added, ...prev.comments] }));
  }, [added]);

  const { status, comments } = state;

  return (
    <section className="panel comments-panel" aria-labelledby="comments-heading">
      <h2 id="comments-heading"><Bell className="icon" aria-hidden="true" />Bell ringers</h2>

      {status === 'loading' && (
        <p className="hint"><Loader2 className="icon spin" aria-hidden="true" /> Loading…</p>
      )}
      {status === 'error' && <p className="hint">Could not load who rang the bell.</p>}
      {status === 'ready' && comments.length === 0 && (
        <p className="hint">Nobody has rung this bell yet. Be the first!</p>
      )}

      {comments.length > 0 && (
        <ul className="comment-list">
          {comments.map((comment) => (
            <li key={comment.id} className="comment">
              <AuthorLabel stage={comment} />{' '}
              rang the bell <strong>{attemptsText(comment.attempts)}</strong>
              <time className="comment-date" dateTime={comment.createdAt?.toISOString?.()}>
                {formatDate(comment.createdAt)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default StageComments;
