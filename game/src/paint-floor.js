// The ground of a garden, painted once per level in daylight colours: patterned tiles, ponds, fern
// soil and fallen leaves. render-lighting.js turns it into night.
import { COLS, ROWS, TILE } from './config.js';
import { BELLS, FERN_BED, GATE, HEDGE, PERCH, PLANTER, URN, WALL, WATER } from './grid.js';

const CASTS_SHADOW = new Set([WALL, HEDGE, PLANTER, URN, PERCH]);

/** Lighten (amount > 0) or darken a #rrggbb colour. */
export function shade(hex, amount) {
  const value = Number.parseInt(hex.slice(1), 16);
  const mix = (channel) => Math.round(amount > 0 ? channel + (255 - channel) * amount : channel * (1 + amount));
  return `rgb(${mix(value >> 16)},${mix((value >> 8) & 255)},${mix(value & 255)})`;
}

function paintTile(ctx, col, row, palette, random) {
  const x = col * TILE;
  const y = row * TILE;
  const base = (col + row) % 2 === 0 ? palette.stone : palette.stoneAlt;
  ctx.fillStyle = shade(base, random.between(-0.07, 0.07));
  ctx.fillRect(x, y, TILE, TILE);
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(x + 1, y + 1, TILE - 2, 1.5);
  ctx.fillRect(x + 1, y + 1, 1.5, TILE - 2);
  ctx.fillStyle = 'rgba(20,24,40,0.26)';
  ctx.fillRect(x, y + TILE - 1.5, TILE, 1.5);
  ctx.fillRect(x + TILE - 1.5, y, 1.5, TILE);
  if (random.chance(0.12)) {
    ctx.strokeStyle = 'rgba(20,24,40,0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x + random.between(4, 36), y);
    ctx.lineTo(x + random.between(8, 32), y + random.between(14, 26));
    ctx.lineTo(x + random.between(4, 36), y + TILE);
    ctx.stroke();
  }
}

/** The small diamond set where four tiles meet. */
function paintInlay(ctx, x, y, colour) {
  ctx.fillStyle = colour;
  ctx.beginPath();
  ctx.moveTo(x, y - 6);
  ctx.lineTo(x + 6, y);
  ctx.lineTo(x, y + 6);
  ctx.lineTo(x - 6, y);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,24,40,0.4)';
  ctx.lineWidth = 1;
  ctx.stroke();
}

/** One rounded outline round every tile of a kind, so ponds and soil beds read as single shapes. */
function tracePatch(ctx, grid, kind, grow) {
  ctx.beginPath();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (grid.kindAt(col, row) !== kind) continue;
      const joins = (c, r) => grid.kindAt(c, r) === kind;
      const left = joins(col - 1, row);
      const right = joins(col + 1, row);
      const up = joins(col, row - 1);
      const down = joins(col, row + 1);
      const round = (open) => (open ? 15 : 0);
      ctx.roundRect(col * TILE - (left ? 0.5 : grow), row * TILE - (up ? 0.5 : grow),
        TILE + (left ? 0.5 : grow) + (right ? 0.5 : grow), TILE + (up ? 0.5 : grow) + (down ? 0.5 : grow),
        [round(!left && !up), round(!right && !up), round(!right && !down), round(!left && !down)]);
    }
  }
}

function paintPond(ctx, grid, random) {
  tracePatch(ctx, grid, WATER, 2);
  ctx.fillStyle = '#d9d2bd';
  ctx.fill();
  ctx.strokeStyle = '#5d6270';
  ctx.lineWidth = 2;
  ctx.stroke();
  tracePatch(ctx, grid, WATER, -6);
  ctx.fillStyle = '#2f6f8c';
  ctx.fill();
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (grid.kindAt(col, row) !== WATER) continue;
      ctx.fillStyle = 'rgba(120,205,215,0.35)';
      for (let index = 0; index < 2; index += 1) ctx.fillRect(col * TILE + random.between(6, 22), row * TILE + random.between(8, 34), random.between(6, 14), 1.4);
      if (!random.chance(0.42)) continue;
      paintLilyPad(ctx, (col + 0.5) * TILE + random.between(-7, 7), (row + 0.5) * TILE + random.between(-7, 7), random.between(9, 15), random);
    }
  }
}

