import React from 'react';
import { render, screen, fireEvent, act } from '@testing-library/react';
import MuteButton from '../MuteButton';
import { readAudioSettings, setMuted, MUTED_KEY } from '../../game/src/audio_settings.js';

beforeEach(() => window.localStorage.clear());

test('toggles the shared mute setting', () => {
  render(<MuteButton />);
  const button = screen.getByRole('button', { name: 'Mute game sound' });
  expect(button).toHaveAttribute('aria-pressed', 'false');

  fireEvent.click(button);
  expect(readAudioSettings().muted).toBe(true);
  expect(button).toHaveAttribute('aria-pressed', 'true');

  fireEvent.click(button);
  expect(readAudioSettings().muted).toBe(false);
});

test('follows a mute made inside the game', () => {
  render(<MuteButton />);
  act(() => {
    window.localStorage.setItem(MUTED_KEY, '1');
    window.dispatchEvent(new StorageEvent('storage', { key: MUTED_KEY }));
  });
  expect(screen.getByRole('button', { name: 'Mute game sound' })).toHaveAttribute('aria-pressed', 'true');
  act(() => setMuted(false));
  expect(screen.getByRole('button', { name: 'Mute game sound' })).toHaveAttribute('aria-pressed', 'false');
});
