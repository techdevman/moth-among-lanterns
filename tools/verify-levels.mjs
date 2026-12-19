// Proves every garden is fair: plans a night for each level, plays it through the real rules, and
// fails unless Moth gets every orchid and the gate without one alarm or one raised eyebrow.
// It also walks each level's shortest way blindly, to show that not looking gets you caught.
//   node tools/verify-levels.mjs [level number]
import { STEP } from '../game/src/config.js';
import { LEVELS } from '../game/src/levels.js';
import { findPath } from '../game/src/pathfinding.js';
import { createAutopilot, planNight } from '../game/src/route-planner.js';
import { createWorld } from '../game/src/world.js';

const only = Number(process.argv[2] ?? 0);
let failures = 0;

function playPlan(level, plan) {
  const world = createWorld(level);
  const steer = createAutopilot(plan);
  const limit = (plan.seconds + 8) / STEP;
  for (let frame = 0; frame < limit && !world.state.outcome; frame += 1) world.step(STEP, steer(world));
  return world;
}

function playBlindly(level) {
  const world = createWorld(level);
  const goals = [...world.grid.places.orchids, { x: world.grid.places.gates[0].x - 30, y: world.grid.places.gates[0].y }];
  let path = [];
  for (let frame = 0; frame < 240 / STEP && !world.state.outcome; frame += 1) {
    const { moth } = world.state;
    if (path.length === 0 && goals.length > 0) {
      const goal = goals.shift();
      path = findPath(world.grid, moth.x, moth.y, goal.x, goal.y);
    }
    const next = path[0] ?? { x: moth.x + 50, y: moth.y };
    const distance = Math.hypot(next.x - moth.x, next.y - moth.y);
    if (distance < 4) path.shift();
    world.step(STEP, { x: (next.x - moth.x) / (distance || 1), y: (next.y - moth.y) / (distance || 1), creep: false, run: false });
  }
  return world;
}

LEVELS.forEach((level, index) => {
  if (only && only !== index + 1) return;
  const started = performance.now();
  const plan = planNight(level);
  const took = Math.round(performance.now() - started);
  if (!plan) {
    failures += 1;
    console.log(`FAIL ${index + 1} ${level.name}: no safe way through (planned in ${took} ms)`);
    return;
  }
  const { state } = playPlan(level, plan);
  const fair = state.outcome === 'escaped' && state.stats.alarms === 0 && state.stats.curious === 0;
  const blind = playBlindly(level).state;
  const par = state.seconds <= level.par;
  if (!fair || !par) failures += 1;
  console.log(`${fair && par ? 'ok  ' : 'FAIL'} ${index + 1} ${level.name}: ${state.outcome ?? 'still inside'} in ${state.seconds.toFixed(1)} s (par ${level.par}), `
    + `alarms ${state.stats.alarms}, curious ${state.stats.curious}; blind walk: ${blind.outcome ?? 'still inside'} after ${blind.seconds.toFixed(0)} s, alarms ${blind.stats.alarms}; planned in ${took} ms`);
});
process.exitCode = failures ? 1 : 0;
