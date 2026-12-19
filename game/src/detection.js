// Suspicion: how fast a watcher that can see Moth becomes sure of it, and how it calms down again.
import { GAITS, SUSPICION, TILE, WATCHERS } from './config.js';
import { exposureTo, lineIsClear } from './vision-cone.js';

/** Whether a point is lit: inside a burning lamp's pool, or under a moonlit skylight. */
export function isLit(world, x, y) {
  for (const pane of world.level.moonlight ?? []) {
    const [col, row, wide, high] = pane;
    if (x >= col * TILE && x < (col + wide) * TILE && y >= row * TILE && y < (row + high) * TILE) return true;
  }
  return world.state.lamps.some((lamp) => lamp.burning && Math.hypot(lamp.x - x, lamp.y - y) < lamp.radius * 0.8
    && lineIsClear(world.grid, lamp.x, lamp.y, x, y));
}

/** Suspicion gained per second for an exposure: near, lit and hurried are quick; far, dark and creeping are slow. */
export function fillRate(exposure, distance, range, moth) {
  if (exposure === 0) return 0;
  const closeness = Math.max(0, 1 - distance / range);
  let rate = SUSPICION.fill * exposure * (0.4 + 1.5 * closeness);
  rate *= GAITS[moth.gait].visibility;
  if (moth.lit) rate *= SUSPICION.litBonus;
  else if (closeness < 0.42) rate *= SUSPICION.darkFarPenalty;
  return rate;
}

/** Advance one watcher's suspicion and remember where it last saw Moth. */
export function stepSuspicion(world, watcher, dt) {
  const moth = world.state.moth;
  const sight = WATCHERS[watcher.kind];
  const exposure = world.state.outcome ? 0 : exposureTo(world.grid, watcher, sight, moth);
  const distance = Math.hypot(moth.x - watcher.x, moth.y - watcher.y);
  watcher.exposure = exposure;
  if (exposure > 0) {
    const speedUp = watcher.mode === 'patrol' ? 1 : 1.35;
    watcher.suspicion = Math.min(1, watcher.suspicion + fillRate(exposure, distance, sight.range, moth) * speedUp * dt);
    watcher.lastSeen = { x: moth.x, y: moth.y };
    watcher.sinceSeen = 0;
    watcher.peak = Math.max(watcher.peak, watcher.suspicion);
    return;
  }
  watcher.sinceSeen += dt;
  const floor = watcher.mode === 'curious' || watcher.mode === 'look' ? SUSPICION.curious : 0;
  if (watcher.mode !== 'chase') watcher.suspicion = Math.max(Math.min(watcher.suspicion, floor), watcher.suspicion - SUSPICION.decay * dt);
  if (watcher.peak >= SUSPICION.closeCall && watcher.suspicion <= SUSPICION.curious) {
    watcher.peak = 0;
    if (watcher.mode !== 'chase' && watcher.mode !== 'search') {
      world.state.stats.closeCalls += 1;
      world.emit('close-call', moth.x, moth.y);
    }
  }
}
