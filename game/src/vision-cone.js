// Sight: rays through the grid, the exact shape a lantern beam makes against cover, and how much of
// Moth a watcher can see. What is drawn and what is judged both come from here, so they always agree.
import { COLS, FERN, PLAYER_RADIUS, ROWS, SUSPICION, TILE } from './config.js';

const TURN = Math.PI * 2;

/** The signed difference between two angles, between -PI and PI. */
export function angleBetween(from, to) {
  return ((((to - from + Math.PI) % TURN) + TURN) % TURN) - Math.PI;
}

/** How far a ray from (x, y) travels before cover stops it, at most `range`. */
export function castRay(grid, x, y, angle, range) {
  const dirX = Math.cos(angle);
  const dirY = Math.sin(angle);
  let col = Math.floor(x / TILE);
  let row = Math.floor(y / TILE);
  const stepCol = dirX > 0 ? 1 : -1;
  const stepRow = dirY > 0 ? 1 : -1;
  const acrossCol = dirX === 0 ? Infinity : TILE / Math.abs(dirX);
  const acrossRow = dirY === 0 ? Infinity : TILE / Math.abs(dirY);
  let nextCol = dirX === 0 ? Infinity : ((dirX > 0 ? (col + 1) * TILE - x : x - col * TILE) / Math.abs(dirX));
  let nextRow = dirY === 0 ? Infinity : ((dirY > 0 ? (row + 1) * TILE - y : y - row * TILE) / Math.abs(dirY));
  let travelled = 0;
  while (travelled < range) {
    if (nextCol < nextRow) {
      travelled = nextCol;
      nextCol += acrossCol;
      col += stepCol;
    } else {
      travelled = nextRow;
      nextRow += acrossRow;
      row += stepRow;
    }
    if (travelled >= range) return range;
    if (grid.blocksSight(col, row)) return travelled;
  }
  return range;
}

export function lineIsClear(grid, x0, y0, x1, y1) {
  const distance = Math.hypot(x1 - x0, y1 - y0);
  return castRay(grid, x0, y0, Math.atan2(y1 - y0, x1 - x0), distance) >= distance - 0.01;
}

/** The angles worth a ray: an even fan, plus either side of every cover corner in reach, so edges stay sharp. */
function rayAngles(grid, x, y, facing, halfAngle, range) {
  const offsets = [];
  const fan = Math.max(10, Math.ceil(halfAngle * 22));
  for (let index = 0; index <= fan; index += 1) offsets.push(-halfAngle + (2 * halfAngle * index) / fan);
  const firstCol = Math.max(0, Math.floor((x - range) / TILE));
  const lastCol = Math.min(COLS, Math.ceil((x + range) / TILE));
  const firstRow = Math.max(0, Math.floor((y - range) / TILE));
  const lastRow = Math.min(ROWS, Math.ceil((y + range) / TILE));
  for (let row = firstRow; row <= lastRow; row += 1) {
    for (let col = firstCol; col <= lastCol; col += 1) {
      const around = Number(grid.blocksSight(col, row)) + Number(grid.blocksSight(col - 1, row))
        + Number(grid.blocksSight(col, row - 1)) + Number(grid.blocksSight(col - 1, row - 1));
      if (around === 0 || around === 4) continue;
      const toX = col * TILE - x;
      const toY = row * TILE - y;
      if (toX * toX + toY * toY > range * range) continue;
      const offset = angleBetween(facing, Math.atan2(toY, toX));
      if (Math.abs(offset) >= halfAngle) continue;
      offsets.push(offset - 0.0006, offset + 0.0006);
    }
  }
  return offsets.sort((a, b) => a - b);
}

/**
 * The outline of what light from (x, y) reaches, as a flat list of x, y pairs. `spill` pushes the
 * edge that far into the cover it strikes, so a lamp lights the face of a hedge and not only the floor.
 */
export function traceBeam(grid, x, y, facing, halfAngle, range, spill = 0) {
  const points = [];
  for (const offset of rayAngles(grid, x, y, facing, halfAngle, range)) {
    const angle = facing + offset;
    const reach = castRay(grid, x, y, angle, range);
    const length = reach < range ? reach + spill : reach;
    points.push(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
  }
  return points;
}

/** The share of Moth (0, 1/3, 2/3 or 1) a watcher has in its beam: the middle and each shoulder are tested. */
export function exposureTo(grid, watcher, sight, moth) {
  const toX = moth.x - watcher.x;
  const toY = moth.y - watcher.y;
  const distance = Math.hypot(toX, toY);
  if (distance > sight.range + PLAYER_RADIUS) return 0;
  if (moth.inFerns) {
    const reach = watcher.mode === 'chase' ? FERN.chaseReach : FERN.touch;
    if (distance > reach) return 0;
  }
  if (distance < SUSPICION.peripheral && lineIsClear(grid, watcher.x, watcher.y, moth.x, moth.y)) return 1;
  const sideX = (-toY / distance) * (PLAYER_RADIUS - 2);
  const sideY = (toX / distance) * (PLAYER_RADIUS - 2);
  let seen = 0;
  for (let side = -1; side <= 1; side += 1) {
    const x = moth.x + sideX * side;
    const y = moth.y + sideY * side;
    const angle = Math.atan2(y - watcher.y, x - watcher.x);
    if (Math.abs(angleBetween(watcher.facing, angle)) > sight.halfAngle) continue;
    if (Math.hypot(x - watcher.x, y - watcher.y) > sight.range) continue;
    if (lineIsClear(grid, watcher.x, watcher.y, x, y)) seen += 1;
  }
  return seen / 3;
}
