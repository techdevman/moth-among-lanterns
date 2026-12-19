// Sound as the wardens hear it: every noise spreads as a ring, and cover muffles it.
import { hearNoise } from './guard-brain.js';
import { lineIsClear } from './vision-cone.js';

const MUFFLED = 0.62;
/** Clockwork ears are poor: an owl only turns for a noise at least this loud, never for a footstep. */
const OWL_HEARS = 120;

/** Make a noise at (x, y) that carries `reach` pixels in the open. `from` says who to draw the ring for. */
export function makeNoise(world, x, y, reach, from) {
  world.state.ripples.push({ x, y, age: 0, life: 0.55 + reach / 420, reach, from });
  for (const watcher of world.state.watchers) {
    const distance = Math.hypot(watcher.x - x, watcher.y - y);
    if (distance > reach || (watcher.kind === 'owl' && reach < OWL_HEARS)) continue;
    if (distance > reach * MUFFLED && !lineIsClear(world.grid, x, y, watcher.x, watcher.y)) continue;
    hearNoise(world, watcher, x, y);
  }
}

export function fadeRipples(state, dt) {
  for (const ripple of state.ripples) ripple.age += dt;
  state.ripples = state.ripples.filter((ripple) => ripple.age < ripple.life);
}
