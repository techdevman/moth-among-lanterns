// A patient thief in code: it watches the patrols ahead of time and plans a way to every orchid and out
// that no beam crosses. The game uses it for the firefly hint and the title's demonstration, the
// screenshots are staged with it, and tools/verify-levels.mjs uses it to prove each garden is fair.
import { COLS, ROWS, STEP, WATCHERS } from './config.js';
import { BELLS, centreOf, FERN_BED } from './grid.js';
import { stepWatcher } from './guard-brain.js';
import { tileOf } from './pathfinding.js';
import { exposureTo } from './vision-cone.js';
import { createWorld } from './world.js';

/** One planning beat: long enough to walk one tile. Creeping a tile takes two. */
export const BEAT_FRAMES = 24;
const SAMPLES = 3;
/** A footstep is heard inside KEEP_AWAY; standing still, Moth only has to stay outside KEEP_STILL. */
const KEEP_AWAY = 84;
const KEEP_STILL = 52;
const HEARD = 1;
const SEEN = 2;
const MOVES = [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]];

/** For every beat, which tiles some watcher would see or hear Moth on, if nobody has been disturbed. */
function forecastDanger(level, beats) {
  const world = createWorld(level);
  world.state.moth.x = -9000;
  world.state.moth.y = -9000;
  const open = [];
  for (let index = 0; index < COLS * ROWS; index += 1) {
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    if (!world.grid.blocksSteps(col, row)) open.push({ index, ...centreOf(col, row), inFerns: world.grid.kindAt(col, row) === FERN_BED });
  }
  const danger = [];
  for (let beat = 0; beat < beats; beat += 1) {
    const unsafe = new Uint8Array(COLS * ROWS);
    for (let frame = 0; frame < BEAT_FRAMES; frame += 1) {
      if (frame % (BEAT_FRAMES / SAMPLES) === 0) {
        for (const watcher of world.state.watchers) {
          const sight = WATCHERS[watcher.kind];
          const wide = { range: sight.range + 10, halfAngle: 0 };
          for (const tile of open) {
            if (unsafe[tile.index] === SEEN) continue;
            const near = Math.hypot(tile.x - watcher.x, tile.y - watcher.y);
            // Moth is between tile centres half the time, which is a wide angle close to a watcher.
            wide.halfAngle = sight.halfAngle + 0.06 + 24 / Math.max(24, near);
            const walker = watcher.kind !== 'owl';
            if (walker && near < KEEP_STILL) unsafe[tile.index] = SEEN;
            else if (near < wide.range + 12 && exposureTo(world.grid, watcher, wide, tile) > 0) unsafe[tile.index] = SEEN;
            else if (walker && near < KEEP_AWAY) unsafe[tile.index] = HEARD;
          }
        }
      }
      for (const watcher of world.state.watchers) stepWatcher(world, watcher, STEP);
      world.state.ripples.length = 0;
    }
    danger.push(unsafe);
  }
  return { danger, grid: world.grid };
}

/** The soonest safe way from a tile at a beat to a goal tile: a list of { col, row, beat, creep }, or null. */
function findSafeLeg(grid, danger, from, startBeat, goal) {
  const goalIndex = goal.row * COLS + goal.col;
  const parents = new Map();
  const key = (beat, index) => beat * COLS * ROWS + index;
  let frontier = new Map([[startBeat, new Set([from.row * COLS + from.col])]]);
  for (let beat = startBeat; beat < danger.length - 2; beat += 1) {
    const here = frontier.get(beat);
    if (!here) continue;
    for (const index of here) {
      if (index === goalIndex) {
        const steps = [];
        for (let at = key(beat, index); at !== undefined; at = parents.get(at)) {
          const tile = at % (COLS * ROWS);
          steps.push({ col: tile % COLS, row: Math.floor(tile / COLS), beat: Math.floor(at / (COLS * ROWS)) });
        }
        return steps.reverse();
      }
      const col = index % COLS;
      const row = Math.floor(index / COLS);
      for (const [stepCol, stepRow] of MOVES) {
        const c = col + stepCol;
        const r = row + stepRow;
        if (grid.blocksSteps(c, r)) continue;
        const next = r * COLS + c;
        const slow = next !== index && (grid.kindAt(c, r) === BELLS || grid.kindAt(col, row) === BELLS);
        const arrive = beat + (slow ? 2 : 1);
        const limit = next === index ? SEEN : HEARD;
        let safe = true;
        for (let at = beat; at <= arrive; at += 1) {
          if (danger[at][next] >= limit || (at < arrive && danger[at][index] >= limit)) safe = false;
        }
        if (!safe || parents.has(key(arrive, next))) continue;
        parents.set(key(arrive, next), key(beat, index));
        if (!frontier.has(arrive)) frontier.set(arrive, new Set());
        frontier.get(arrive).add(next);
      }
    }
    frontier.delete(beat);
  }
  return null;
}

function orderings(items) {
  if (items.length < 2) return [items];
  return items.flatMap((item, index) => orderings(items.filter((_, other) => other !== index)).map((rest) => [item, ...rest]));
}

/** The whole night: every orchid in the quickest safe order, then the gate. Null when no safe way exists. */
export function planNight(level, beats = 420) {
  const { danger, grid } = forecastDanger(level, beats);
  const { start, orchids, gates } = grid.places;
  const outside = gates.map((gate) => ({ col: gate.col === COLS - 1 ? COLS - 2 : gate.col, row: gate.row }));
  const legs = new Map();
  const legBetween = (from, beat, goal) => {
    const name = `${from.col},${from.row},${beat},${goal.col},${goal.row}`;
    if (!legs.has(name)) legs.set(name, findSafeLeg(grid, danger, from, beat, goal));
    return legs.get(name);
  };
  let best = null;
  for (const order of orderings(orchids)) {
    let at = tileOf(start.x, start.y);
    let beat = 0;
    const steps = [];
    let safe = true;
    for (const goal of [...order, outside[0]]) {
      const leg = legBetween(at, beat, goal);
      if (!leg) {
        safe = false;
        break;
      }
      steps.push(...leg.slice(steps.length === 0 ? 0 : 1));
      at = { col: goal.col, row: goal.row };
      beat = leg[leg.length - 1].beat;
    }
    if (safe && (best === null || beat < best.beats)) best = { beats: beat, seconds: beat * BEAT_FRAMES * STEP, steps };
  }
  return best;
}

/** Turn a plan into held keys: call once a step with the world, and walk where the plan says to be. */
export function createAutopilot(plan) {
  let frame = 0;
  let index = 0;
  return function steer(world) {
    const beat = frame / BEAT_FRAMES;
    frame += 1;
    while (index < plan.steps.length - 1 && plan.steps[index].beat <= beat) index += 1;
    const step = plan.steps[index];
    const goal = centreOf(step.col, step.row);
    if (beat >= plan.beats) goal.x += 60;
    const { moth, grid } = { moth: world.state.moth, grid: world.grid };
    const toX = goal.x - moth.x;
    const toY = goal.y - moth.y;
    const distance = Math.hypot(toX, toY);
    if (distance < 0.6) return { x: 0, y: 0, creep: false, run: false };
    const before = plan.steps[Math.max(0, index - 1)];
    const creep = grid.kindAt(step.col, step.row) === BELLS || grid.kindAt(before.col, before.row) === BELLS;
    const ease = Math.min(1, distance / 3);
    return { x: (toX / distance) * ease, y: (toY / distance) * ease, creep, run: false };
  };
}
