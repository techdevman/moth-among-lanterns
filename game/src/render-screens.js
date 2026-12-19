// The screens around a night: the title with its six gardens, the pause card, being caught, and the
// getaway, which retraces Moth's whole route across the garden. Each returns its buttons for the mouse.
import { STAGE } from './config.js';
import { drawOrchid } from './paint-plants.js';
import { GARDEN } from './render-garden.js';
import { drawMoth } from './render-characters.js';
import { clock, DISPLAY, write } from './render-hud.js';
import { wingMarks } from './world.js';

const GOLD = '#f0c987';
const CREAM = '#fbeccb';

function panel(ctx, x, y, width, height, fill = 'rgba(12,18,40,0.9)') {
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(201,156,87,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 14);
  ctx.fill();
  ctx.stroke();
}

function button(ctx, buttons, label, key, x, y, width, action, strong = false) {
  ctx.fillStyle = strong ? '#f0c987' : 'rgba(255,255,255,0.08)';
  ctx.strokeStyle = strong ? '#fff1cf' : 'rgba(240,201,135,0.55)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(x, y, width, 44, 10);
  ctx.fill();
  ctx.stroke();
  write(ctx, label, x + 18, y + 22.5, { size: 18, weight: 700, colour: strong ? '#231a0c' : CREAM });
  write(ctx, key, x + width - 16, y + 22.5, { size: 14, weight: 700, align: 'right', colour: strong ? '#6b5127' : '#a9b4cc' });
  buttons.push({ x, y, width, height: 44, action });
}

/** A pair of wings: earned ones glow, missing ones are only an outline. */
function drawWings(ctx, x, y, size, earned) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size, size);
  for (const side of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 2);
    ctx.bezierCurveTo(side * 3, -9, side * 14, -12, side * 15, -5);
    ctx.bezierCurveTo(side * 15, 1, side * 8, 3, side * 5, 3);
    ctx.bezierCurveTo(side * 10, 5, side * 9, 11, side * 4, 10);
    ctx.bezierCurveTo(side * 2, 9, 0, 6, 0, 2);
    ctx.fillStyle = earned ? '#f7e7b9' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.strokeStyle = earned ? '#c99c57' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    if (!earned) continue;
    ctx.fillStyle = '#2d8f9c';
    ctx.beginPath();
    ctx.arc(side * 9, -5, 2.4, 0, 6.3);
    ctx.fill();
  }
  ctx.restore();
}

export function drawTitle(ctx, game) {
  const buttons = [];
  const shade = ctx.createLinearGradient(0, 0, 0, STAGE.height);
  shade.addColorStop(0, 'rgba(8,12,30,0.9)');
  shade.addColorStop(0.36, 'rgba(8,12,30,0.62)');
  shade.addColorStop(1, 'rgba(8,12,30,0.88)');
  ctx.fillStyle = shade;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);

  ctx.save();
  ctx.translate(122, 112);
  ctx.scale(3.5, 3.5);
  drawMoth(ctx, { x: 0, y: 0, facing: -0.55, speed: 90, walked: game.time * 26, gait: 'walk' }, game.time);
  ctx.restore();
  write(ctx, 'Moth Among Lanterns', 226, 84, { size: 72, weight: 700, font: DISPLAY, colour: CREAM, outline: 8 });
  write(ctx, 'What the lantern touches, the wardens see. Stay in the dark, free the moon orchids, reach the gate.', 230, 146, { size: 21, weight: 600, colour: '#cfe3f2', outline: 4 });

  const cardWidth = 380;
  const cardHeight = 202;
  game.cards.forEach((card, index) => {
    const x = 50 + (index % 3) * (cardWidth + 20);
    const y = 196 + Math.floor(index / 3) * (cardHeight + 24);
    const chosen = index === game.levelIndex;
    const locked = index > game.progress.unlocked();
    ctx.drawImage(card, x, y, cardWidth, cardHeight);
    if (locked) {
      ctx.fillStyle = 'rgba(8,12,30,0.62)';
      ctx.beginPath();
      ctx.roundRect(x, y, cardWidth, cardHeight, 10);
      ctx.fill();
    }
    ctx.strokeStyle = chosen ? '#ffe3a6' : 'rgba(201,156,87,0.5)';
    ctx.lineWidth = chosen ? 4 : 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, cardWidth, cardHeight, 10);
    ctx.stroke();
    ctx.fillStyle = 'rgba(9,13,32,0.86)';
    ctx.beginPath();
    ctx.roundRect(x + 2, y + cardHeight - 44, cardWidth - 4, 42, [0, 0, 8, 8]);
    ctx.fill();
    write(ctx, `${index + 1}  ${game.levels[index].name}`, x + 14, y + cardHeight - 22, { size: 21, weight: 700, font: DISPLAY, colour: chosen ? '#ffe9bd' : CREAM });
    if (locked) write(ctx, 'locked', x + cardWidth - 14, y + cardHeight - 22, { size: 15, align: 'right', colour: '#9fb0c8' });
    else {
      const best = game.progress.best(index);
      ['escaped', 'silent', 'swift'].forEach((mark, place) => drawWings(ctx, x + cardWidth - 92 + place * 36, y + cardHeight - 22, 1, Boolean(best?.[mark])));
    }
    buttons.push({ x, y, width: cardWidth, height: cardHeight, action: `level-${index}` });
  });
  write(ctx, 'Arrows choose, Enter or click to enter      WASD move   Shift creep   Space run   Mouse throw pebble   E snuff lamp   M sound', STAGE.width / 2, 694, { size: 17, align: 'center', colour: '#d5deee', outline: 4 });
  return buttons;
}

