// One night in one garden: builds a level's state and advances it in fixed steps. No drawing, no
// sound and no browser in here, so the same rules run in the page and in tools/verify-levels.mjs.
import { createWatcher, stepWatcher } from './guard-brain.js';
import { CATCH_DISTANCE, LAMP } from './config.js';
import { readGrid } from './grid.js';
import { fadeRipples } from './noise.js';
import { createMoth, snuffLamp, stepMoth, stepPebbles, throwPebble } from './moth.js';
import { buildPatrol } from './pathfinding.js';
import { lineIsClear } from './vision-cone.js';

const ORCHID_REACH = 25;
const GATE_REACH = 46;
const ROUTE_EVERY = 0.12;
export const IDLE = { x: 0, y: 0, creep: false, run: false };

function freshState(level, grid, patrols) {
  return {
    seconds: 0,
    moth: createMoth(grid.places.start),
    watchers: level.watchers.map((spec, id) => createWatcher(spec, id, patrols[id])),
    lamps: grid.places.lamps.map(({ x, y }, id) => ({ id, x, y, radius: LAMP.radius, burning: true, darkFor: 0 })),
    orchids: grid.places.orchids.map(({ x, y }) => ({ x, y, taken: false })),
    pebbles: [],
    ripples: [],
    route: [],
    marks: [],
    outcome: null,
    stats: { alarms: 0, curious: 0, closeCalls: 0, snuffed: 0, caught: 0 },
  };
}

export function createWorld(level) {
  const grid = readGrid(level);
  let perch = 0;
  const patrols = level.watchers.map((spec) => {
    if (spec.kind === 'owl') return [{ ...grid.places.perches[perch++], wait: 0, look: null }];
    return buildPatrol(grid, spec.route);
  });
  let events = [];
  const world = {
    level,
    grid,
    patrols,
    state: freshState(level, grid, patrols),
    checkpoint: null,
    emit(type, x, y, detail = {}) {
      events.push({ type, x, y, ...detail });
    },
    /** Everything that happened since the last call, for the sound and the effects. */
    takeEvents() {
      const taken = events;
      events = [];
      return taken;
    },
    orchidsLeft: () => world.state.orchids.filter((orchid) => !orchid.taken).length,
    step(dt, intent = IDLE) {
      stepWorld(world, dt, intent);
    },
    throwPebble: (x, y) => !world.state.outcome && throwPebble(world, x, y),
    snuffLamp: () => !world.state.outcome && snuffLamp(world),
    restart() {
      world.state = freshState(level, grid, patrols);
      world.checkpoint = null;
      events = [];
    },
    /** Go back to the last orchid taken quietly, or to the gate if there is none. */
    retry() {
      const caught = world.state.stats.caught;
      const alarms = world.state.stats.alarms;
      world.state = world.checkpoint ? structuredClone(world.checkpoint) : freshState(level, grid, patrols);
      world.state.stats.caught = caught;
      world.state.stats.alarms = alarms;
      events = [];
    },
  };
  return world;
}

function noteMark(world, kind) {
  const { marks, moth, seconds } = world.state;
  marks.push({ kind, x: moth.x, y: moth.y, at: seconds });
}

function takeOrchids(world) {
  const { moth, orchids, watchers } = world.state;
  for (const orchid of orchids) {
    if (orchid.taken || Math.hypot(orchid.x - moth.x, orchid.y - moth.y) > ORCHID_REACH) continue;
    orchid.taken = true;
    noteMark(world, 'orchid');
    world.emit('orchid', orchid.x, orchid.y);
    if (world.orchidsLeft() === 0) world.emit('gate-open', world.grid.places.gates[0].x, world.grid.places.gates[0].y);
    if (watchers.every((watcher) => watcher.mode !== 'chase' && watcher.suspicion < 0.3)) world.checkpoint = structuredClone(world.state);
  }
}

function settleOutcome(world) {
  const { moth, watchers, stats } = world.state;
  for (const watcher of watchers) {
    if (watcher.kind === 'owl') continue;
    const distance = Math.hypot(watcher.x - moth.x, watcher.y - moth.y);
    if (distance > CATCH_DISTANCE || !lineIsClear(world.grid, watcher.x, watcher.y, moth.x, moth.y)) continue;
    if (watcher.mode !== 'chase') {
      watcher.suspicion = 1;
      watcher.sinceSeen = 0;
      continue;
    }
    if (watcher.timer > 0) continue;
    stats.caught += 1;
    world.state.outcome = 'caught';
    noteMark(world, 'caught');
    world.emit('caught', moth.x, moth.y);
    return;
  }
  if (world.orchidsLeft() > 0) return;
  if (world.grid.places.gates.some((gate) => Math.hypot(gate.x - moth.x, gate.y - moth.y) < GATE_REACH)) {
    world.state.outcome = 'escaped';
    noteMark(world, 'escaped');
    world.emit('escaped', moth.x, moth.y);
  }
}

function stepWorld(world, dt, intent) {
  const { state } = world;
  if (state.outcome) {
    fadeRipples(state, dt);
    return;
  }
  state.seconds += dt;
  const alarmsBefore = state.stats.alarms;
  stepMoth(world, intent, dt);
  stepPebbles(world, dt);
  for (const lamp of state.lamps) if (!lamp.burning) lamp.darkFor += dt;
  for (const watcher of state.watchers) stepWatcher(world, watcher, dt);
  if (state.stats.alarms > alarmsBefore) noteMark(world, 'alarm');
  fadeRipples(state, dt);
  takeOrchids(world);
  settleOutcome(world);
  if (state.route.length === 0 || state.seconds - state.route[state.route.length - 1].at >= ROUTE_EVERY) {
    state.route.push({ x: Math.round(state.moth.x), y: Math.round(state.moth.y), at: state.seconds, gait: state.moth.gait });
  }
}

/** The three wing-marks a night can earn: out at all, out with no alarm, and out inside the level's time. */
export function wingMarks(world) {
  const { outcome, stats, seconds } = world.state;
  const out = outcome === 'escaped';
  return {
    escaped: out,
    silent: out && stats.alarms === 0 && stats.caught === 0,
    swift: out && seconds <= world.level.par,
    ghost: out && stats.alarms === 0 && stats.caught === 0 && stats.curious === 0,
  };
}
