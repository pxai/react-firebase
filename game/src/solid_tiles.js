// Solid bodies for a layer of flush tiles.
//
// convertTilemapLayer() gives every tile its own 32x32 body. Two flush tiles
// then have a hidden corner between them, and Matter lets the ball collide with
// it: rolling along or bouncing off a perfectly flat wall, the ball would shoot
// off at a random angle wherever it happened to meet a joint. Joining flush
// tiles into bigger rectangles removes those joints.
import { TILE } from './layout.js';

// `solid` is rows of booleans. Returns rectangles in tiles, { x, y, w, h },
// that cover every solid tile exactly once. Greedy, longest side first, so
// straight walls come out whole in either direction.
export const mergeTiles = (solid) => {
  const free = solid.map((row) => row.map(Boolean));
  const rectangles = [];

  const run = (x, y, dx, dy) => {
    let length = 0;
    while (free[y + (dy * length)]?.[x + (dx * length)]) length += 1;
    return length;
  };

  free.forEach((row, y) => row.forEach((_, x) => {
    if (!free[y][x]) return;

    const across = run(x, y, 1, 0);
    const down = run(x, y, 0, 1);
    const wide = across >= down;
    let w = wide ? across : 1;
    let h = wide ? 1 : down;

    // Thicken the run while the next row (or column) is just as long.
    if (wide) while (run(x, y + h, 1, 0) >= w) h += 1;
    else while (run(x + w, y, 0, 1) >= h) w += 1;

    for (let j = 0; j < h; j += 1) {
      for (let i = 0; i < w; i += 1) free[y + j][x + i] = false;
    }
    rectangles.push({ x, y, w, h });
  }));

  return rectangles;
};

const isSpike = (tile) => !!tile.properties?.isDamage;

// Call once, after every tile is in place. Spikes keep a body of their own, to
// be recognised when hit: some fixed stages have them on the solid layer.
export const addSolidTiles = (scene, layer) => {
  const { TileBody } = Phaser.Physics.Matter;
  const rows = layer.layer.data;
  const { world } = scene.matter;

  world.convertTiles(rows.flat().filter((tile) => tile.collides && isSpike(tile)));

  mergeTiles(rows.map((row) => row.map((tile) => tile.collides && !isSpike(tile))))
    .forEach(({ x, y, w, h }) => {
      const body = scene.matter.bodies.rectangle(
        layer.x + ((x + (w / 2)) * TILE),
        layer.y + ((y + (h / 2)) * TILE),
        w * TILE,
        h * TILE,
        { isStatic: true }
      );
      // Phaser and the collision plugin expect a tile behind the body; the
      // first one stands for the whole wall. This also adds it to the world.
      new TileBody(world, rows[y][x], { body });
    });
};
