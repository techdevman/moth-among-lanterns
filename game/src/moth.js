// Moth, the player: gait, footfalls, ferns, bellflowers, thrown pebbles and lamps to snuff.
import { BELL_NOISE, GAITS, LAMP, PEBBLE, PLAYER_RADIUS, STRIDE } from './config.js';
import { isLit } from './detection.js';
import { BELLS, FERN_BED, slideCircle, WATER } from './grid.js';
import { makeNoise } from './noise.js';
import { angleBetween, castRay } from './vision-cone.js';

export function createMoth(start) {
  return { x: start.x, y: start.y, facing: 0, gait: 'still', inFerns: false, lit: false, stride: 0, walked: 0, speed: 0, pebbles: PEBBLE.perLevel };
}

function footfall(world, moth) {
  const onBells = world.grid.kindAtPoint(moth.x, moth.y) === BELLS;
  if (onBells && moth.gait !== 'creep') {
    makeNoise(world, moth.x, moth.y, BELL_NOISE[moth.gait], 'bells');
    world.emit('bells', moth.x, moth.y);
    return;
  }
  const reach = GAITS[moth.gait].noise;
  if (reach > 0) makeNoise(world, moth.x, moth.y, reach, 'moth');
  world.emit('moth-step', moth.x, moth.y, { gait: moth.gait });
}

/** Move by the held keys: `intent` is { x, y, creep, run } with x and y between -1 and 1. */
export function stepMoth(world, intent, dt) {
  const moth = world.state.moth;
  const length = Math.hypot(intent.x, intent.y);
  moth.gait = length < 0.05 ? 'still' : intent.creep ? 'creep' : intent.run ? 'run' : 'walk';
  const wanted = GAITS[moth.gait].speed;
  moth.speed += (wanted - moth.speed) * Math.min(1, dt * 16);
  if (length >= 0.05) {
    const beforeX = moth.x;
    const beforeY = moth.y;
    const step = (moth.speed * dt) / Math.max(1, length);
    slideCircle(world.grid, moth, intent.x * step, intent.y * step, PLAYER_RADIUS);
    moth.facing += angleBetween(moth.facing, Math.atan2(intent.y, intent.x)) * Math.min(1, dt * 14);
    const moved = Math.hypot(moth.x - beforeX, moth.y - beforeY);
    moth.walked += moved;
    moth.stride += moved;
    if (moth.stride >= STRIDE) {
      moth.stride = 0;
      footfall(world, moth);
    }
  }
  moth.inFerns = world.grid.kindAtPoint(moth.x, moth.y) === FERN_BED;
  moth.lit = isLit(world, moth.x, moth.y);
}

/** Where a pebble aimed at (x, y) would land: short of cover, and no further than Moth can throw. */
export function pebbleLanding(world, x, y) {
  const moth = world.state.moth;
  const angle = Math.atan2(y - moth.y, x - moth.x);
  const wanted = Math.min(Math.hypot(x - moth.x, y - moth.y), PEBBLE.reach);
  const open = castRay(world.grid, moth.x, moth.y, angle, wanted);
  const distance = open < wanted ? Math.max(0, open - 8) : wanted;
  return { x: moth.x + Math.cos(angle) * distance, y: moth.y + Math.sin(angle) * distance };
}

export function throwPebble(world, x, y) {
  const { moth, pebbles } = world.state;
  if (moth.pebbles === 0) return false;
  moth.pebbles -= 1;
  pebbles.push({ fromX: moth.x, fromY: moth.y, ...pebbleLanding(world, x, y), age: 0, landed: false });
  world.emit('throw', moth.x, moth.y);
  return true;
}

export function stepPebbles(world, dt) {
  for (const pebble of world.state.pebbles) {
    pebble.age += dt;
    if (pebble.landed || pebble.age < PEBBLE.flight) continue;
    pebble.landed = true;
    const wet = world.grid.kindAtPoint(pebble.x, pebble.y) === WATER;
    makeNoise(world, pebble.x, pebble.y, wet ? PEBBLE.splash : PEBBLE.noise, 'pebble');
    world.emit(wet ? 'splash' : 'clack', pebble.x, pebble.y);
  }
  world.state.pebbles = world.state.pebbles.filter((pebble) => pebble.age < 8);
}

/** The burning lamp Moth could snuff from here, if any. */
export function lampInReach(world) {
  const moth = world.state.moth;
  return world.state.lamps.find((lamp) => lamp.burning && Math.hypot(lamp.x - moth.x, lamp.y - moth.y) < LAMP.snuffReach) ?? null;
}

export function snuffLamp(world) {
  const lamp = lampInReach(world);
  if (!lamp) return false;
  lamp.burning = false;
  lamp.darkFor = 0;
  world.state.stats.snuffed += 1;
  world.emit('snuff', lamp.x, lamp.y);
  return true;
}
