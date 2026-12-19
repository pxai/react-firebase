import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

jest.mock('../firebase', () => ({ auth: {}, db: {} }));
jest.mock('firebase/auth', () => ({
  onAuthStateChanged: (auth, callback) => { callback({ uid: 'u1', isAnonymous: false }); return () => {}; },
}));
jest.mock('../profileApi', () => ({
  getProfile: jest.fn(async () => null),
  refreshMyStages: jest.fn(async () => {}),
}));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(), query: jest.fn(), where: jest.fn(), deleteDoc: jest.fn(), doc: jest.fn(),
  getDocs: jest.fn(async () => ({
    docs: [
      { id: 's1', data: () => ({ name: 'Castle', mapData: '[]', thumbnail: 'data:image/png;base64,AAAA' }) },
      { id: 's2', data: () => ({ name: 'Old one', mapData: '[{"x":32,"y":32,"name":"brick0"}]' }) },
    ],
  })),
}));

import MyStageList from '../MyStageList';

test('each stage shows its thumbnail, or a drawing of the layout without one', async () => {
  render(<MemoryRouter><MyStageList /></MemoryRouter>);
  const rowOf = async (name) => (await screen.findByText(name)).closest('li');

  expect((await rowOf('Castle')).querySelector('img.stage-preview'))
    .toHaveAttribute('src', 'data:image/png;base64,AAAA');
  expect((await rowOf('Old one')).querySelector('.stage-preview .element')).toBeInTheDocument();
});