const CONTROLS = [
  ['W A S D / arrows', 'walk: quiet, but not silent'],
  ['Shift', 'creep: slow, silent, harder to see'],
  ['Space', 'run: fast, and loud'],
  ['Mouse', 'aim and click to toss a pebble'],
  ['E', 'snuff the lamp beside you'],
  ['H', 'fireflies show one safe way round'],
  ['R  /  M', 'start the night again  /  sound'],
];

export function drawPaused(ctx, game) {
  const buttons = [];
  ctx.fillStyle = 'rgba(6,9,24,0.66)';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  panel(ctx, 340, 110, 600, 500);
  write(ctx, 'Holding still', STAGE.width / 2, 160, { size: 40, weight: 700, font: DISPLAY, align: 'center', colour: CREAM });
  CONTROLS.forEach(([key, words], index) => {
    write(ctx, key, 540, 216 + index * 34, { size: 17, weight: 700, align: 'right', colour: GOLD });
    write(ctx, words, 562, 216 + index * 34, { size: 17, weight: 500, colour: '#dfe8f2' });
  });
  button(ctx, buttons, 'Carry on', 'Esc', 380, 480, 250, 'resume', true);
  button(ctx, buttons, 'Start this night again', 'R', 650, 480, 250, 'restart');
  button(ctx, buttons, 'Leave the garden', 'Q', 380, 536, 520, 'title');
  return buttons;
}

export function drawCaught(ctx, game) {
  const buttons = [];
  const { moth } = game.world.state;
  const glow = ctx.createRadialGradient(moth.x, moth.y + STAGE.barHeight, 60, moth.x, moth.y + STAGE.barHeight, 620);
  glow.addColorStop(0, 'rgba(120,16,16,0.05)');
  glow.addColorStop(1, 'rgba(28,4,16,0.86)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const y = moth.y > 340 ? 96 : 410;
  panel(ctx, 370, y, 540, 214, 'rgba(34,10,22,0.92)');
  write(ctx, 'Caught in the light', STAGE.width / 2, y + 48, { size: 42, weight: 700, font: DISPLAY, align: 'center', colour: '#ffd9c9' });
  write(ctx, game.world.checkpoint ? 'The orchids you took quietly are still yours.' : 'Watch one whole round before you cross.', STAGE.width / 2, y + 92, { size: 18, align: 'center', colour: '#f2c4b6' });
  button(ctx, buttons, game.world.checkpoint ? 'Back to the last orchid' : 'Try again', 'Enter', 400, y + 136, 250, 'retry', true);
  button(ctx, buttons, 'Start again', 'R', 670, y + 136, 210, 'restart');
  return buttons;
}

/** Moth's route over the finished garden, drawn up to `shown` seconds of the night. */
function drawRoute(ctx, state, shown) {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  for (const [width, colour] of [[11, 'rgba(8,14,34,0.75)'], [5, '#8ff0ff']]) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.beginPath();
    state.route.forEach((point, index) => {
      if (point.at > shown) return;
      if (index === 0) ctx.moveTo(point.x, point.y);
      else ctx.lineTo(point.x, point.y);
    });
    ctx.stroke();
  }
  for (const mark of state.marks) {
    if (mark.at > shown) continue;
    if (mark.kind === 'orchid') drawOrchid(ctx, mark.x, mark.y, 0, 1.5);
    if (mark.kind !== 'alarm') continue;
    ctx.fillStyle = '#ff5a44';
    ctx.beginPath();
    ctx.arc(mark.x, mark.y, 15, 0, 6.3);
    ctx.fill();
    write(ctx, '!', mark.x, mark.y, { size: 24, weight: 800, align: 'center' });
  }
  ctx.restore();
}

