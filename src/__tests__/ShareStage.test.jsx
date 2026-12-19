import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import ShareStage, { ShareMenu, shareTargets, shareUrl } from '../ShareStage';

const stage = { id: 'abc', name: 'Bat Patrol', authorHandle: 'pello' };

test('shares the readable address', () => {
  expect(shareUrl(stage, 'https://txokas.com')).toBe('https://txokas.com/pello/stage/bat-patrol');
  expect(shareUrl({ id: 'abc', name: 'x' }, 'https://txokas.com')).toBe('https://txokas.com/play/abc');
});

test('each site gets the link, encoded', () => {
  const targets = shareTargets('https://txokas.com/pello/stage/a', 'Ring it & win');
  for (const { href } of targets) expect(href).toContain(encodeURIComponent('https://txokas.com/pello/stage/a'));
  expect(targets.map(({ name }) => name)).toEqual(['X', 'Facebook', 'WhatsApp']);
});

test('copies the link', async () => {
  const writeText = jest.fn().mockResolvedValue();
  Object.assign(navigator, { clipboard: { writeText } });
  render(<ShareStage stage={stage} />);

  await act(async () => fireEvent.click(screen.getByRole('button', { name: /copy link/i })));

  expect(writeText).toHaveBeenCalledWith(`${window.location.origin}/pello/stage/bat-patrol`);
  expect(screen.getByRole('button', { name: /copied/i })).toBeInTheDocument();
});

test('offers the phone\'s share sheet only where there is one', () => {
  const { unmount } = render(<ShareStage stage={stage} />);
  expect(screen.queryByRole('button', { name: 'Share…' })).toBeNull();
  unmount();

  navigator.share = jest.fn().mockResolvedValue();
  render(<ShareStage stage={stage} />);
  fireEvent.click(screen.getByRole('button', { name: 'Share…' }));
  expect(navigator.share).toHaveBeenCalledWith(expect.objectContaining({ title: 'Bat Patrol' }));
  delete navigator.share;
});

describe('the small share button', () => {
  test('opens the options, and closes on Escape or a click elsewhere', () => {
    render(<><ShareMenu stage={stage} /><p>elsewhere</p></>);
    const toggle = screen.getByRole('button', { name: 'Share this stage' });
    expect(screen.queryByRole('group', { name: 'Share options' })).toBeNull();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('link', { name: 'WhatsApp' })).toBeInTheDocument();

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Share options' })).toBeNull();

    fireEvent.click(toggle);
    fireEvent.pointerDown(screen.getByText('elsewhere'));
    expect(screen.queryByRole('group', { name: 'Share options' })).toBeNull();
  });

  test('closes after picking a site', () => {
    render(<ShareMenu stage={stage} />);
    fireEvent.click(screen.getByRole('button', { name: 'Share this stage' }));
    fireEvent.click(screen.getByRole('link', { name: 'X' }));
    expect(screen.queryByRole('group', { name: 'Share options' })).toBeNull();
  });
});
