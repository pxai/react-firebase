// Shared screen layout for the game and the stage editor.
//
// The stage maps are 25x25 tiles of 32px = 800x800, with a one-tile wall all
// the way around. Under the map there is always a control bar (volume, and the
// back button when playing).
//
// The EDITOR (?builder) also needs its palette and action buttons OUTSIDE the
// walls, so its canvas is wider than the map and the map is pushed right by
// one gutter. Both gutters are the same width, which keeps the map centred:
//
//   0        GUTTER                     GUTTER + MAP_WIDTH   CANVAS_WIDTH
//   |  left  |########## map ##########|  right  |
//   | gutter |# wall ............ wall #| gutter  |
//   (palette)|-------- control bar ----| (save / play / exit)
//
// Everywhere else (training, playing a stage) there are no gutters: the canvas
// is just the map plus the bar, so the stage gets the whole width, which
// matters on phones.
//
// The layout is fixed per page load: the game reads it from the iframe's query
// string. The site imports layoutFor() to size the iframe for each mode.

export const TILE = 32;

export const MAP_COLS = 25;
export const MAP_ROWS = 25;
export const MAP_WIDTH = MAP_COLS * TILE;   // 800
export const MAP_HEIGHT = MAP_ROWS * TILE;  // 800

// Width of each editor UI column. 32px icons plus breathing room.
export const BUILDER_GUTTER = 112;

// The strip under the map holding the volume control and back button.
export const CONTROL_BAR_HEIGHT = 64;

export const isBuilderPage = (search = globalThis.location?.search ?? '') =>
  new URLSearchParams(search).has('builder');

export function layoutFor({ builder = false } = {}) {
  const GUTTER = builder ? BUILDER_GUTTER : 0;

  // Where the tilemap layers are drawn. Everything placed in the world is in
  // canvas coordinates, so playfield x values already include this offset.
  const MAP_OFFSET_X = GUTTER;
  const MAP_OFFSET_Y = 0;

  const CANVAS_WIDTH = MAP_WIDTH + (GUTTER * 2);
  const CANVAS_HEIGHT = MAP_HEIGHT + CONTROL_BAR_HEIGHT;

  // The control bar, under the map (in the editor: under the map only, not
  // under the gutters).
  const CONTROL_BAR = {
    left: MAP_OFFSET_X,
    right: MAP_OFFSET_X + MAP_WIDTH,
    top: MAP_OFFSET_Y + MAP_HEIGHT,
    centerY: MAP_OFFSET_Y + MAP_HEIGHT + (CONTROL_BAR_HEIGHT / 2),
  };

  // The interior of the map: inside the wall border, where bricks may be placed.
  const PLAYFIELD = {
    left: MAP_OFFSET_X + TILE,
    right: MAP_OFFSET_X + MAP_WIDTH - TILE,
    top: MAP_OFFSET_Y + TILE,
    bottom: MAP_OFFSET_Y + MAP_HEIGHT - TILE
  };

  return {
    builder,
    GUTTER,
    MAP_OFFSET_X,
    MAP_OFFSET_Y,
    CANVAS_WIDTH,
    CANVAS_HEIGHT,
    CONTROL_BAR,
    PLAYFIELD,
    // Centre line of each editor UI column (only meaningful with gutters).
    LEFT_COLUMN_X: GUTTER / 2,
    RIGHT_COLUMN_X: CANVAS_WIDTH - (GUTTER / 2),
    // The in-game back button: top of the left gutter in the editor, the left
    // end of the control bar otherwise.
    BACK_BUTTON: builder
      ? { x: GUTTER / 2, y: 48 }
      : { x: CONTROL_BAR.left + 32, y: CONTROL_BAR.centerY },

    // Is this canvas point inside the walls, i.e. a legal place for a brick?
    isInsidePlayfield: (x, y) =>
      x >= PLAYFIELD.left && x < PLAYFIELD.right &&
      y >= PLAYFIELD.top && y < PLAYFIELD.bottom,

    // Snap a canvas coordinate to the tile grid the map is drawn on.
    snapToGrid: (x, y) => ({
      x: MAP_OFFSET_X + (Math.round((x - MAP_OFFSET_X) / TILE) * TILE),
      y: MAP_OFFSET_Y + (Math.round((y - MAP_OFFSET_Y) / TILE) * TILE)
    }),

    // Canvas coordinate -> tile index within the tilemap layer.
    toTileX: (x) => Math.floor((x - MAP_OFFSET_X) / TILE),
    toTileY: (y) => Math.floor((y - MAP_OFFSET_Y) / TILE),

    // Saved stages are stored in MAP coordinates (0,0 = the map's top-left
    // corner), not canvas coordinates. That is what lets a stage built in the
    // editor (offset GUTTER) play in a gutterless page (offset 0), and keeps
    // stored stages working if the layout ever changes. Convert on the way out
    // to storage and on the way back in.
    toMapX: (x) => x - MAP_OFFSET_X,
    toMapY: (y) => y - MAP_OFFSET_Y,
    fromMapX: (x) => x + MAP_OFFSET_X,
    fromMapY: (y) => y + MAP_OFFSET_Y,
  };
}

// The layout of THIS page: the editor's inside a ?builder iframe, gutterless
// everywhere else (including the site itself, which only uses the map-space
// helpers, where the two agree).
export const {
  GUTTER,
  MAP_OFFSET_X,
  MAP_OFFSET_Y,
  CANVAS_WIDTH,
  CANVAS_HEIGHT,
  CONTROL_BAR,
  PLAYFIELD,
  LEFT_COLUMN_X,
  RIGHT_COLUMN_X,
  BACK_BUTTON,
  isInsidePlayfield,
  snapToGrid,
  toTileX,
  toTileY,
  toMapX,
  toMapY,
  fromMapX,
  fromMapY,
} = layoutFor({ builder: isBuilderPage() });
