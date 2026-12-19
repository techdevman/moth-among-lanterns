// What every watcher is thinking. A warden walks its patrol; a glimpse or a noise makes it curious;
// certainty starts a chase; losing Moth starts a search; and a search that finds nothing goes home.
// Clockwork owls never leave their perch: they sweep, and they hoot for help.
import { HOOT_REACH, LAMP, STRIDE, SUSPICION, TIMES, WATCHERS, WHISTLE_REACH } from './config.js';
import { stepSuspicion } from './detection.js';
import { angleBetween, lineIsClear } from './vision-cone.js';
import { findPath } from './pathfinding.js';

export function createWatcher(spec, id, patrol) {
  const first = patrol[0];
  const second = patrol[1 % patrol.length];
  const facing = spec.kind === 'owl' ? (spec.look * Math.PI) / 180 : first.look ?? Math.atan2(second.y - first.y, second.x - first.x);
  return {
    id, kind: spec.kind, x: first.x, y: first.y, facing, mode: 'patrol', suspicion: 0, exposure: 0, peak: 0,
    patrolIndex: 0, wait: first.wait, path: [], target: null, timer: 0, sinceSeen: 99, lastSeen: null,
    lookFrom: facing, searchHops: 0, lampId: -1, stride: 0, walked: 0, sweepClock: spec.phase ?? 0, moving: false,
  };
}

function turnToward(watcher, angle, rate, dt) {
  const gap = angleBetween(watcher.facing, angle);
  const most = rate * dt;
  watcher.facing += Math.abs(gap) <= most ? gap : Math.sign(gap) * most;
  return Math.abs(gap) <= most;
}

/** Walk toward a point, turning first when it lies behind. True once there. */
function walkToward(world, watcher, point, speed, dt) {
  const toX = point.x - watcher.x;
  const toY = point.y - watcher.y;
  const distance = Math.hypot(toX, toY);
  if (distance < 0.5) return true;
  const heading = Math.atan2(toY, toX);
  turnToward(watcher, heading, WATCHERS[watcher.kind].turn * (watcher.mode === 'chase' ? 2.4 : 1), dt);
  if (Math.abs(angleBetween(watcher.facing, heading)) > 1.1 && watcher.mode !== 'chase') return false;
  const step = Math.min(distance, speed * dt);
  watcher.x += (toX / distance) * step;
  watcher.y += (toY / distance) * step;
  watcher.moving = true;
  watcher.walked += step;
  watcher.stride += step;
  if (watcher.stride >= STRIDE) {
    watcher.stride = 0;
    world.state.ripples.push({ x: watcher.x, y: watcher.y, age: 0, life: 0.9, reach: watcher.mode === 'chase' ? 62 : 40, from: 'watcher' });
    world.emit('warden-step', watcher.x, watcher.y, { mode: watcher.mode });
  }
  return step >= distance - 0.01;
}

/** Follow watcher.path to its end. True once there (or when there is no path). */
function followPath(world, watcher, speed, dt) {
  if (watcher.path.length === 0) return true;
  if (walkToward(world, watcher, watcher.path[0], speed, dt)) watcher.path.shift();
  return watcher.path.length === 0;
}

function goCurious(world, watcher, x, y, startle = TIMES.startle) {
  const fresh = watcher.mode === 'patrol' || watcher.mode === 'return' || watcher.mode === 'relight';
  watcher.mode = 'curious';
  watcher.target = { x, y };
  watcher.suspicion = Math.max(watcher.suspicion, SUSPICION.curious);
  watcher.path = findPath(world.grid, watcher.x, watcher.y, x, y);
  if (!fresh) return;
  watcher.timer = startle;
  world.state.stats.curious += 1;
  world.emit('curious', watcher.x, watcher.y);
}

/** A noise reached this watcher: anything short of a chase goes to see what it was. */
export function hearNoise(world, watcher, x, y) {
  if (watcher.mode === 'chase') return;
  if (watcher.kind === 'owl') {
    watcher.target = { x, y };
    watcher.timer = 2.2;
    return;
  }
  goCurious(world, watcher, x, y);
}

