// Screenshots, staged by playing: the route planner walks Moth through the real rules up to a moment,
// and that moment is painted. Nothing here draws anything the game itself does not.
//   ?shot=play&level=3&at=18.2            the autopilot's night, stopped at 18.2 seconds
//   &pebble=12,640,300                    and a pebble thrown at 12 s toward (640, 300)
//   &stray=14,10,3,walk;20,19,3,run       and from 14 s leave the plan: walk to tile (10, 3), at 20 s run on
//   ?shot=getaway&level=3                 the whole night, out of the gate
//   ?shot=title&done=3                    the title screen, with that many gardens behind you
import { centreOf } from './grid.js';
import { findPath } from './pathfinding.js';
import { createAutopilot, planNight } from './route-planner.js';

const numbers = (text) => (text ? text.split(',').map(Number) : null);

/** Steering for the moments the plan is left behind: each leg is { at, col, row, gait }, walked by the shortest way. */
function createStray(text) {
  const legs = (text ?? '').split(';').filter(Boolean).map((leg) => {
    const [at, col, row, gait] = leg.split(',');
    return { at: Number(at), col: Number(col), row: Number(row), gait, path: null };
  });
  return function steerStray(world) {
    const { moth, seconds } = world.state;
    const leg = legs.filter((one) => seconds >= one.at).pop();
    if (!leg) return null;
    const goal = centreOf(leg.col, leg.row);
    leg.path ??= findPath(world.grid, moth.x, moth.y, goal.x, goal.y);
    while (leg.path.length > 0 && Math.hypot(leg.path[0].x - moth.x, leg.path[0].y - moth.y) < 4) leg.path.shift();
    if (leg.path.length === 0) return { x: 0, y: 0, creep: false, run: false };
    const toX = leg.path[0].x - moth.x;
    const toY = leg.path[0].y - moth.y;
    const distance = Math.hypot(toX, toY);
    return { x: toX / distance, y: toY / distance, creep: leg.gait === 'creep', run: leg.gait === 'run' };
  };
}

export function stageShot(params, host) {
  const name = params.get('shot');
  const { game } = host;
  const done = Number(params.get('done') ?? 0);
  for (let index = 0; index < done; index += 1) game.progress.record(index, { silent: index !== 2, swift: index !== 1 }, 60);
  if (done) game.levelIndex = done;
  if (name === 'title') {
    for (let index = 0; index < 60 * Number(params.get('at') ?? 9); index += 1) host.step({ x: 0, y: 0 });
    return;
  }
  const level = Number(params.get('level') ?? 1) - 1;
  game.progress.unlocked = () => 99;
  host.enter(level);
  const steer = createAutopilot(planNight(game.levels[level]));
  const until = name === 'getaway' ? 400 : Number(params.get('at') ?? 10);
  const pebble = numbers(params.get('pebble'));
  const stray = createStray(params.get('stray'));
  let thrown = false;
  while (game.screen === 'play' && game.world.state.seconds < until) {
    const { seconds } = game.world.state;
    if (pebble && !thrown && seconds >= pebble[0]) thrown = game.world.throwPebble(pebble[1], pebble[2]);
    host.step(stray(game.world) ?? steer(game.world));
  }
  if (name === 'getaway') for (let index = 0; index < 60 * 6; index += 1) host.step({ x: 0, y: 0 });
}
