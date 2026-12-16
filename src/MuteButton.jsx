import { useEffect, useState } from 'react';
import { Volume2, VolumeX } from 'lucide-react';
import { readAudioSettings, setMuted, onAudioSettingsChange } from '../game/src/audio_settings.js';

// The master sound switch. The game in the iframe listens to the same setting,
// so this mutes it instantly, and the speaker inside the game updates this
// button in turn. The level itself is the slider inside the game.
export default function MuteButton() {
  const [muted, setMutedState] = useState(() => readAudioSettings().muted);

  useEffect(() => onAudioSettingsChange((settings) => setMutedState(settings.muted)), []);

  const label = muted ? 'Unmute game sound' : 'Mute game sound';

  return (
    <button
      type="button"
      className={`icon-button mute-button${muted ? ' is-muted' : ''}`}
      onClick={() => setMuted(!muted)}
      // A toggle keeps one name; aria-pressed carries the state.
      aria-label="Mute game sound"
      aria-pressed={muted}
      title={label}
    >
      {muted
        ? <VolumeX className="icon" aria-hidden="true" />
        : <Volume2 className="icon" aria-hidden="true" />}
    </button>
  );
}
