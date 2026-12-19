// Everything tall enough to hide behind, painted once per level: glasshouse walls, clipped hedges,
// planters and urns. Each has a lit top and a darker front face, so cover reads as cover at a glance.
import { COLS, ROWS, TILE } from './config.js';
import { HEDGE, PERCH, PLANTER, URN, WALL } from './grid.js';

const FACE = 13;

function eachTile(grid, kind, visit) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) if (grid.kindAt(col, row) === kind) visit(col, row, col * TILE, row * TILE);
  }
}

function paintWall(ctx, grid, col, row, x, y) {
  const openBelow = row < ROWS - 1 && grid.kindAt(col, row + 1) !== WALL;
  const top = openBelow ? TILE - FACE : TILE;
  ctx.fillStyle = '#dfe8dc';
  ctx.fillRect(x, y, TILE, top);
  const glass = ctx.createLinearGradient(x, y, x + TILE, y + top);
  glass.addColorStop(0, '#8fc0c4');
  glass.addColorStop(0.48, '#6a9ea8');
  glass.addColorStop(0.52, '#a9d4d2');
  glass.addColorStop(1, '#6796a2');
  ctx.fillStyle = glass;
  ctx.fillRect(x + 4, y + 4, 14, top - 8);
  ctx.fillRect(x + 22, y + 4, 14, top - 8);
  if (!openBelow) return;
  ctx.fillStyle = '#8d5f4c';
  ctx.fillRect(x, y + top, TILE, FACE);
  ctx.fillStyle = 'rgba(40,20,20,0.35)';
  ctx.fillRect(x, y + top + 6, TILE, 1.2);
  ctx.fillRect(x + (row % 2 ? 10 : 20), y + top, 1.2, 6);
  ctx.fillRect(x + (row % 2 ? 30 : 4), y + top + 6, 1.2, 7);
  ctx.fillStyle = '#f2f6ea';
  ctx.fillRect(x, y + top - 1.5, TILE, 2);
}

function paintHedge(ctx, grid, col, row, x, y, random) {
  const same = (c, r) => grid.kindAt(c, r) === HEDGE;
  const openBelow = !same(col, row + 1);
  const left = same(col - 1, row) ? 0 : 1.5;
  const right = same(col + 1, row) ? 0 : 1.5;
  const corner = (a, b) => (!a && !b ? 9 : 0);
  const radii = [corner(same(col - 1, row), same(col, row - 1)), corner(same(col + 1, row), same(col, row - 1)),
    corner(same(col + 1, row), !openBelow), corner(same(col - 1, row), !openBelow)];
  ctx.fillStyle = '#234b33';
  ctx.beginPath();
  ctx.roundRect(x + left, y, TILE - left - right, TILE, radii);
  ctx.fill();
  const high = openBelow ? TILE - FACE : TILE;
  ctx.fillStyle = '#4f8f4c';
  ctx.beginPath();
  ctx.roundRect(x + left, y, TILE - left - right, high, radii);
  ctx.fill();
  for (let index = 0; index < 34; index += 1) {
    const leafX = x + random.between(3, TILE - 3);
    const leafY = y + random.between(2, high - 2);
    const height = 1 - (leafY - y) / TILE;
    ctx.fillStyle = random.pick(height > 0.55 ? ['#7cc067', '#68ad5b', '#8fcd74', '#5a9f52'] : ['#4c9150', '#3f8047', '#5ea556']);
    ctx.save();
    ctx.translate(leafX, leafY);
    ctx.rotate(random.between(0, 3.14));
    ctx.beginPath();
    ctx.ellipse(0, 0, random.between(3, 5), random.between(1.6, 2.6), 0, 0, 6.3);
    ctx.fill();
    ctx.restore();
  }
  if (openBelow) {
    for (let index = 0; index < 9; index += 1) {
      ctx.fillStyle = random.pick(['#2f6140', '#285638', '#37704a']);
      ctx.beginPath();
      ctx.ellipse(x + random.between(4, TILE - 4), y + high + random.between(2, FACE - 2), 4, 2.2, random.between(0, 3), 0, 6.3);
      ctx.fill();
    }
  }
  if (random.chance(0.34)) paintBlossom(ctx, x + random.between(9, 31), y + random.between(7, 20), random.pick(['#ffd9e8', '#fff1c9', '#e6dcff']));
}

function paintBlossom(ctx, x, y, colour) {
  ctx.fillStyle = colour;
  for (let petal = 0; petal < 5; petal += 1) {
    ctx.beginPath();
    ctx.arc(x + Math.cos(petal * 1.256) * 2.8, y + Math.sin(petal * 1.256) * 2.8, 2.3, 0, 6.3);
    ctx.fill();
  }
  ctx.fillStyle = '#f3b64a';
  ctx.beginPath();
  ctx.arc(x, y, 1.6, 0, 6.3);
  ctx.fill();
}

