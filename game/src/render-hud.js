// The status bar over the garden: which garden, orchids, how the wardens feel, whether Moth can be
// seen, pebbles and the clock, with one line of help along the bottom edge.
import { STAGE } from './config.js';
import { lampInReach } from './moth.js';
import { drawOrchid } from './paint-plants.js';
import { moodOf } from './render-lighting.js';

export const UI = '"Segoe UI", system-ui, sans-serif';
export const DISPLAY = 'Georgia, "Times New Roman", serif';
const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI'];

export function write(ctx, text, x, y, { size = 16, weight = 600, colour = '#e9f2ee', align = 'left', font = UI, outline = 0 } = {}) {
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  if (outline) {
    ctx.lineWidth = outline;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = 'rgba(9,13,30,0.88)';
    ctx.strokeText(text, x, y);
  }
  ctx.fillStyle = colour;
  ctx.fillText(text, x, y);
  return ctx.measureText(text).width;
}

export const clock = (seconds) => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

/** The worst mood in the garden, in words. */
export function gardenMood(watchers) {
  const moods = watchers.map(moodOf);
  if (moods.includes('alarm')) return { words: 'ALARM: break their line of sight', colour: '#ffffff', back: '#c93a2c' };
  if (moods.includes('curious')) return { words: 'CURIOUS: something stirred', colour: '#2a1600', back: '#ffad42' };
  return { words: 'ALL QUIET', colour: '#d9ffe6', back: '#23694d' };
}

/** How visible Moth is right now. */
export function coverOf(moth) {
  if (moth.inFerns) return { words: 'HIDDEN IN FERNS', colour: '#b9ff9c' };
  if (moth.lit) return { words: 'IN THE LIGHT', colour: '#ffd27a' };
  return { words: 'IN THE DARK', colour: '#9cc8ff' };
}

function drawEye(ctx, x, y, colour, shut) {
  ctx.strokeStyle = colour;
  ctx.fillStyle = colour;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(x - 10, y);
  ctx.quadraticCurveTo(x, shut ? y + 8 : y - 9, x + 10, y);
  if (!shut) ctx.quadraticCurveTo(x, y + 9, x - 10, y);
  ctx.stroke();
  if (shut) return;
  ctx.beginPath();
  ctx.arc(x, y, 3.2, 0, 6.3);
  ctx.fill();
}

export function drawStatusBar(ctx, game) {
  const { world } = game;
  const { state, level } = world;
  const back = ctx.createLinearGradient(0, 0, 0, STAGE.barHeight);
  back.addColorStop(0, '#16213a');
  back.addColorStop(1, '#0d1428');
  ctx.fillStyle = back;
  ctx.fillRect(0, 0, STAGE.width, STAGE.barHeight);
  ctx.fillStyle = '#c99c57';
  ctx.fillRect(0, STAGE.barHeight - 2, STAGE.width, 2);

  const named = write(ctx, `${ROMAN[game.levelIndex]}. ${level.name}`, 16, 20, { size: 20, weight: 700, font: DISPLAY, colour: '#fbeccb' });
  state.orchids.forEach((orchid, index) => {
    const x = 16 + named + 34 + index * 30;
    ctx.globalAlpha = orchid.taken ? 1 : 0.28;
    drawOrchid(ctx, x, 20, orchid.taken ? game.time : 0, 0.78);
    ctx.globalAlpha = 1;
  });
  const taken = state.orchids.filter((orchid) => orchid.taken).length;
  write(ctx, `${taken}/${state.orchids.length}`, 16 + named + 26 + state.orchids.length * 30, 20, { size: 17, weight: 700, colour: '#cfeeff' });

  const mood = gardenMood(state.watchers);
  ctx.font = `800 15px ${UI}`;
  const wide = ctx.measureText(mood.words).width + 36;
  ctx.fillStyle = mood.back;
  ctx.beginPath();
  ctx.roundRect(STAGE.width / 2 - wide / 2, 6, wide, 26, 13);
  ctx.fill();
  write(ctx, mood.words, STAGE.width / 2, 19.5, { size: 15, weight: 800, colour: mood.colour, align: 'center' });

  const cover = coverOf(state.moth);
  drawEye(ctx, 866, 20, cover.colour, state.moth.inFerns);
  write(ctx, cover.words, 884, 20, { size: 15, weight: 700, colour: cover.colour });
  for (let index = 0; index < 3; index += 1) {
    ctx.fillStyle = index < state.moth.pebbles ? '#eef2f6' : 'rgba(238,242,246,0.2)';
    ctx.beginPath();
    ctx.ellipse(1062 + index * 19, 20, 7, 5.6, 0.4, 0, 6.3);
    ctx.fill();
  }
  write(ctx, 'pebbles', 1120, 20, { size: 14, colour: '#aebbd0' });
  write(ctx, clock(state.seconds), 1264, 20, { size: 19, weight: 700, align: 'right', colour: state.seconds > level.par ? '#ffc08a' : '#e9f2ee' });
}

/** The line of help: whatever is in reach first, then the garden's lesson while the night is young. */
export function drawHelpLine(ctx, game) {
  const { state, level } = game.world;
  let words = null;
  if (lampInReach(game.world)) words = 'E  snuff this lamp';
  else if (game.hintNote) words = game.hintNote;
  else if (state.seconds < 11) words = level.lesson;
  if (!words) return;
  ctx.font = `600 17px ${UI}`;
  const wide = ctx.measureText(words).width + 40;
  ctx.fillStyle = 'rgba(11,17,36,0.86)';
  ctx.strokeStyle = 'rgba(201,156,87,0.8)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.roundRect(STAGE.width / 2 - wide / 2, STAGE.height - 38, wide, 31, 15);
  ctx.fill();
  ctx.stroke();
  write(ctx, words, STAGE.width / 2, STAGE.height - 22, { size: 17, align: 'center', colour: '#fbeccb' });
}