function raiseAlarm(world, watcher) {
  const moth = world.state.moth;
  watcher.suspicion = 1;
  world.state.stats.alarms += 1;
  if (watcher.kind === 'owl') {
    watcher.timer = TIMES.hootRest;
    watcher.target = { x: moth.x, y: moth.y };
    watcher.mode = 'hoot';
    world.emit('hoot', watcher.x, watcher.y);
  } else {
    watcher.mode = 'chase';
    watcher.timer = TIMES.alarmPause;
    watcher.target = { x: moth.x, y: moth.y };
    watcher.path = [];
    world.emit('alarm', watcher.x, watcher.y);
  }
  const reach = watcher.kind === 'owl' ? HOOT_REACH : WHISTLE_REACH;
  for (const other of world.state.watchers) {
    if (other === watcher || other.kind === 'owl' || other.mode === 'chase') continue;
    if (Math.hypot(other.x - watcher.x, other.y - watcher.y) < reach) goCurious(world, other, moth.x, moth.y, 0.3);
  }
}

function lookAround(watcher, dt, seconds) {
  watcher.timer -= dt;
  const sweep = Math.sin((1 - watcher.timer / seconds) * Math.PI * 2) * 1.15;
  turnToward(watcher, watcher.lookFrom + sweep, 3.2, dt);
  return watcher.timer <= 0;
}

function goHome(world, watcher) {
  const patrol = world.patrols[watcher.id];
  let nearest = 0;
  patrol.forEach((stop, index) => {
    const best = patrol[nearest];
    if (Math.hypot(stop.x - watcher.x, stop.y - watcher.y) < Math.hypot(best.x - watcher.x, best.y - watcher.y)) nearest = index;
  });
  watcher.mode = 'return';
  watcher.patrolIndex = nearest;
  watcher.path = findPath(world.grid, watcher.x, watcher.y, patrol[nearest].x, patrol[nearest].y);
  watcher.target = null;
}

/** A warden on its rounds relights any lamp it passes that has been dark a while. */
function noticeDarkLamp(world, watcher) {
  const lamp = world.state.lamps.find((one) => !one.burning && one.darkFor > LAMP.relightAfter
    && Math.hypot(one.x - watcher.x, one.y - watcher.y) < LAMP.relightReach
    && lineIsClear(world.grid, watcher.x, watcher.y, one.x, one.y)
    && !world.state.watchers.some((other) => other.lampId === one.id));
  if (!lamp) return false;
  watcher.mode = 'relight';
  watcher.lampId = lamp.id;
  watcher.timer = TIMES.relight;
  watcher.path = findPath(world.grid, watcher.x, watcher.y, lamp.x, lamp.y);
  return true;
}

function patrolStep(world, watcher, speed, dt) {
  const patrol = world.patrols[watcher.id];
  const stop = patrol[watcher.patrolIndex];
  if (Math.hypot(stop.x - watcher.x, stop.y - watcher.y) > 0.5) {
    walkToward(world, watcher, stop, speed, dt);
    return;
  }
  if (watcher.wait > 0) {
    watcher.wait -= dt;
    if (stop.look !== null) turnToward(watcher, stop.look + Math.sin(watcher.wait * 1.7) * 0.35, 2.2, dt);
    if (watcher.wait > 0) return;
  }
  watcher.patrolIndex = (watcher.patrolIndex + 1) % patrol.length;
  watcher.wait = patrol[watcher.patrolIndex].wait;
}

function chaseStep(world, watcher, speed, dt) {
  const moth = world.state.moth;
  if (watcher.timer > 0) {
    watcher.timer -= dt;
    turnToward(watcher, Math.atan2(moth.y - watcher.y, moth.x - watcher.x), 9, dt);
    return;
  }
  if (watcher.sinceSeen < TIMES.loseSight) {
    watcher.target = { x: moth.x, y: moth.y };
    watcher.suspicion = 1;
    if (lineIsClear(world.grid, watcher.x, watcher.y, moth.x, moth.y)) {
      walkToward(world, watcher, moth, speed, dt);
      watcher.path = [];
      return;
    }
  }
  if (watcher.path.length === 0) watcher.path = findPath(world.grid, watcher.x, watcher.y, watcher.target.x, watcher.target.y);
  if (!followPath(world, watcher, speed, dt)) return;
  watcher.mode = 'search';
  watcher.timer = TIMES.search;
  watcher.searchHops = 2;
  watcher.lookFrom = watcher.facing;
  world.emit('lost', watcher.x, watcher.y);
}

