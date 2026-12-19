// The tile grid of one level: what each tile is, what it blocks, and circle-against-tile movement.
import { COLS, ROWS, TILE } from './config.js';

export const FLOOR = 0;
export const WALL = 1;
export const HEDGE = 2;
export const PLANTER = 3;
export const URN = 4;
export const WATER = 5;
export const FERN_BED = 6;
export const BELLS = 7;
export const LAMP_POST = 8;
export const PERCH = 9;
export const GATE = 10;

const KIND_OF = {
  '#': WALL, H: HEDGE, P: PLANTER, U: URN, w: WATER, f: FERN_BED, b: BELLS, L: LAMP_POST, O: PERCH, E: GATE,
};
const BLOCKS_SIGHT = new Set([WALL, HEDGE, PLANTER, URN, GATE]);
const BLOCKS_STEPS = new Set([WALL, HEDGE, PLANTER, URN, WATER, LAMP_POST, PERCH, GATE]);

/** The centre of a tile, in level pixels. */
export const centreOf = (col, row) => ({ x: (col + 0.5) * TILE, y: (row + 0.5) * TILE });

/** Read a level's map into tiles plus the places that matter: start, gate, orchids, lamps and perches. */
export function readGrid(level) {
  if (level.map.length !== ROWS) throw new Error(`${level.name}: ${level.map.length} rows, not ${ROWS}`);
  const kinds = new Uint8Array(COLS * ROWS);
  const places = { start: null, gates: [], orchids: [], lamps: [], perches: [] };
  level.map.forEach((line, row) => {
    if (line.length !== COLS) throw new Error(`${level.name}: row ${row} is ${line.length} wide, not ${COLS}`);
    for (let col = 0; col < COLS; col += 1) {
      const mark = line[col];
      const spot = { col, row, ...centreOf(col, row) };
      kinds[row * COLS + col] = KIND_OF[mark] ?? FLOOR;
      if (mark === 'S') places.start = spot;
      else if (mark === 'E') places.gates.push(spot);
      else if (mark === 'o') places.orchids.push(spot);
      else if (mark === 'L') places.lamps.push(spot);
      else if (mark === 'O') places.perches.push(spot);
    }
  });

  const kindAt = (col, row) => (col < 0 || row < 0 || col >= COLS || row >= ROWS ? WALL : kinds[row * COLS + col]);
  const kindAtPoint = (x, y) => kindAt(Math.floor(x / TILE), Math.floor(y / TILE));
  return {
    places,
    kindAt,
    kindAtPoint,
    blocksSight: (col, row) => BLOCKS_SIGHT.has(kindAt(col, row)),
    blocksSteps: (col, row) => BLOCKS_STEPS.has(kindAt(col, row)),
  };
}

/** Slide a circle by (dx, dy), stopping it at tiles that block steps and rounding their corners. */
export function slideCircle(grid, body, dx, dy, radius) {
  body.x += dx;
  body.y += dy;
  for (let pass = 0; pass < 2; pass += 1) {
    const firstCol = Math.floor((body.x - radius) / TILE);
    const lastCol = Math.floor((body.x + radius) / TILE);
    const firstRow = Math.floor((body.y - radius) / TILE);
    const lastRow = Math.floor((body.y + radius) / TILE);
    for (let row = firstRow; row <= lastRow; row += 1) {
      for (let col = firstCol; col <= lastCol; col += 1) {
        if (!grid.blocksSteps(col, row)) continue;
        const nearX = Math.max(col * TILE, Math.min(body.x, (col + 1) * TILE));
        const nearY = Math.max(row * TILE, Math.min(body.y, (row + 1) * TILE));
        const offX = body.x - nearX;
        const offY = body.y - nearY;
        const gap = Math.hypot(offX, offY);
        if (gap >= radius || gap === 0) continue;
        body.x = nearX + (offX / gap) * radius;
        body.y = nearY + (offY / gap) * radius;
      }
    }
  }
}