function paintLilyPad(ctx, x, y, radius, random) {
  const notch = random.between(0, 6.28);
  ctx.fillStyle = 'rgba(10,30,50,0.35)';
  ctx.beginPath();
  ctx.arc(x + 2, y + 3, radius, 0, 6.3);
  ctx.fill();
  ctx.fillStyle = random.pick(['#69b36a', '#5aa464', '#7cbf6b']);
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.arc(x, y, radius, notch + 0.28, notch + 6.0);
  ctx.fill();
  ctx.strokeStyle = 'rgba(225,255,200,0.4)';
  ctx.lineWidth = 1;
  for (let vein = 1; vein < 6; vein += 1) {
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(notch + vein) * radius * 0.85, y + Math.sin(notch + vein) * radius * 0.85);
    ctx.stroke();
  }
  if (!random.chance(0.38)) return;
  for (let petal = 0; petal < 8; petal += 1) {
    ctx.fillStyle = petal % 2 ? '#ffe3f0' : '#ffb9d6';
    ctx.beginPath();
    ctx.ellipse(x + Math.cos(petal * 0.785) * 4, y + Math.sin(petal * 0.785) * 4, 4.4, 2.2, petal * 0.785, 0, 6.3);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd56b';
  ctx.beginPath();
  ctx.arc(x, y, 2.2, 0, 6.3);
  ctx.fill();
}

function scatterLeaves(ctx, grid, random) {
  for (let index = 0; index < 150; index += 1) {
    const x = random.between(TILE, (COLS - 1) * TILE);
    const y = random.between(TILE, (ROWS - 1) * TILE);
    const col = Math.floor(x / TILE);
    const row = Math.floor(y / TILE);
    const nearHedge = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([c, r]) => grid.kindAt(col + c, row + r) === HEDGE);
    if (grid.kindAt(col, row) !== 0 || (!nearHedge && random.chance(0.7))) continue;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(random.between(0, 6.28));
    ctx.fillStyle = random.pick(['#6f9a4f', '#8aa653', '#b98f4a', '#557f46']);
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.2, 1.9, 0, 0, 6.3);
    ctx.fill();
    ctx.restore();
  }
}

/** Soft dark at the foot of everything tall, which is most of what makes the garden look solid. */
function paintContactShadows(ctx, grid) {
  ctx.save();
  ctx.shadowColor = 'rgba(8,12,30,0.75)';
  ctx.shadowBlur = 13;
  ctx.shadowOffsetX = 3;
  ctx.shadowOffsetY = 6;
  ctx.fillStyle = '#101828';
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (CASTS_SHADOW.has(grid.kindAt(col, row))) ctx.fillRect(col * TILE + 2, row * TILE + 2, TILE - 4, TILE - 4);
    }
  }
  ctx.restore();
}

export function paintFloor(ctx, grid, palette, random) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) paintTile(ctx, col, row, palette, random);
  }
  for (let row = 1; row < ROWS; row += 1) {
    for (let col = 1; col < COLS; col += 1) if ((col + row) % 2 === 0) paintInlay(ctx, col * TILE, row * TILE, palette.inlay);
  }
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (grid.kindAt(col, row) !== GATE) continue;
      ctx.fillStyle = '#cfd9a8';
      ctx.fillRect(col * TILE, row * TILE, TILE, TILE);
    }
  }
  for (const [kind, soil, rim] of [[FERN_BED, '#4d6b45', '#2f4632'], [BELLS, '#6a6f58', '#474c45']]) {
    tracePatch(ctx, grid, kind, -2);
    ctx.fillStyle = soil;
    ctx.fill();
    ctx.strokeStyle = rim;
    ctx.lineWidth = 2;
    ctx.stroke();
  }
  paintPond(ctx, grid, random);
  scatterLeaves(ctx, grid, random);
  paintContactShadows(ctx, grid);
}
