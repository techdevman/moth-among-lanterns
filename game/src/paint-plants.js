// The plants that matter to a thief: ferns to hide in, bellflowers that ring, and the moon orchids.
import { COLS, ROWS, TILE } from './config.js';
import { BELLS, FERN_BED } from './grid.js';

function paintFrond(ctx, x, y, angle, length, dark, light) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.strokeStyle = dark;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(length * 0.55, -length * 0.16, length, length * 0.1);
  ctx.stroke();
  for (let along = 0.16; along < 1; along += 0.11) {
    const leaf = (1 - along) * length * 0.36 + 2.4;
    const leafX = along * length;
    const leafY = -Math.sin(along * 3.0) * length * 0.09 + along * along * length * 0.07;
    ctx.fillStyle = along > 0.5 ? light : dark;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.ellipse(leafX + leaf * 0.22, leafY + side * leaf * 0.5, leaf * 0.62, 1.9, side * 0.95, 0, 6.3);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function paintFerns(ctx, grid, random) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (grid.kindAt(col, row) !== FERN_BED) continue;
      const x = (col + 0.5) * TILE + random.between(-3, 3);
      const y = (row + 0.5) * TILE + random.between(-3, 3);
      const turn = random.between(0, 1);
      for (let index = 0; index < 10; index += 1) {
        const inner = index >= 6;
        paintFrond(ctx, x, y, turn + index * (inner ? 1.57 : 1.047) + (inner ? 0.5 : 0), inner ? 14 : random.between(20, 25),
          inner ? '#6fbf58' : '#3f9150', inner ? '#c5f08a' : '#86d46a');
      }
    }
  }
}

export function paintBellflowers(ctx, grid, random) {
  for (let row = 0; row < ROWS; row += 1) {
    for (let col = 0; col < COLS; col += 1) {
      if (grid.kindAt(col, row) !== BELLS) continue;
      for (let index = 0; index < 5; index += 1) {
        const x = col * TILE + random.between(7, 33);
        const y = row * TILE + random.between(8, 34);
        ctx.strokeStyle = '#5c8a55';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(x, y + 7);
        ctx.lineTo(x, y);
        ctx.stroke();
        ctx.fillStyle = random.pick(['#b79bff', '#9f86f2', '#d0b8ff']);
        ctx.beginPath();
        ctx.moveTo(x - 5, y + 2);
        ctx.quadraticCurveTo(x - 4, y - 6, x, y - 6);
        ctx.quadraticCurveTo(x + 4, y - 6, x + 5, y + 2);
        ctx.lineTo(x + 2, y + 0.5);
        ctx.lineTo(x, y + 2.5);
        ctx.lineTo(x - 2, y + 0.5);
        ctx.fill();
        ctx.fillStyle = '#fff3b8';
        ctx.fillRect(x - 0.8, y + 1.6, 1.6, 2);
      }
    }
  }
}

/** A moon orchid, glowing: five pale petals round a violet throat. */
export function drawOrchid(ctx, x, y, time, size = 1) {
  ctx.save();
  ctx.translate(x, y + Math.sin(time * 2 + x) * 1.6);
  ctx.scale(size, size);
  const halo = ctx.createRadialGradient(0, 0, 2, 0, 0, 30);
  halo.addColorStop(0, 'rgba(190,240,255,0.75)');
  halo.addColorStop(1, 'rgba(120,200,255,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(-30, -30, 60, 60);
  for (let petal = 0; petal < 5; petal += 1) {
    ctx.save();
    ctx.rotate(petal * 1.2566 - 1.5708);
    ctx.fillStyle = petal % 2 ? '#d9f4ff' : '#ffffff';
    ctx.strokeStyle = 'rgba(70,130,190,0.65)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(5, -8, 14, -7, 15, 0);
    ctx.bezierCurveTo(14, 7, 5, 8, 0, 0);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }
  ctx.fillStyle = '#b46be0';
  ctx.beginPath();
  ctx.arc(0, 0, 4, 0, 6.3);
  ctx.fill();
  ctx.fillStyle = '#ffe48a';
  ctx.beginPath();
  ctx.arc(0, 1, 1.8, 0, 6.3);
  ctx.fill();
  for (let spark = 0; spark < 3; spark += 1) {
    const angle = time * 0.9 + spark * 2.094;
    ctx.fillStyle = `rgba(230,250,255,${0.45 + 0.4 * Math.sin(time * 4 + spark)})`;
    ctx.fillRect(Math.cos(angle) * 21 - 1, Math.sin(angle) * 21 - 1, 2.2, 2.2);
  }
  ctx.restore();
}
