import { mergeTiles } from '../solid_tiles.js';

const grid = (...rows) => rows.map((row) => [...row].map((cell) => cell === '#'));

describe('mergeTiles', () => {
  it('joins a straight wall into one piece, in either direction', () => {
    expect(mergeTiles(grid('####'))).toEqual([{ x: 0, y: 0, w: 4, h: 1 }]);
    expect(mergeTiles(grid('.#', '.#', '.#'))).toEqual([{ x: 1, y: 0, w: 1, h: 3 }]);
    expect(mergeTiles(grid('###', '###'))).toEqual([{ x: 0, y: 0, w: 3, h: 2 }]);
  });

  it('covers every solid tile exactly once and nothing else', () => {
    const solid = grid(
      '########',
      '#...#..#',
      '#.###..#',
      '#.#..#.#',
      '########'
    );
    const covered = solid.map((row) => row.map(() => 0));
    mergeTiles(solid).forEach(({ x, y, w, h }) => {
      for (let j = y; j < y + h; j += 1) for (let i = x; i < x + w; i += 1) covered[j][i] += 1;
    });

    expect(covered).toEqual(solid.map((row) => row.map(Number)));
  });

  it('copes with an empty layer', () => {
    expect(mergeTiles([])).toEqual([]);
    expect(mergeTiles(grid('...'))).toEqual([]);
  });
});
