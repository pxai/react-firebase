import React from 'react';
import { Dumbbell } from 'lucide-react';
import './App.css'
import MyStagesList from './MyStageList';
import Game from './Game';

// The default page is training: the fixed, hand-made stages that ship with the
// game (no mode = the game boots into them, see Game.jsx). Play latest and
// Build are the other two buttons in the header.
function HomePage() {
  return (
    <>
      <div className="page-head">
        <h1><Dumbbell className="icon" aria-hidden="true" />Train</h1>
        <p className="hint">The original stages. Learn to hit the bell.</p>
      </div>

      <Game />

      <div className="panel">
        <MyStagesList />
      </div>
    </>
  )
}

export default HomePage
