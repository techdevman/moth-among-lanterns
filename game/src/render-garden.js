// Puts a whole garden on the screen in order: the painted ground and cover, the night over it, then
// the people, the beams and the signals on top.
import { COLS, ROWS, TILE } from './config.js';
import { drawPetals } from './effects.js';
import { paintCover } from './paint-cover.js';
import { paintFloor } from './paint-floor.js';
import { drawOrchid, paintBellflowers, paintFerns } from './paint-plants.js';
import { createRandom } from './random.js';
import { drawMoth, drawOwl, drawThought, drawWarden } from './render-characters.js';
import { createLighting } from './render-lighting.js';
import { drawBootPrints, drawFireflyTrail, drawFloatingWords, drawGate, drawLampPost, drawPatrolTrails, drawPebbleAim, drawPebbles, drawRipples, drawWaterGlints } from './render-signals.js';
import { centreOf, WATER } from './grid.js';

export const GARDEN = { width: COLS * TILE, height: ROWS * TILE };

function layer(scale) {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(GARDEN.width * scale);
  canvas.height = Math.round(GARDEN.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  return { canvas, ctx };
}

/** The garden by day, painted once; and its ferns again on their own, to draw over Moth. */
function paintGarden(world, scale) {
  const seed = [...world.level.name].reduce((sum, letter) => sum * 31 + letter.charCodeAt(0), 7) % 100003;
  const day = layer(scale);
  paintFloor(day.ctx, world.grid, world.level.palette, createRandom(seed));
  paintBellflowers(day.ctx, world.grid, createRandom(seed + 1));
  paintFerns(day.ctx, world.grid, createRandom(seed + 2));
  paintCover(day.ctx, world.grid, createRandom(seed + 3));
  const ferns = layer(scale);
  paintFerns(ferns.ctx, world.grid, createRandom(seed + 2));
  ferns.ctx.globalCompositeOperation = 'source-atop';
  ferns.ctx.fillStyle = 'rgba(24,52,92,0.42)';
  ferns.ctx.fillRect(0, 0, GARDEN.width, GARDEN.height);
  return { day: day.canvas, ferns: ferns.canvas };
}

function drawTag(ctx, words, x, y) {
  ctx.save();
  ctx.font = '800 14px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const wide = ctx.measureText(words).width + 18;
  ctx.fillStyle = 'rgba(18,56,36,0.95)';
  ctx.strokeStyle = 'rgba(190,255,160,0.95)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.roundRect(x - wide / 2, y - 11, wide, 22, 11);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#dcffca';
  ctx.fillText(words, x, y + 0.5);
  ctx.restore();
}

/** Moth in the ferns: the cloak shows faintly through the fronds, inside a soft green ring. */
function drawHiddenMoth(ctx, moth, ferns, time) {
  ctx.save();
  drawMoth(ctx, moth, time, 'rgba(190,255,160,1)');
  ctx.globalAlpha = 0.28;
  ctx.beginPath();
  ctx.arc(moth.x, moth.y, 30, 0, 6.3);
  ctx.clip();
  ctx.drawImage(ferns, 0, 0, GARDEN.width, GARDEN.height);
  ctx.restore();
  ctx.save();
  ctx.strokeStyle = 'rgba(190,255,160,0.95)';
  ctx.lineWidth = 2.6;
  ctx.setLineDash([7, 5]);
  ctx.lineDashOffset = time * 12;
  ctx.beginPath();
  ctx.arc(moth.x, moth.y, 31, 0, 6.3);
  ctx.stroke();
  ctx.restore();
  drawTag(ctx, 'HIDDEN', moth.x, moth.y - 46);
}

export function createGardenRenderer(world, scale) {
  const painted = paintGarden(world, scale);
  const lighting = createLighting(world);
  const waterTiles = [];
  for (let index = 0; index < COLS * ROWS; index += 1) {
    const col = index % COLS;
    const row = Math.floor(index / COLS);
    if (world.grid.kindAt(col, row) === WATER) waterTiles.push({ ...centreOf(col, row), seed: ((index * 73) % 101) / 101 });
  }

  /** `view` carries what is not in the world: time, effects, the pebble aim and the hint trail. */
  function draw(ctx, view) {
    const { state } = world;
    const { time, effects } = view;
    const beams = lighting.traceBeams();
    ctx.drawImage(painted.day, 0, 0, GARDEN.width, GARDEN.height);
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(lighting.drawLightMap(time, beams), 0, 0, GARDEN.width, GARDEN.height);
    ctx.globalCompositeOperation = 'source-over';

    drawWaterGlints(ctx, waterTiles, time);
    drawPatrolTrails(ctx, world);
    drawBootPrints(ctx, effects.prints);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.3;
    ctx.drawImage(painted.ferns, 0, 0, GARDEN.width, GARDEN.height);
    ctx.globalAlpha = 1;
    for (const beam of beams) lighting.drawBeam(ctx, beam, time);
    lighting.drawLampBloom(ctx, time);
    ctx.globalCompositeOperation = 'source-over';
    for (const lamp of state.lamps) drawLampPost(ctx, lamp, time);
    if (view.hint) drawFireflyTrail(ctx, view.hint, time);
    drawRipples(ctx, state.ripples);
    drawGate(ctx, world, time);
    for (const orchid of state.orchids) if (!orchid.taken) drawOrchid(ctx, orchid.x, orchid.y, time, 1.34);
    if (view.aim) drawPebbleAim(ctx, state.moth, view.aim, time);
    if (!view.hideMoth) {
      if (state.moth.inFerns) drawHiddenMoth(ctx, state.moth, painted.ferns, time);
      else drawMoth(ctx, state.moth, time);
    }
    for (const watcher of state.watchers) {
      if (watcher.kind === 'owl') drawOwl(ctx, watcher, time);
      else drawWarden(ctx, watcher);
    }
    drawPebbles(ctx, state.pebbles);
    drawPetals(ctx, effects.petals);
    for (const watcher of state.watchers) drawThought(ctx, watcher, time);
    drawFloatingWords(ctx, effects.words);
  }

  /** The empty garden at night, for a card on the title screen. */
  function drawThumbnail(ctx, x, y, width, height) {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x, y, width, height, 8);
    ctx.clip();
    ctx.translate(x, y);
    ctx.scale(width / GARDEN.width, height / GARDEN.height);
    ctx.drawImage(painted.day, 0, 0, GARDEN.width, GARDEN.height);
    const beams = lighting.traceBeams();
    ctx.globalCompositeOperation = 'multiply';
    ctx.drawImage(lighting.drawLightMap(0, beams), 0, 0, GARDEN.width, GARDEN.height);
    ctx.globalCompositeOperation = 'lighter';
    for (const beam of beams) lighting.drawBeam(ctx, beam, 0);
    ctx.restore();
  }

  return { draw, drawThumbnail };
}
