import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { getDocs } from 'firebase/firestore';
import { uidForHandle } from '../profileApi';
import StageBySlugPage from '../StageBySlugPage';

jest.mock('../firebase', () => ({ db: {} }));
jest.mock('../profileApi', () => ({ uidForHandle: jest.fn() }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(), getDocs: jest.fn(), query: jest.fn(), where: jest.fn(),
}));
jest.mock('../PlayPage', () => ({ stageId }) => <p>playing {stageId}</p>);

const renderAt = (path) => render(
  <MemoryRouter initialEntries={[path]}>
    <Routes><Route path="/:handle/stage/:slug" element={<StageBySlugPage />} /></Routes>
  </MemoryRouter>
);

beforeEach(() => {
  uidForHandle.mockResolvedValue('u1');
  getDocs.mockResolvedValue({ docs: [
    { id: 'a', data: () => ({ name: 'Bat Patrol' }) },
    { id: 'b', data: () => ({ name: 'Renamed', slug: 'castle' }) },
  ] });
});

test('plays the stage the address names', async () => {
  renderAt('/Pello/stage/bat-patrol');
  expect(await screen.findByText('playing a')).toBeInTheDocument();
  expect(uidForHandle).toHaveBeenCalledWith('pello');
});

test('a stored slug outlives a rename', async () => {
  renderAt('/pello/stage/castle');
  expect(await screen.findByText('playing b')).toBeInTheDocument();
});

test('says so when there is no such stage or player', async () => {
  renderAt('/pello/stage/nope');
  expect(await screen.findByText(/no stage called “nope” by pello/)).toBeInTheDocument();

  uidForHandle.mockResolvedValue(null);
  renderAt('/ghost/stage/x');
  expect(await screen.findByText(/by ghost/)).toBeInTheDocument();
});
