import { pickRandomStage } from '../stagePicker';

jest.mock('../firebase', () => ({ db: {} }));

const stage = (id, mapData = JSON.stringify([{ x: 32, y: 32, name: 'brick0' }])) => ({ id, mapData });

test('never picks the stage being played, nor an empty one', () => {
  const stages = [stage('a'), stage('b'), stage('empty', '[]')];
  for (const r of [0, 0.3, 0.6, 0.99]) {
    expect(pickRandomStage(stages, 'a', () => r).id).toBe('b');
  }
});

test('spreads over every candidate', () => {
  const stages = [stage('a'), stage('b'), stage('c')];
  expect(pickRandomStage(stages, null, () => 0).id).toBe('a');
  expect(pickRandomStage(stages, null, () => 0.5).id).toBe('b');
  expect(pickRandomStage(stages, null, () => 0.99).id).toBe('c');
});

test('null when there is nowhere else to go', () => {
  expect(pickRandomStage([stage('a')], 'a')).toBeNull();
  expect(pickRandomStage([], null)).toBeNull();
});
