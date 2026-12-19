// Walking routes over the grid: the shortest way between two tiles, and a warden's whole patrol loop.
import { COLS, ROWS, TILE } from './config.js';
import { centreOf } from './grid.js';

const NEIGHBOURS = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]];

export const tileOf = (x, y) => ({ col: Math.floor(x / TILE), row: Math.floor(y / TILE) });

/** The open tile nearest to (col, row): the tile itself when it can be stood on. */
export function nearestOpenTile(grid, col, row) {
  let best = { col, row };
  let bestDistance = Infinity;
  for (let r = 1; r < ROWS - 1; r += 1) {
    for (let c = 1; c < COLS - 1; c += 1) {
      if (grid.blocksSteps(c, r)) continue;
      const distance = Math.hypot(c - col, r - row);
      if (distance < bestDistance) {
        bestDistance = distance;
        best = { col: c, row: r };
      }
    }
  }
  return best;
}

/** The tile centres to walk through from one point to another (the first tile left out), or [] if there is no way. */
export function findPath(grid, fromX, fromY, toX, toY) {
  const from = tileOf(fromX, fromY);
  const wanted = tileOf(toX, toY);
  const to = grid.blocksSteps(wanted.col, wanted.row) ? nearestOpenTile(grid, wanted.col, wanted.row) : wanted;
  const startIndex = from.row * COLS + from.col;
  const goalIndex = to.row * COLS + to.col;
  if (startIndex === goalIndex) return [centreOf(to.col, to.row)];
  const cost = new Float32Array(COLS * ROWS).fill(Infinity);
  const cameFrom = new Int16Array(COLS * ROWS).fill(-1);
  const open = [startIndex];
  cost[startIndex] = 0;
  const guess = (index) => Math.hypot((index % COLS) - to.col, Math.floor(index / COLS) - to.row);
  while (open.length > 0) {
    let pick = 0;
    for (let index = 1; index < open.length; index += 1) {
      if (cost[open[index]] + guess(open[index]) < cost[open[pick]] + guess(open[pick])) pick = index;
    }
    const current = open.splice(pick, 1)[0];
    if (current === goalIndex) break;
    const col = current % COLS;
    const row = Math.floor(current / COLS);
    for (const [stepCol, stepRow, length] of NEIGHBOURS) {
      const c = col + stepCol;
      const r = row + stepRow;
      if (c < 0 || r < 0 || c >= COLS || r >= ROWS || grid.blocksSteps(c, r)) continue;
      if (stepCol !== 0 && stepRow !== 0 && (grid.blocksSteps(c, row) || grid.blocksSteps(col, r))) continue;
      const next = r * COLS + c;
      const total = cost[current] + length;
      if (total >= cost[next] - 1e-4) continue;
      if (cost[next] === Infinity) open.push(next);
      cost[next] = total;
      cameFrom[next] = current;
    }
  }
  if (cameFrom[goalIndex] === -1) return [];
  const path = [];
  for (let index = goalIndex; index !== startIndex; index = cameFrom[index]) path.push(centreOf(index % COLS, Math.floor(index / COLS)));
  return path.reverse();
}

/**
 * Join a patrol's waypoints ([col, row, seconds to wait, direction to look in degrees]) into one loop
 * of tile centres. Only waypoints carry a wait and a look.
 */
export function buildPatrol(grid, route) {
  const stops = [];
  route.forEach(([col, row, wait = 0, look = null], index) => {
    const here = centreOf(col, row);
    if (grid.blocksSteps(col, row)) throw new Error(`patrol waypoint ${col},${row} stands on something solid`);
    stops.push({ ...here, wait, look: look === null ? null : (look * Math.PI) / 180 });
    const next = route[(index + 1) % route.length];
    const there = centreOf(next[0], next[1]);
    const between = findPath(grid, here.x, here.y, there.x, there.y);
    if (between.length === 0 && route.length > 1) throw new Error(`no way from ${col},${row} to ${next[0]},${next[1]}`);
    for (const step of between.slice(0, -1)) stops.push({ ...step, wait: 0, look: null });
  });
  return stops;
}
