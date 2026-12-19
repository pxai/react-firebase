import React from 'react';
import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { addDoc, getDocs, updateDoc } from 'firebase/firestore';
import AddStageForm from '../AddStageForm';
import { DRAFT_KEY, draftFor } from '../../game/src/stage_io.js';

jest.mock('../firebase', () => ({
  db: {}, auth: { currentUser: { uid: 'me' } }, verifyHuman: jest.fn(),
}));
jest.mock('../profileApi', () => ({ authorFields: () => ({}), getProfile: jest.fn() }));
jest.mock('../stageImage', () => ({ thumbnailFor: jest.fn() }));
jest.mock('firebase/firestore', () => ({
  collection: jest.fn(),
  addDoc: jest.fn(),
  doc: jest.fn((db, ...path) => path.join('/')),
  updateDoc: jest.fn(),
  getDocs: jest.fn(),
  query: jest.fn(),
  where: jest.fn(),
  serverTimestamp: jest.fn(),
}));

const stage = { id: 'one', name: 'Castle', description: '', userId: 'me', published: true, mapData: '[]' };
const Where = () => {
  const { pathname, search, state } = useLocation();
  return <><p data-testid="where">{pathname + search}</p><p>{state?.notice}</p></>;
};
const renderForm = (props) => render(
  <MemoryRouter initialEntries={['/start']}><AddStageForm mapData="[1]" {...props} /><Where /></MemoryRouter>
);
const press = (name) => act(async () => fireEvent.click(screen.getByRole('button', { name })));

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  addDoc.mockResolvedValue({ id: 'two' });
  getDocs.mockResolvedValue({ docs: [] });
});

test('Update stage replaces the stored one, layout included', async () => {
  const onSaved = jest.fn();
  renderForm({ stage, onSaved });
  await press('Update stage');

  expect(addDoc).not.toHaveBeenCalled();
  expect(updateDoc).toHaveBeenCalledWith('stages/one', expect.objectContaining({ name: 'Castle', mapData: '[1]', published: true }));
  expect(onSaved).toHaveBeenCalledWith({ name: 'Castle', mapData: '[1]' });
});

test('Save as a new stage leaves the original alone and opens the unpublished copy', async () => {
  renderForm({ stage });
  await press('Save as a new stage');

  expect(updateDoc).not.toHaveBeenCalled();
  expect(addDoc.mock.calls[0][1]).toMatchObject({ name: 'Castle (copy)', mapData: '[1]', published: false });
  expect(screen.getByTestId('where').textContent).toBe('/save/two');
  expect(screen.getByText(/“Castle” was not changed/)).toBeInTheDocument();
});

test('a copy keeps a name the author changed', async () => {
  renderForm({ stage });
  fireEvent.change(screen.getByLabelText(/stage name/i), { target: { value: 'Tower' } });
  await press('Save as a new stage');

  expect(addDoc.mock.calls[0][1].name).toBe('Tower');
});

test('a new stage has only one way to save, then moves on to editing it', async () => {
  renderForm({});
  expect(screen.queryByRole('button', { name: 'Save as a new stage' })).toBeNull();
  fireEvent.change(screen.getByLabelText(/stage name/i), { target: { value: 'Tower' } });
  await press('Save stage');

  expect(addDoc.mock.calls[0][1]).toMatchObject({ name: 'Tower', published: false });
  expect(screen.getByTestId('where').textContent).toBe('/save/two');
  // Back in the editor, saving again updates this stage.
  expect(window.localStorage.getItem('txokas:draftStage')).toBe('two');
});

test('opening the editor remembers which stage is being edited', async () => {
  renderForm({ stage });
  await press('Open in the editor');

  expect(screen.getByTestId('where').textContent).toBe('/build?continue=1&stage=one');
  expect(window.localStorage.getItem(DRAFT_KEY)).toBe('[1]');
  expect(draftFor('one')).toBe('[1]');
});

describe('stage addresses', () => {
  const docs = (...stages) => ({ docs: stages.map(({ id, ...data }) => ({ id, data: () => data })) });

  test('a new stage gets a slug unique among the author\'s stages', async () => {
    getDocs.mockResolvedValue(docs({ id: 'a', name: 'Tower' }, { id: 'b', slug: 'tower-2' }));
    renderForm({});
    fireEvent.change(screen.getByLabelText(/stage name/i), { target: { value: 'Tower' } });
    await press('Save stage');

    expect(addDoc.mock.calls[0][1].slug).toBe('tower-3');
  });

  test('a rename keeps the slug, so shared links keep working', async () => {
    renderForm({ stage: { ...stage, slug: 'castle' } });
    fireEvent.change(screen.getByLabelText(/stage name/i), { target: { value: 'Keep' } });
    await press('Update stage');

    expect(updateDoc.mock.calls[0][1].slug).toBe('castle');
    expect(getDocs).not.toHaveBeenCalled();
  });

  test('an older stage gets the slug it was already reachable at', async () => {
    getDocs.mockResolvedValue(docs(stage));
    renderForm({ stage });
    fireEvent.change(screen.getByLabelText(/stage name/i), { target: { value: 'Keep' } });
    await press('Update stage');

    expect(updateDoc.mock.calls[0][1].slug).toBe('castle');
  });
});