/** Look about where Moth vanished, then try two spots nearby before giving up. */
function searchStep(world, watcher, speed, dt) {
  if (watcher.path.length > 0) {
    followPath(world, watcher, speed, dt);
    if (watcher.path.length === 0) watcher.lookFrom = watcher.facing;
    return;
  }
  const done = lookAround(watcher, dt, TIMES.search);
  if (watcher.searchHops > 0 && watcher.timer < (TIMES.search * watcher.searchHops) / 3) {
    const angle = watcher.lookFrom + (watcher.searchHops === 2 ? 0.9 : -1.4);
    watcher.searchHops -= 1;
    watcher.path = findPath(world.grid, watcher.x, watcher.y, watcher.x + Math.cos(angle) * 110, watcher.y + Math.sin(angle) * 110);
  }
  if (done) goHome(world, watcher);
}

function stepOwl(world, watcher, dt) {
  const spec = world.level.watchers[watcher.id];
  if (watcher.mode === 'hoot') {
    const moth = world.state.moth;
    if (watcher.sinceSeen < 0.4) watcher.target = { x: moth.x, y: moth.y };
    turnToward(watcher, Math.atan2(watcher.target.y - watcher.y, watcher.target.x - watcher.x), 3, dt);
    watcher.timer -= dt;
    if (watcher.timer > 0) return;
    watcher.mode = 'patrol';
    watcher.suspicion = SUSPICION.curious;
    return;
  }
  if (watcher.suspicion >= SUSPICION.curious && watcher.lastSeen) {
    turnToward(watcher, Math.atan2(watcher.lastSeen.y - watcher.y, watcher.lastSeen.x - watcher.x), 1.6, dt);
    return;
  }
  if (watcher.timer > 0 && watcher.target) {
    watcher.timer -= dt;
    turnToward(watcher, Math.atan2(watcher.target.y - watcher.y, watcher.target.x - watcher.x), 2.4, dt);
    return;
  }
  watcher.sweepClock += dt;
  const base = (spec.look * Math.PI) / 180;
  const wanted = spec.sweep >= 360
    ? base + watcher.sweepClock * (spec.rate ?? 0.5)
    : base + Math.sin(watcher.sweepClock * (spec.rate ?? 0.5)) * ((spec.sweep * Math.PI) / 360);
  turnToward(watcher, wanted, WATCHERS.owl.turn, dt);
}

/** One step of one watcher: look, decide, move. */
export function stepWatcher(world, watcher, dt) {
  const speeds = WATCHERS[watcher.kind];
  watcher.moving = false;
  stepSuspicion(world, watcher, dt);
  if (watcher.suspicion >= 1 && watcher.mode !== 'chase' && watcher.mode !== 'hoot') raiseAlarm(world, watcher);
  if (watcher.kind === 'owl') {
    stepOwl(world, watcher, dt);
    return;
  }
  const unsettled = watcher.suspicion >= SUSPICION.curious && watcher.exposure > 0;
  if (unsettled && watcher.mode !== 'chase') goCurious(world, watcher, world.state.moth.x, world.state.moth.y);

  if (watcher.mode === 'patrol') {
    if (!noticeDarkLamp(world, watcher)) patrolStep(world, watcher, speeds.patrol, dt);
  } else if (watcher.mode === 'curious') {
    if (watcher.timer > 0) {
      watcher.timer -= dt;
      turnToward(watcher, Math.atan2(watcher.target.y - watcher.y, watcher.target.x - watcher.x), 4.5, dt);
    } else if (followPath(world, watcher, speeds.curious, dt)) {
      watcher.mode = 'look';
      watcher.timer = TIMES.lookAround;
      watcher.lookFrom = watcher.facing;
    }
  } else if (watcher.mode === 'look') {
    if (lookAround(watcher, dt, TIMES.lookAround)) goHome(world, watcher);
  } else if (watcher.mode === 'chase') {
    chaseStep(world, watcher, speeds.chase, dt);
  } else if (watcher.mode === 'search') {
    searchStep(world, watcher, speeds.curious * 1.2, dt);
  } else if (watcher.mode === 'relight') {
    if (!followPath(world, watcher, speeds.patrol, dt)) return;
    const lamp = world.state.lamps[watcher.lampId];
    turnToward(watcher, Math.atan2(lamp.y - watcher.y, lamp.x - watcher.x), 4, dt);
    watcher.timer -= dt;
    if (watcher.timer > 0) return;
    lamp.burning = true;
    lamp.darkFor = 0;
    watcher.lampId = -1;
    world.emit('relight', lamp.x, lamp.y);
    goHome(world, watcher);
  } else if (followPath(world, watcher, speeds.patrol, dt)) {
    watcher.mode = 'patrol';
    watcher.wait = 0;
  }
  if (watcher.mode !== 'relight') watcher.lampId = -1;
}
