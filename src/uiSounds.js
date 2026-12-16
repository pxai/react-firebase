// Soft toy-brick clicks for the site's buttons, synthesised with Web Audio (no
// sound files to load).
//
// One "press" is a plastic tock followed, a few dozen milliseconds later, by a
// quieter snap, the way two bricks click together. Sometimes a third tiny
// rattle. Pitch, timing, brightness and loudness are randomised on every press
// so repeated clicks never sound mechanical.
//
// Follows the shared sound setting (game/src/audio_settings.js): silent when
// muted, and scaled by the volume slider in the game.
import { readAudioSettings } from '../game/src/audio_settings.js';

// Overall loudness before the player's volume: these are UI sounds, kept well
// under the game's.
const MASTER = 0.22;

const between = (rand, min, max) => min + (rand() * (max - min));

// The random part, kept pure so it can be tested without Web Audio.
export function brickClickParams(rand = Math.random) {
  const basePitch = between(rand, 650, 1150);
  const baseNoise = between(rand, 2200, 3800);

  const clicks = [{
    delay: 0,
    pitch: basePitch,
    noiseFreq: baseNoise,
    q: between(rand, 3, 7),
    level: 1,
    decay: between(rand, 0.045, 0.075),
  }];

  // The snap: a little later, a little higher, quieter.
  clicks.push({
    delay: between(rand, 0.018, 0.045),
    pitch: basePitch * between(rand, 1.08, 1.35),
    noiseFreq: baseNoise * between(rand, 1.05, 1.3),
    q: between(rand, 4, 9),
    level: between(rand, 0.45, 0.75),
    decay: between(rand, 0.03, 0.05),
  });

  // Now and then a faint rattle, as if the brick settled.
  if (rand() < 0.3) {
    clicks.push({
      delay: clicks[1].delay + between(rand, 0.02, 0.04),
      pitch: basePitch * between(rand, 1.2, 1.6),
      noiseFreq: baseNoise * between(rand, 1.2, 1.5),
      q: between(rand, 5, 10),
      level: between(rand, 0.15, 0.3),
      decay: between(rand, 0.02, 0.035),
    });
  }

  return { clicks, gain: MASTER * between(rand, 0.8, 1) };
}

let context = null;
let noise = null;

// Created on the first click, which is a user gesture, so browsers allow it.
function audio() {
  if (context) return context;
  const AudioContext = window.AudioContext || window.webkitAudioContext;
  if (!AudioContext) return null;
  context = new AudioContext();

  noise = context.createBuffer(1, Math.floor(context.sampleRate * 0.1), context.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2) - 1;
  return context;
}

function scheduleClick(ctx, out, start, { pitch, noiseFreq, q, level, decay }) {
  // The plastic "tick": a burst of band-passed noise.
  const hiss = ctx.createBufferSource();
  hiss.buffer = noise;
  hiss.playbackRate.value = between(Math.random, 0.9, 1.1);
  const band = ctx.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = noiseFreq;
  band.Q.value = q;
  const hissGain = ctx.createGain();
  hissGain.gain.setValueAtTime(0.0001, start);
  hissGain.gain.exponentialRampToValueAtTime(0.6 * level, start + 0.002);
  hissGain.gain.exponentialRampToValueAtTime(0.0001, start + (decay * 0.5));
  hiss.connect(band).connect(hissGain).connect(out);
  hiss.start(start);
  hiss.stop(start + decay);

  // The hollow "tock" of the brick's body: a short falling triangle tone.
  const tone = ctx.createOscillator();
  tone.type = 'triangle';
  tone.frequency.setValueAtTime(pitch, start);
  tone.frequency.exponentialRampToValueAtTime(pitch * 0.7, start + decay);
  const toneGain = ctx.createGain();
  toneGain.gain.setValueAtTime(0.0001, start);
  toneGain.gain.exponentialRampToValueAtTime(level, start + 0.003);
  toneGain.gain.exponentialRampToValueAtTime(0.0001, start + decay);
  tone.connect(toneGain).connect(out);
  tone.start(start);
  tone.stop(start + decay + 0.01);
}

export function playBrickClick() {
  const { muted, volume } = readAudioSettings();
  if (muted || volume <= 0) return;

  try {
    const ctx = audio();
    if (!ctx) return;
    if (ctx.state === 'suspended') ctx.resume();

    const { clicks, gain } = brickClickParams();
    const now = ctx.currentTime + 0.005;

    // Through a gentle low-pass, so it stays soft rather than clacky.
    const soft = ctx.createBiquadFilter();
    soft.type = 'lowpass';
    soft.frequency.value = 5000;
    const out = ctx.createGain();
    out.gain.value = gain * volume;
    soft.connect(out).connect(ctx.destination);

    clicks.forEach((click) => scheduleClick(ctx, soft, now + click.delay, click));
  } catch {
    // Sound is decoration: never let it break a click.
  }
}

// What counts as a "page button": real buttons, and links styled as one.
export const BUTTON_SELECTOR = 'button, .button-link, [role="button"]';

// One delegated listener for the whole page. Returns the cleanup function.
export function installButtonSounds(root = document) {
  const onClick = (event) => {
    const target = event.target instanceof Element ? event.target.closest(BUTTON_SELECTOR) : null;
    if (!target || target.getAttribute('aria-disabled') === 'true') return;
    playBrickClick();
  };
  root.addEventListener('click', onClick);
  return () => root.removeEventListener('click', onClick);
}
