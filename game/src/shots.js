// Screenshots, staged by playing: the route planner walks Moth through the real rules up to a moment,
// and that moment is painted. Nothing here draws anything the game itself does not.
//   ?shot=play&level=3&at=18.2            the autopilot's night, stopped at 18.2 seconds
//   &pebble=12,640,300                    and a pebble thrown at 12 s toward (640, 300)
//   &stray=14,1,0,run                     and from 14 s the autopilot lets go: walk (x, y) at a gait
//   ?shot=getaway&level=3                 the whole night, out of the gate
//   ?shot=title                           the title screen
import { STEP } from './config.js';
import { createAutopilot, planNight } from './route-planner.js';

const numbers = (text) => (text ? text.split(',').map(Number) : null);

export function stageShot(params, host) {
  const name = params.get('shot');
  const { game } = host;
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
  const stray = params.get('stray')?.split(',');
  let thrown = false;
  while (game.screen === 'play' && game.world.state.seconds < until) {
    const { seconds } = game.world.state;
    if (pebble && !thrown && seconds >= pebble[0]) thrown = game.world.throwPebble(pebble[1], pebble[2]);
    if (stray && seconds >= Number(stray[0])) host.step({ x: Number(stray[1]), y: Number(stray[2]), creep: stray[3] === 'creep', run: stray[3] === 'run' });
    else host.step(steer(game.world));
  }
  if (name === 'getaway') for (let index = 0; index < 60 * 6; index += 1) host.step({ x: 0, y: 0 });
}
