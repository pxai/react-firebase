import React, { useState, useEffect } from 'react';
import { Link, NavLink } from "react-router-dom";
import { Dumbbell, Sparkles, Hammer } from 'lucide-react';
import GoogleLogin from './GoogleLogin'
import { auth } from "./firebase";
import { onAuthStateChanged } from "firebase/auth";
import Logout from './Logout'
import MuteButton from './MuteButton'
import { realUser } from './authUser'
import { initialsOf } from './handles'

// Initials only, never the Google name or photo: the header is on every
// page, including screenshots people share. Links to the profile page.
function UserChip({ user }) {
  const initials = initialsOf(user.displayName || user.email);

  return (
    <Link to="/profile" className="user-chip" aria-label="Your profile" title="Your profile">
      <span className="avatar-fallback" aria-hidden="true">{initials}</span>
    </Link>
  );
}

// The three modes, as the same coloured pixel buttons the theme uses:
// Train blue, Play latest yellow, Build dark.
const navClass = (mode) => ({ isActive }) =>
  `button-link mode-nav ${mode}${isActive ? ' is-active' : ''}`;

function NavBar () {
  const [user, setUser] = useState(null)

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      // Anonymous raters are not signed in as far as the header is concerned.
      setUser(realUser(currentUser));
    });

    return () => unsubscribe();
  }, []);

  return (
    <header className="top-bar">
      <div className="top-bar-inner">
        <Link to="/" className="brand" aria-label="Txokas home">
          <span className="brand-mark" aria-hidden="true" />
          <span className="brand-name">TXOKAS</span>
        </Link>

        <nav className="nav-links" aria-label="Main">
          {/* Training is the default page, so Train is "/". */}
          <NavLink to="/" end className={navClass('train')}>
            <Dumbbell className="icon" aria-hidden="true" /><span className="nav-label">Train</span>
          </NavLink>
          <NavLink to="/stages" className={navClass('latest')}>
            <Sparkles className="icon" aria-hidden="true" /><span className="nav-label">Play latest</span>
          </NavLink>
          {/* Building works signed out; only saving needs an account. */}
          <NavLink to="/build" className={navClass('build')}>
            <Hammer className="icon" aria-hidden="true" /><span className="nav-label">Build</span>
          </NavLink>
        </nav>

        <div className="account">
          <MuteButton />
          {user
            ? <><UserChip user={user} /><Logout /></>
            : <GoogleLogin />}
        </div>
      </div>
    </header>
  )
}

export default NavBar;
