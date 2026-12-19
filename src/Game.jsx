import React from 'react';
import { layoutFor } from '../game/src/layout.js';

// The game, in a same-origin iframe. The query string tells the game's
// bootloader which scene to start:
//
//   (none)           the fixed training stages
//   ?builder         the stage editor, empty
//   ?builder&draft   the stage editor, carrying on from the saved draft
//   ...&stage=<id>   ...which is an edit of that stored stage
//   ?play            a stored stage the site put in localStorage
const SEARCH = {
  build: '?builder',
  'build-draft': '?builder&draft',
  play: '?play',
};

export default function Game({ mode, draft = false, stageId = null }) {
  const key = mode === 'build' && draft ? 'build-draft' : mode;
  const search = (SEARCH[key] || '')
    + (key === 'build-draft' && stageId ? `&stage=${encodeURIComponent(stageId)}` : '');
  // The canvas is narrower outside the editor (no button gutters), so the
  // frame takes each mode's own proportions. --game-ratio drives the CSS.
  const { CANVAS_WIDTH, CANVAS_HEIGHT } = layoutFor({ builder: mode === 'build' });

  return (
    <div className="game-frame" style={{ '--game-ratio': CANVAS_WIDTH / CANVAS_HEIGHT }}>
      <iframe
        src={`/game/index.html${search}`}
        title="txokas game"
        width={CANVAS_WIDTH}
        height={CANVAS_HEIGHT}
      />
    </div>
  );
}
