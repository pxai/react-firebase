import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { getDoc } from 'firebase/firestore';
import BuildPage from '../BuildPage';
import { DRAFT_KEY, draftFor, draftStageId, tagDraft } from '../../game/src/stage_io.js';

jest.mock('../firebase', () => ({ db: {}, auth: {} }));
jest.mock('firebase/firestore', () => ({ doc: jest.fn(), getDoc: jest.fn() }));
jest.mock('../MyStageList', () => () => null);

const renderAt = (path) => render(<MemoryRouter initialEntries={[path]}><BuildPage /></MemoryRouter>);
const gameSrc = () => screen.getByTitle('txokas game').getAttribute('src');

beforeEach(() => {
  jest.clearAllMocks();
  window.localStorage.clear();
  getDoc.mockResolvedValue({ exists: () => true, data: () => ({ name: 'Castle', mapData: '[1]' }) });
});

test('a new stage says nothing about editing', () => {
  renderAt('/build');
  expect(screen.getByRole('heading', { name: 'Build a stage' })).toBeInTheDocument();
  expect(gameSrc()).toBe('/game/index.html?builder');
  expect(getDoc).not.toHaveBeenCalled();
});

test('names the stored stage being edited and tells the game its id', async () => {
  window.localStorage.setItem(DRAFT_KEY, '[2]');
  tagDraft('one');
  renderAt('/build?continue=1&stage=one');

  expect(await screen.findByRole('heading', { name: 'Editing “Castle”' })).toBeInTheDocument();
  expect(gameSrc()).toBe('/game/index.html?builder&draft&stage=one');
  expect(draftFor('one')).toBe('[2]');
});

test("starts from the stored layout when the draft is another stage's", async () => {
  window.localStorage.setItem(DRAFT_KEY, '[2]');
  tagDraft('other');
  renderAt('/build?continue=1&stage=one');

  await screen.findByRole('heading', { name: 'Editing “Castle”' });
  expect(draftFor('one')).toBe('[1]');
});

test('does not open the editor on a stage that is gone', async () => {
  getDoc.mockResolvedValue({ exists: () => false });
  renderAt('/build?continue=1&stage=one');

  expect(await screen.findByText('That stage no longer exists.')).toBeInTheDocument();
  expect(screen.queryByTitle('txokas game')).toBeNull();
});

test('building from scratch unlinks the draft from any stored stage', () => {
  tagDraft('one');
  renderAt('/build');
  expect(draftStageId()).toBeNull();
});
