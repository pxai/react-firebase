/**
 * @jest-environment jsdom
 */
import {
  readAudioSettings,
  setMuted,
  setVolume,
  clampVolume,
  onAudioSettingsChange,
  DEFAULT_VOLUME,
  MUTED_KEY,
  VOLUME_KEY,
} from '../audio_settings.js';

beforeEach(() => window.localStorage.clear());

describe('audio settings', () => {
  it('defaults to sound on at the default level', () => {
    expect(readAudioSettings()).toEqual({ muted: false, volume: DEFAULT_VOLUME });
  });

  it('keeps mute and volume independent', () => {
    setVolume(0.4);
    setMuted(true);
    expect(readAudioSettings()).toEqual({ muted: true, volume: 0.4 });
    setMuted(false);
    expect(readAudioSettings()).toEqual({ muted: false, volume: 0.4 });
  });

  it('clamps the volume and survives junk in storage', () => {
    expect(clampVolume(3)).toBe(1);
    expect(clampVolume(-1)).toBe(0);
    window.localStorage.setItem(VOLUME_KEY, 'loud');
    expect(readAudioSettings().volume).toBe(DEFAULT_VOLUME);
  });

  it('tells listeners in this document about changes', () => {
    const listener = jest.fn();
    const stop = onAudioSettingsChange(listener);
    setMuted(true);
    expect(listener).toHaveBeenLastCalledWith({ muted: true, volume: DEFAULT_VOLUME });
    stop();
    setMuted(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('picks up changes made in the other document (site <-> game iframe)', () => {
    const listener = jest.fn();
    const stop = onAudioSettingsChange(listener);
    window.localStorage.setItem(MUTED_KEY, '1');
    window.dispatchEvent(new StorageEvent('storage', { key: MUTED_KEY }));
    window.dispatchEvent(new StorageEvent('storage', { key: 'unrelated' }));
    expect(listener).toHaveBeenCalledTimes(1);
    expect(listener).toHaveBeenCalledWith({ muted: true, volume: DEFAULT_VOLUME });
    stop();
  });
});