/** The connected blocks of planter tiles, as rectangles, so a 2 x 2 planter is one big box. */
function planterBoxes(grid) {
  const boxes = [];
  const used = new Set();
  eachTile(grid, PLANTER, (col, row) => {
    if (used.has(row * COLS + col)) return;
    let wide = 1;
    let high = 1;
    while (grid.kindAt(col + wide, row) === PLANTER) wide += 1;
    while (grid.kindAt(col, row + high) === PLANTER) high += 1;
    for (let r = 0; r < high; r += 1) for (let c = 0; c < wide; c += 1) used.add((row + r) * COLS + col + c);
    boxes.push({ x: col * TILE, y: row * TILE, wide: wide * TILE, high: high * TILE });
  });
  return boxes;
}

function paintPlanter(ctx, box, random) {
  const { x, y, wide, high } = box;
  ctx.fillStyle = '#7c3f2c';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, wide - 4, high - 3, 5);
  ctx.fill();
  ctx.fillStyle = '#d98a5f';
  ctx.beginPath();
  ctx.roundRect(x + 2, y + 2, wide - 4, high - 4 - FACE, 5);
  ctx.fill();
  ctx.fillStyle = '#f0b083';
  ctx.fillRect(x + 6, y + 3, wide - 12, 2);
  ctx.fillStyle = '#4a3229';
  ctx.beginPath();
  ctx.roundRect(x + 8, y + 8, wide - 16, high - 16 - FACE, 4);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,200,160,0.28)';
  for (let slat = x + 14; slat < x + wide - 8; slat += 16) ctx.fillRect(slat, y + high - FACE, 2, FACE - 3);
  const plants = Math.max(1, Math.round((wide * high) / 2600));
  for (let index = 0; index < plants; index += 1) {
    const centreX = x + (wide * (index % 2 === 0 && plants > 1 ? 0.3 : plants > 1 ? 0.7 : 0.5));
    const centreY = y + (high - FACE) * (plants > 2 ? (index < 2 ? 0.32 : 0.7) : 0.5);
    paintPalm(ctx, centreX, centreY, Math.min(26, high * 0.34), random);
  }
}

/** A plant seen from above: a rosette of long leaves, light on the side the moon is. */
function paintPalm(ctx, x, y, size, random) {
  const leaves = 11;
  const turn = random.between(0, 1);
  const hue = random.pick([['#3f8f63', '#7fd08a'], ['#5d9440', '#b4d867'], ['#3b8a80', '#84d6bd']]);
  for (let index = 0; index < leaves; index += 1) {
    const angle = turn + (index / leaves) * 6.283;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = Math.cos(angle - 3.9) > 0 ? hue[1] : hue[0];
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.quadraticCurveTo(size * 0.5, -size * 0.28, size, 0);
    ctx.quadraticCurveTo(size * 0.5, size * 0.28, 0, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,50,40,0.4)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(2, 0);
    ctx.lineTo(size * 0.9, 0);
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#f4d27a';
  ctx.beginPath();
  ctx.arc(x, y, 3, 0, 6.3);
  ctx.fill();
}

function paintUrn(ctx, x, y) {
  const centreX = x + TILE / 2;
  const centreY = y + TILE / 2;
  for (const [radius, colour] of [[18, '#6f6a78'], [16, '#c9c3cf'], [12, '#9d97a6'], [10, '#4d3a3a']]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(centreX, centreY, radius, 0, 6.3);
    ctx.fill();
  }
  for (let petal = 0; petal < 7; petal += 1) paintBlossom(ctx, centreX + Math.cos(petal * 0.9) * 6, centreY + Math.sin(petal * 0.9) * 6, petal % 2 ? '#ffc2dd' : '#ffe9f3');
}

function paintPerch(ctx, x, y) {
  for (const [radius, colour] of [[18, '#5a4a36'], [16, '#b9975a'], [13, '#7d6540']]) {
    ctx.fillStyle = colour;
    ctx.beginPath();
    ctx.arc(x + TILE / 2, y + TILE / 2, radius, 0, 6.3);
    ctx.fill();
  }
}

export function paintCover(ctx, grid, random) {
  eachTile(grid, WALL, (col, row, x, y) => paintWall(ctx, grid, col, row, x, y));
  eachTile(grid, HEDGE, (col, row, x, y) => paintHedge(ctx, grid, col, row, x, y, random));
  for (const box of planterBoxes(grid)) paintPlanter(ctx, box, random);
  eachTile(grid, URN, (col, row, x, y) => paintUrn(ctx, x, y));
  eachTile(grid, PERCH, (col, row, x, y) => paintPerch(ctx, x, y));
}
