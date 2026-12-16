import React from 'react';
import { Link } from 'react-router-dom';
import { initialsOf } from './handles';

// How a stage's author appears in public: their handle, linking to their page,
// or just initials if they have not picked one. Never the Google name.
// Legacy stages without authorInitials still hold userName, so initials are
// derived from it here (the name itself is never rendered).
function AuthorLabel({ stage }) {
  if (stage.authorHandle) {
    return <Link className="author" to={`/${stage.authorHandle}`}>@{stage.authorHandle}</Link>;
  }
  if (!stage.authorInitials && !stage.userName) return null;
  return <span className="author">{stage.authorInitials || initialsOf(stage.userName)}</span>;
}

export default AuthorLabel;
