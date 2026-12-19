// The game around the world: which screen is up, what each key does there, and stepping the night.
import { createWorld, wingMarks } from './world.js';
import { PEBBLE, STAGE, STEP, TILE } from './config.js';
import { createEffects } from './effects.js';
import { LEVELS } from './levels.js';
import { pebbleLanding } from './moth.js';
import { createRandom } from './random.js';
import { createGardenRenderer } from './render-garden.js';
import { drawHelpLine, drawStatusBar } from './render-hud.js';
import { drawCaught, drawGetaway, drawPaused, drawTitle } from './render-screens.js';
import { planNight } from './route-planner.js';

const TITLE_GARDEN = 2;
const CARD = { width: 380, height: 202 };

export function createGame({ progress, audio, scale }) {
  const effects = createEffects(createRandom(11));
  const plans = new Map();
  const game = {
    screen: 'title', levels: LEVELS, levelIndex: Math.min(progress.unlocked(), LEVELS.length - 1), progress, time: 0, screenAge: 0,
    world: null, garden: null, effects, cards: [], buttons: [], hint: null, hintNote: null, aim: null,
  };

  function openGarden(index) {
    game.world = createWorld(LEVELS[index]);
    game.garden = createGardenRenderer(game.world, scale());
    game.hint = null;
    game.hintNote = null;
    effects.clear();
  }

  function show(screen) {
    game.screen = screen;
    game.screenAge = 0;
    game.buttons = [];
  }

  function paintCards() {
    game.cards = LEVELS.map((level) => {
      const card = document.createElement('canvas');
      card.width = CARD.width * 2;
      card.height = CARD.height * 2;
      const ctx = card.getContext('2d');
      ctx.scale(2, 2);
      createGardenRenderer(createWorld(level), 0.62).drawThumbnail(ctx, 0, 0, CARD.width, CARD.height);
      return card;
    });
  }

  function enter(index) {
    if (index > progress.unlocked()) return;
    game.levelIndex = index;
    openGarden(index);
    show('play');
  }

  function backToTitle() {
    openGarden(TITLE_GARDEN);
    show('title');
  }

  /** One safe way round the whole garden, worked out the first time it is asked for. */
  function showHint() {
    if (game.hint) {
      game.hint = null;
      game.hintNote = null;
      return;
    }
    if (!plans.has(game.levelIndex)) plans.set(game.levelIndex, planNight(LEVELS[game.levelIndex]));
    game.hint = plans.get(game.levelIndex)?.steps ?? null;
    game.hintNote = game.hint ? 'The fireflies know one safe way. When to move is up to you.' : null;
  }

  const actions = {
    resume: () => show('play'),
    restart() {
      game.world.restart();
      effects.clear();
      show('play');
    },
    retry() {
      game.world.retry();
      effects.clear();
      show('play');
    },
    title: backToTitle,
    next: () => enter(Math.min(game.levelIndex + 1, LEVELS.length - 1)),
  };

  function act(name) {
    if (name.startsWith('level-')) enter(Number(name.slice(6)));
    else actions[name]?.();
  }

  function commandOnTitle(name) {
    const move = { left: -1, right: 1, up: -3, down: 3 }[name];
    if (move !== undefined) {
      const next = game.levelIndex + move;
      if (next >= 0 && next < LEVELS.length && next <= progress.unlocked()) game.levelIndex = next;
    } else if (name === 'confirm' || name === 'confirm-space') enter(game.levelIndex);
    else if (name.startsWith('level-')) act(name);
  }

  function commandInPlay(command) {
    if (command.name === 'pause') show('paused');
    else if (command.name === 'restart') actions.restart();
    else if (command.name === 'snuff') game.world.snuffLamp();
    else if (command.name === 'hint') showHint();
    else if (command.name === 'click') game.world.throwPebble(command.x, command.y - STAGE.barHeight);
  }

  const KEYS = {
    paused: { pause: 'resume', confirm: 'resume', restart: 'restart', leave: 'title' },
    caught: { confirm: 'retry', 'confirm-space': 'retry', restart: 'restart', leave: 'title' },
    getaway: { confirm: 'next', restart: 'restart', leave: 'title' },
  };

  function command(given) {
    audio.wake();
    if (given.name === 'mute') {
      audio.toggleMute();
      return;
    }
    if (given.name === 'click') {
      const hit = game.buttons.find((one) => given.x >= one.x && given.x <= one.x + one.width && given.y >= one.y && given.y <= one.y + one.height);
      if (hit) {
        act(hit.action);
        return;
      }
    }
    if (game.screen === 'title') commandOnTitle(given.name);
    else if (game.screen === 'play') commandInPlay(given);
    else if (KEYS[game.screen]?.[given.name]) {
      // A key still held from the chase must not skip the screen that ends it.
      if (game.screen !== 'paused' && game.screenAge < 0.35) return;
      const lastGarden = game.screen === 'getaway' && given.name === 'confirm' && game.levelIndex === LEVELS.length - 1;
      act(lastGarden ? 'title' : KEYS[game.screen][given.name]);
    }
  }

  function hearWorld() {
    for (const event of game.world.takeEvents()) {
      effects.take(event, game.world.state.watchers);
      if (game.screen === 'play') audio.play(event, game.world.state.moth);
    }
  }

  function stepNight(dt, intent) {
    game.world.step(dt, intent);
    hearWorld();
    const { outcome, seconds } = game.world.state;
    if (game.screen !== 'play' || !outcome) return;
    if (outcome === 'escaped') {
      progress.record(game.levelIndex, wingMarks(game.world), seconds);
      show('getaway');
    } else show('caught');
  }

  /** Advance one fixed step. Time runs slow for the half-second after an alarm, so it can be answered. */
  function step(intent) {
    game.time += STEP;
    game.screenAge += STEP;
    effects.step(STEP);
    if (game.screen === 'play') stepNight(effects.state.slow > 0 ? STEP * 0.4 : STEP, intent);
    else if (game.screen === 'title') {
      game.world.state.moth.x = -9000;
      game.world.step(STEP);
      game.world.takeEvents();
    }
    const worry = game.screen === 'play' ? Math.max(...game.world.state.watchers.map((watcher) => watcher.suspicion)) : 0;
    audio.setTension(worry);
  }

  function pointAt(pointer) {
    pointer.idle += 1 / 60;
    const aiming = game.screen === 'play' && pointer.idle < 2.2 && game.world.state.moth.pebbles > 0 && pointer.y > STAGE.barHeight;
    game.aim = aiming ? pebbleLanding(game.world, pointer.x, pointer.y - STAGE.barHeight) : null;
    if (game.aim && Math.hypot(game.aim.x - game.world.state.moth.x, game.aim.y - game.world.state.moth.y) < TILE * 0.6) game.aim = null;
  }

  function drawGarden(ctx) {
    game.garden.draw(ctx, { time: game.time, effects: effects.state, aim: game.aim, hint: game.hint, hideMoth: game.screen === 'title' || game.screen === 'getaway' });
  }

  function draw(ctx) {
    const { shake, flash } = effects.state;
    if (game.screen === 'getaway') {
      game.buttons = drawGetaway(ctx, game, drawGarden);
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, STAGE.width, STAGE.height);
    ctx.clip();
    ctx.translate(Math.sin(game.time * 71) * shake * 9, STAGE.barHeight + Math.cos(game.time * 83) * shake * 9);
    drawGarden(ctx);
    ctx.restore();
    if (flash > 0) {
      ctx.fillStyle = `rgba(255,70,50,${flash * 0.24})`;
      ctx.fillRect(0, 0, STAGE.width, STAGE.height);
    }
    if (game.screen === 'title') {
      game.buttons = drawTitle(ctx, game);
      return;
    }
    drawStatusBar(ctx, game);
    if (game.screen === 'play') drawHelpLine(ctx, game);
    else if (game.screen === 'paused') game.buttons = drawPaused(ctx, game);
    else if (game.screen === 'caught') game.buttons = drawCaught(ctx, game);
  }

  paintCards();
  openGarden(TITLE_GARDEN);
  return { game, command, step, draw, pointAt, enter, show, pebbleReach: PEBBLE.reach };
}
