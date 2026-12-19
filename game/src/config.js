// Every tuning number in one place. The game is drawn on a fixed 1280x720 stage: a 40 px status
// bar on top and a 32 x 17 grid of 40 px tiles below it, so a whole night garden fits on one screen.

export const STAGE = { width: 1280, height: 720, barHeight: 40 };
export const TILE = 40;
export const COLS = 32;
export const ROWS = 17;

/** The simulation's fixed step: 60 updates a second whatever the display does. */
export const STEP = 1 / 60;

/** How Moth moves. Creeping is silent, walking carries a little, running carries a long way. */
export const GAITS = {
  still: { speed: 0, noise: 0, visibility: 0.75 },
  creep: { speed: 62, noise: 0, visibility: 0.65 },
  walk: { speed: 118, noise: 62, visibility: 1 },
  run: { speed: 186, noise: 172, visibility: 1.4 },
};
export const PLAYER_RADIUS = 11;
export const STRIDE = 27;

/** The three kinds of watcher. Angles are in radians, distances in pixels, speeds in pixels a second. */
export const WATCHERS = {
  warden: { range: 226, halfAngle: 0.5, patrol: 58, curious: 78, chase: 170, turn: 3.6 },
  head: { range: 272, halfAngle: 0.43, patrol: 66, curious: 92, chase: 178, turn: 4.2 },
  owl: { range: 262, halfAngle: 0.36, patrol: 0, curious: 0, chase: 0, turn: 2.2 },
};

/** Suspicion runs from 0 to 1: at `curious` a warden comes to look, at 1 the alarm goes up. */
export const SUSPICION = {
  curious: 0.36,
  closeCall: 0.7,
  fill: 1.55,
  decay: 0.24,
  litBonus: 1.55,
  darkFarPenalty: 0.45,
  peripheral: 46,
};

export const CATCH_DISTANCE = 29;
/** In the ferns Moth is unseen unless a watcher is this close, or is already giving chase inside chaseReach. */
export const FERN = { touch: 34, chaseReach: 104 };

export const PEBBLE = { perLevel: 3, reach: 330, flight: 0.5, noise: 196, splash: 250 };
export const BELL_NOISE = { walk: 150, run: 230 };
export const LAMP = { radius: 148, snuffReach: 60, relightAfter: 5, relightReach: 150 };
export const WHISTLE_REACH = 330;
export const HOOT_REACH = 470;

/** How long each kind of looking lasts, in seconds. */
export const TIMES = { startle: 0.55, lookAround: 2.7, search: 6.5, loseSight: 0.7, relight: 1.1, alarmPause: 0.36, hootRest: 4 };

export const SAVE_KEY = 'moth-among-lanterns.v1';
