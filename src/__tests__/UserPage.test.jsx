import React from 'react';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { onAuthStateChanged } from 'firebase/auth';
import { deleteDoc, getDocs } from 'firebase/firestore';
import UserPage from '../UserPage';
import { uidForHandle } from '../profileApi';

jest.mock('../firebase', () => ({ db: {}, auth: {} }));
jest.mock('../profileApi', () => ({ uidForHandle: jest.fn() }));
jest.mock('firebase/auth', () => ({ onAuthStateChanged: jest.fn() }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  doc: jest.fn((db, ...path) => path.join('/')),
  getDocs: jest.fn(),
  deleteDoc: jest.fn(),
}));

const mapData = '[{"x":0,"y":0,"name":"bell"},{"x":64,"y":64,"name":"fireball"}]';
const STAGES = [
  { id: 'pub', name: 'Open castle', published: true, mapData },
  { id: 'priv', name: 'Secret castle', published: false, mapData },
];

const renderAs = async (user) => {
  onAuthStateChanged.mockImplementation((auth, callback) => { callback(user); return () => {}; });
  render(
    <MemoryRouter initialEntries={['/pello']}>
      <Routes>
        <Route path="/:handle" element={<UserPage />} />
        <Route path="/save/:id" element={<p>save form</p>} />
      </Routes>
    </MemoryRouter>
  );
  await screen.findByText('Open castle');
};

describe('UserPage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    uidForHandle.mockResolvedValue('owner');
    getDocs.mockResolvedValue({
      docs: STAGES.map(({ id, ...data }) => ({ id, data: () => data })),
    });
  });

  test.each([
    ['a signed-out visitor', null],
    ['another player', { uid: 'someone' }],
    ['an anonymous session', { uid: 'owner', isAnonymous: true }],
  ])('shows %s only published stages, without edit buttons', async (_, user) => {
    await renderAs(user);

    expect(screen.queryByText('Secret castle')).toBeNull();
    expect(screen.getByRole('button', { name: 'Play' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Edit' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull();
    expect(screen.queryByText('Edit profile')).toBeNull();
  });

  test('shows the owner every stage, and Edit opens the save form', async () => {
    await renderAs({ uid: 'owner' });

    expect(screen.getByText('Secret castle')).toBeTruthy();
    expect(screen.getByText('Not published')).toBeTruthy();
    expect(screen.getByText(/1 published stage/).textContent).toContain('1 only you can see here');

    const edit = screen.getAllByRole('button', { name: 'Edit' });
    expect(edit).toHaveLength(2);
    fireEvent.click(edit[0]);
    expect(screen.getByText('save form')).toBeTruthy();
  });

  test('deletes only after confirming', async () => {
    deleteDoc.mockResolvedValue();
    await renderAs({ uid: 'owner' });

    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    expect(deleteDoc).not.toHaveBeenCalled();
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' })));

    expect(deleteDoc).toHaveBeenCalledWith('stages/pub');
    await waitFor(() => expect(screen.queryByText('Open castle')).toBeNull());
    expect(screen.getByText('Secret castle')).toBeTruthy();
  });

  test('keeps the stage and says so when deleting fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    deleteDoc.mockRejectedValue(new Error('denied'));
    await renderAs({ uid: 'owner' });

    fireEvent.click(screen.getAllByRole('button', { name: 'Delete' })[0]);
    await act(async () => fireEvent.click(screen.getByRole('button', { name: 'Yes, delete' })));

    expect(screen.getByText('Could not delete that stage.')).toBeTruthy();
    expect(screen.getByText('Open castle')).toBeTruthy();
    console.error.mockRestore();
  });
});
