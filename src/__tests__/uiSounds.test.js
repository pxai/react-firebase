import { brickClickParams, installButtonSounds } from '../uiSounds';
import { setMuted } from '../../game/src/audio_settings.js';

// A seeded generator, so variations are reproducible.
const seeded = (seed) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

describe('brickClickParams', () => {
  test('a tock then a quieter, later, higher snap', () => {
    for (let s = 1; s < 50; s++) {
      const { clicks, gain } = brickClickParams(seeded(s));
      expect(clicks.length).toBeGreaterThanOrEqual(2);
      expect(clicks.length).toBeLessThanOrEqual(3);
      const [tock, snap] = clicks;
      expect(tock.delay).toBe(0);
      expect(snap.delay).toBeGreaterThan(0);
      expect(snap.level).toBeLessThan(tock.level);
      expect(snap.pitch).toBeGreaterThan(tock.pitch);
      expect(gain).toBeGreaterThan(0);
      expect(gain).toBeLessThan(0.3);
    }
  });

  test('varies from press to press', () => {
    const pitches = new Set(Array.from({ length: 10 }, (_, i) => brickClickParams(seeded(i + 1)).clicks[0].pitch));
    expect(pitches.size).toBe(10);
  });

  test('sometimes adds a rattle, sometimes not', () => {
    const counts = new Set(Array.from({ length: 50 }, (_, i) => brickClickParams(seeded(i + 1)).clicks.length));
    expect(counts).toEqual(new Set([2, 3]));
  });
});

describe('installButtonSounds', () => {
  beforeEach(() => {
    window.localStorage.clear();
    // Just enough of Web Audio to count plays.
    const node = () => ({ connect: (n) => n || node(), start() {}, stop() {}, frequency: param(), Q: param(), gain: param(), playbackRate: param() });
    function param() { return { value: 0, setValueAtTime() {}, exponentialRampToValueAtTime() {} }; }
    window.AudioContext = class {
      constructor() { this.sampleRate = 8000; this.currentTime = 0; this.state = 'running'; this.destination = node(); }
      createBuffer(_c, length) { return { getChannelData: () => new Float32Array(length) }; }
      createBufferSource() { return node(); }
      createBiquadFilter() { return node(); }
      createGain() { return node(); }
      createOscillator() { return node(); }
    };
  });

  test('plays for buttons and button links, not for plain clicks, and never when muted', () => {
    document.body.innerHTML = '<button id="b">Go</button><a class="button-link" id="l"><span id="inner">x</span></a><p id="p">text</p>';
    const stop = installButtonSounds();
    const playSpy = jest.spyOn(window.AudioContext.prototype, 'createOscillator');

    document.getElementById('p').click();
    expect(playSpy).not.toHaveBeenCalled();

    document.getElementById('b').click();
    const afterButton = playSpy.mock.calls.length;
    expect(afterButton).toBeGreaterThanOrEqual(2);

    document.getElementById('inner').click();
    expect(playSpy.mock.calls.length).toBeGreaterThan(afterButton);

    setMuted(true);
    const beforeMuted = playSpy.mock.calls.length;
    document.getElementById('b').click();
    expect(playSpy.mock.calls.length).toBe(beforeMuted);

    stop();
  });
});