function rankOf(marks) {
  if (marks.ghost) return ['Never there at all', 'No warden so much as turned a head.'];
  if (marks.silent) return ['Soft as dust', 'They heard something. They never saw it.'];
  if (marks.escaped) return ['Out, with singed wings', 'The whole glasshouse knows you came.'];
  return ['Not yet', ''];
}

export function drawGetaway(ctx, game, paintGarden) {
  const buttons = [];
  const { state, level } = game.world;
  ctx.fillStyle = '#0a1026';
  ctx.fillRect(0, 0, STAGE.width, STAGE.height);
  const scale = 0.64;
  ctx.save();
  ctx.translate(28, 150);
  ctx.scale(scale, scale);
  ctx.beginPath();
  ctx.roundRect(0, 0, GARDEN.width, GARDEN.height, 16);
  ctx.clip();
  paintGarden(ctx);
  ctx.fillStyle = 'rgba(8,12,30,0.22)';
  ctx.fillRect(0, 0, GARDEN.width, GARDEN.height);
  const shown = Math.min(state.seconds, game.screenAge * Math.max(8, state.seconds / 4));
  drawRoute(ctx, state, shown);
  const here = state.route.filter((point) => point.at <= shown).pop() ?? state.route[0];
  drawMoth(ctx, { ...here, facing: 0, speed: 60, walked: game.time * 30, gait: 'walk' }, game.time);
  ctx.restore();
  ctx.strokeStyle = 'rgba(201,156,87,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(28, 150, GARDEN.width * scale, GARDEN.height * scale, 10);
  ctx.stroke();

  const marks = wingMarks(game.world);
  const [rank, words] = rankOf(marks);
  write(ctx, rank, 30, 62, { size: 60, weight: 700, font: DISPLAY, colour: CREAM });
  write(ctx, `${level.name}. ${words}`, 32, 118, { size: 21, weight: 500, colour: '#bcd0e6' });
  write(ctx, 'Your night, retraced', 440, 612, { size: 18, align: 'center', colour: '#9fb4cf' });

  panel(ctx, 872, 150, 380, 435);
  [['escaped', 'Out with every orchid'], ['silent', 'No alarm raised'], ['swift', `Inside ${clock(level.par)}`]].forEach(([mark, label], index) => {
    drawWings(ctx, 918, 196 + index * 56, 1.65, marks[mark]);
    write(ctx, label, 958, 196 + index * 56, { size: 21, weight: 700, colour: marks[mark] ? '#fff2cd' : '#7f8ca6' });
  });
  const facts = [['Time', clock(state.seconds)], ['Heads turned', state.stats.curious], ['Close calls', state.stats.closeCalls], ['Alarms', state.stats.alarms], ['Lamps snuffed', state.stats.snuffed]];
  facts.forEach(([label, value], index) => {
    write(ctx, label, 900, 372 + index * 38, { size: 19, weight: 500, colour: '#b9c8de' });
    write(ctx, String(value), 1226, 372 + index * 38, { size: 21, weight: 700, align: 'right', colour: '#ffffff' });
  });
  const last = game.levelIndex === game.levels.length - 1;
  button(ctx, buttons, last ? 'Back to the gardens' : 'Next garden', 'Enter', 872, 604, 380, last ? 'title' : 'next', true);
  button(ctx, buttons, 'This night again', 'R', 872, 658, 184, 'restart');
  button(ctx, buttons, 'Gardens', 'Q', 1068, 658, 184, 'title');
  return buttons;
}
