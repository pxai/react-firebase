import React from 'react';
import { render, screen, act, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { CHANNEL, ATTEMPT } from '../../game/src/telemetry.js';
import { readAttempts } from '../../game/src/stage_io.js';

jest.mock('../firebase', () => ({ auth: { currentUser: null }, db: {}, verifyHuman: jest.fn() }));
jest.mock('firebase/firestore', () => ({
  doc: jest.fn(() => ({})),
  getDoc: jest.fn(async () => ({
    exists: () => true,
    id: 'stage-1',
    data: () => ({ name: 'Castle', mapData: '[]', userId: 'author' }),
  })),
}));
jest.mock('../Game', () => () => <div data-testid="game" />);
jest.mock('../RateStage', () => () => null);
jest.mock('../analytics', () => ({
  ...jest.requireActual('../analytics'),
  recordStageOpen: jest.fn(),
  recordStageAttempt: jest.fn(),
}));
jest.mock('../commentsApi', () => ({
  ...jest.requireActual('../commentsApi'),
  postBellComment: jest.fn(),
  listComments: jest.fn(async () => []),
}));

jest.mock('../ratingsApi', () => ({ myRating: jest.fn(async () => 0), rateStage: jest.fn() }));
const OTHER = { id: 'stage-2', mapData: JSON.stringify([{ x: 32, y: 32, name: 'brick0' }]) };
jest.mock('../stagePicker', () => ({
  ...jest.requireActual('../stagePicker'),
  latestStagesOnce: jest.fn(),
}));

import PlayPage from '../PlayPage';
import { postBellComment } from '../commentsApi';
import { rateStage } from '../ratingsApi';
import { latestStagesOnce } from '../stagePicker';
import { fireEvent, within } from '@testing-library/react';
import { useLocation } from 'react-router-dom';

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

const attempt = (completed) => act(() => {
  window.dispatchEvent(new MessageEvent('message', {
    origin: window.location.origin,
    data: { channel: CHANNEL, type: ATTEMPT, completed, durationMs: 1000 },
  }));
});

const renderPage = () => render(
  <MemoryRouter initialEntries={['/play/stage-1']}>
    <Routes><Route path="/play/:id" element={<PlayPage />} /></Routes>
    <Where />
  </MemoryRouter>
);

beforeEach(() => {
  window.localStorage.clear();
  postBellComment.mockReset();
  rateStage.mockReset();
  latestStagesOnce.mockResolvedValue([{ id: 'stage-1', mapData: OTHER.mapData }, OTHER]);
});

test('counts misses, then posts the total when the bell rings and starts again', async () => {
  postBellComment.mockResolvedValue({
    id: 'c1', userId: 'u1', authorInitials: 'AE', authorHandle: 'ane', attempts: 3, createdAt: new Date(),
  });
  renderPage();
  await screen.findByTestId('game');
  expect(screen.getByText(/Attempts:/)).toHaveTextContent('Attempts: 0');

  await attempt(false);
  await attempt(false);
  expect(screen.getByText(/Attempts:/)).toHaveTextContent('Attempts: 2');

  await attempt(true);
  expect(postBellComment).toHaveBeenCalledWith('stage-1', 3);
  expect(screen.getByText(/Attempts:/)).toHaveTextContent('Attempts: 0');
  expect(await screen.findByText(/Added to the bell ringers/)).toBeInTheDocument();
  // And it shows up in the list straight away.
  expect(await screen.findByRole('link', { name: '@ane' })).toHaveAttribute('href', '/ane');
  expect(screen.getByText('after 3 attempts')).toBeInTheDocument();
});

test('keeps counting across a reload', async () => {
  window.localStorage.setItem('txokas.attempts.stage-1', '4');
  renderPage();
  await screen.findByTestId('game');
  expect(screen.getByText(/Attempts:/)).toHaveTextContent('Attempts: 4');
  // And the game is told, to show the same number after the next miss.
  expect(readAttempts()).toBe(4);
});

test('signed out: congratulates, invites to sign in, posts nothing', async () => {
  postBellComment.mockResolvedValue(null);
  renderPage();
  await screen.findByTestId('game');
  await attempt(true);
  await waitFor(() => expect(screen.getByText(/on the first try! Sign in/)).toBeInTheDocument());
});

test('the bell opens the rating; rating moves on to another stage', async () => {
  jest.useFakeTimers();
  postBellComment.mockResolvedValue(null);
  rateStage.mockResolvedValue({ ratingSum: 4, ratingCount: 1 });
  renderPage();
  await screen.findByTestId('game');
  await attempt(false);
  await attempt(true);

  const modal = await screen.findByRole('dialog');
  expect(within(modal).getByText(/After 2 attempts/)).toBeInTheDocument();
  await act(async () => { fireEvent.click(within(modal).getByRole('radio', { name: '4 stars' })); });
  expect(rateStage).toHaveBeenCalledWith('stage-1', 4);
  await act(async () => { jest.advanceTimersByTime(1000); });
  expect(screen.getByTestId('where')).toHaveTextContent('/play/stage-2');
  jest.useRealTimers();
});

test('the dialog waits half a second, and never opens on the next stage', async () => {
  postBellComment.mockResolvedValue(null);
  renderPage();
  await screen.findByTestId('game');
  const another = await screen.findByRole('button', { name: /Another stage/ });
  jest.useFakeTimers();
  try {
    await attempt(true);
    await act(async () => { jest.advanceTimersByTime(450); });
    expect(screen.queryByRole('dialog')).toBeNull();
    await act(async () => { jest.advanceTimersByTime(100); });
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Stay on this stage/ }));
    await attempt(true);
    await act(async () => { fireEvent.click(another); });
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(screen.getByTestId('where')).toHaveTextContent('/play/stage-2');
    expect(screen.queryByRole('dialog')).toBeNull();
  } finally {
    jest.useRealTimers();
  }
});

test('skip moves on without rating; stay keeps the stage', async () => {
  postBellComment.mockResolvedValue(null);
  renderPage();
  await screen.findByTestId('game');

  await attempt(true);
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Stay on this stage/ }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByTestId('where')).toHaveTextContent('/play/stage-1');

  await attempt(true);
  fireEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: /Skip, play another/ }));
  expect(rateStage).not.toHaveBeenCalled();
  expect(screen.getByTestId('where')).toHaveTextContent('/play/stage-2');
});

test('"Another stage" jumps to a different one', async () => {
  renderPage();
  await screen.findByTestId('game');
  fireEvent.click(await screen.findByRole('button', { name: /Another stage/ }));
  expect(screen.getByTestId('where')).toHaveTextContent('/play/stage-2');
  // Exactly one game afterwards: duplicate sibling keys once left the old
  // game on the page next to the new one.
  await waitFor(() => expect(screen.getAllByTestId('game')).toHaveLength(1));
  fireEvent.click(screen.getByRole('button', { name: /Another stage/ }));
  await waitFor(() => expect(screen.getByTestId('where')).toHaveTextContent('/play/stage-1'));
  await waitFor(() => expect(screen.getAllByTestId('game')).toHaveLength(1));
});
