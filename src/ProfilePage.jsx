import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { AtSign, CircleAlert, CircleCheck, ExternalLink, Loader2, LogIn, Save, UserRound } from 'lucide-react';
import './App.css';
import { auth } from './firebase';
import { realUser } from './authUser';
import { handleProblem, initialsOf, normalizeHandle } from './handles';
import { claimHandle, getProfile, HandleTakenError, uidForHandle } from './profileApi';
import GoogleLogin from './GoogleLogin';
import MyStageList from './MyStageList';

// Your own profile: choose the public handle that replaces your name on the
// site, and that becomes your page at txokas.com/<handle>.
function ProfilePage() {
  const [user, setUser] = useState(undefined);
  const [current, setCurrent] = useState(null);
  const [value, setValue] = useState('');
  const [availability, setAvailability] = useState(null);
  const [status, setStatus] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => onAuthStateChanged(auth, (authUser) => setUser(realUser(authUser))), []);

  useEffect(() => {
    if (!user) return undefined;
    let cancelled = false;
    getProfile(user.uid)
      .then((profile) => {
        if (cancelled) return;
        setCurrent(profile?.handle ?? null);
        setValue(profile?.handle ?? '');
      })
      .catch((error) => console.error('Could not load your profile:', error));
    return () => { cancelled = true; };
  }, [user]);

  const handle = normalizeHandle(value);
  const problem = handleProblem(handle);
  const unchanged = handle === current;

  // Live availability, debounced so typing does not fire a read per key.
  useEffect(() => {
    if (!user || problem || unchanged) {
      setAvailability(null);
      return undefined;
    }
    setAvailability('checking');
    let cancelled = false;
    const timer = setTimeout(() => {
      uidForHandle(handle)
        .then((uid) => { if (!cancelled) setAvailability(!uid || uid === user.uid ? 'free' : 'taken'); })
        .catch(() => { if (!cancelled) setAvailability(null); });
    }, 350);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [handle, problem, unchanged, user]);

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (problem || unchanged || availability === 'taken') return;
    setSaving(true);
    setStatus({ kind: 'info', text: 'Saving…' });
    try {
      const saved = await claimHandle(user, handle);
      setCurrent(saved);
      setValue(saved);
      setStatus({ kind: 'ok', text: 'Handle saved. Your stages now show it.' });
    } catch (error) {
      console.error('Could not save handle:', error);
      setStatus(error instanceof HandleTakenError
        ? { kind: 'error', text: 'Someone just took that handle. Try another.' }
        : { kind: 'error', text: 'Could not save your handle. Please try again.' });
      if (error instanceof HandleTakenError) setAvailability('taken');
    } finally {
      setSaving(false);
    }
  };

  if (user === undefined) {
    return <p className="hint"><Loader2 className="icon spin" aria-hidden="true" /> Loading…</p>;
  }

  if (!user) {
    return (
      <div className="panel">
        <h1><UserRound className="icon" aria-hidden="true" />Profile</h1>
        <p className="hint"><LogIn className="icon" aria-hidden="true" /> Sign in to choose your handle.</p>
        <div className="actions"><GoogleLogin /></div>
      </div>
    );
  }

  const fieldHint = value === ''
    ? '3–20 characters: letters, numbers, - and _.'
    : problem
      || (unchanged ? 'This is your handle.'
        : availability === 'checking' ? 'Checking…'
          : availability === 'taken' ? 'Taken. Try another.'
            : availability === 'free' ? 'Available!' : '');

  return (
    <>
      <div className="page-head">
        <h1><UserRound className="icon" aria-hidden="true" />Profile</h1>
        <p className="hint">Your Google name is never shown. Others see your handle, or your initials until you pick one.</p>
      </div>

      <div className="panel profile-panel">
        <div className="profile-id">
          <span className="avatar-fallback big" aria-hidden="true">{initialsOf(user.displayName || user.email)}</span>
          <div>
            <p className="name">{current ? `@${current}` : 'No handle yet'}</p>
            {current && (
              <p className="hint">
                <Link to={`/${current}`}>
                  txokas.com/{current} <ExternalLink className="icon" aria-hidden="true" />
                </Link>
              </p>
            )}
          </div>
        </div>

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="handle"><AtSign className="icon" aria-hidden="true" />Handle</label>
            <input
              id="handle"
              name="handle"
              type="text"
              value={value}
              onChange={(event) => { setValue(event.target.value); setStatus(null); }}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={21}
              placeholder="pello"
              aria-describedby="handle-hint"
              aria-invalid={value !== '' && (!!problem || availability === 'taken')}
            />
            <p
              id="handle-hint"
              className={`hint ${value !== '' && (problem || availability === 'taken') ? 'is-error-text' : availability === 'free' ? 'is-ok-text' : ''}`}
            >
              {fieldHint}
            </p>
            {!problem && !unchanged && <p className="hint">Your page: txokas.com/{handle}</p>}
          </div>

          <div className="actions">
            <button
              type="submit"
              className="primary"
              disabled={saving || !!problem || unchanged || availability !== 'free'}
            >
              {saving ? <Loader2 className="icon spin" aria-hidden="true" /> : <Save className="icon" aria-hidden="true" />}
              {current ? 'Change handle' : 'Save handle'}
            </button>
          </div>
        </form>

        {current && !unchanged && !problem && (
          <p className="hint">Changing it frees @{current} for anyone, and links to txokas.com/{current} stop working.</p>
        )}

        {status && (
          <p className={`status ${status.kind === 'error' ? 'is-error' : status.kind === 'ok' ? 'is-ok' : ''}`}>
            {status.kind === 'error' && <CircleAlert className="icon" aria-hidden="true" />}
            {status.kind === 'ok' && <CircleCheck className="icon" aria-hidden="true" />}
            {status.kind === 'info' && <Loader2 className="icon spin" aria-hidden="true" />}
            {status.text}
          </p>
        )}
      </div>

      <div className="panel">
        <MyStageList />
      </div>
    </>
  );
}

export default ProfilePage;
