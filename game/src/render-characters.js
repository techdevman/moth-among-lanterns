// The people (and the owl) seen from above: wardens with wide hats and lanterns, and Moth in a winged
// cloak. They are drawn after the night falls, so they always stand out from the floor.
import { GAITS } from './config.js';
import { moodOf } from './render-lighting.js';

const INK = '#12172b';

function ellipse(ctx, x, y, rx, ry, fill, stroke, width = 1.6) {
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, 6.3);
  ctx.fillStyle = fill;
  ctx.fill();
  if (!stroke) return;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = width;
  ctx.stroke();
}

const COATS = {
  warden: { coat: '#3d5596', trim: '#7f9be0', hat: '#a83c48', crown: '#cf5660', band: '#ffd27a' },
  head: { coat: '#5b2f63', trim: '#c08bd0', hat: '#e9dcc0', crown: '#fff6df', band: '#c2473f' },
};

function drawLantern(ctx, x, y, mood) {
  const flame = mood === 'alarm' ? '#ff7a5c' : mood === 'curious' ? '#ffb04d' : '#ffe09a';
  const halo = ctx.createRadialGradient(x, y, 1, x, y, 19);
  halo.addColorStop(0, 'rgba(255,240,200,0.95)');
  halo.addColorStop(0.35, mood === 'alarm' ? 'rgba(255,90,60,0.6)' : 'rgba(255,190,90,0.55)');
  halo.addColorStop(1, 'rgba(255,170,80,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(x - 19, y - 19, 38, 38);
  ctx.fillStyle = '#3b2c1e';
  ctx.beginPath();
  ctx.roundRect(x - 5.5, y - 5.5, 11, 11, 2.5);
  ctx.fill();
  ctx.fillStyle = flame;
  ctx.beginPath();
  ctx.roundRect(x - 3.6, y - 3.6, 7.2, 7.2, 1.6);
  ctx.fill();
}

/** A warden from above, facing along +x: boots, coat, the lantern arm, and the hat that gives them away. */
export function drawWarden(ctx, watcher) {
  const look = COATS[watcher.kind];
  const swing = watcher.moving ? Math.sin((watcher.walked / 13) * Math.PI) : 0;
  ctx.save();
  ctx.translate(watcher.x, watcher.y);
  ctx.globalAlpha = 0.45;
  ellipse(ctx, 3, 7, 18, 14, '#050814');
  ctx.globalAlpha = 1;
  ctx.rotate(watcher.facing);
  ctx.scale(1.16, 1.16);
  ellipse(ctx, 4 + swing * 7, -6, 6, 3.6, '#2a1d1a', INK, 1);
  ellipse(ctx, 4 - swing * 7, 6, 6, 3.6, '#2a1d1a', INK, 1);
  ellipse(ctx, 0, 0, 10, 16, look.coat, INK, 2);
  ellipse(ctx, -1, -12.5, 4.4, 3.6, look.band, INK, 1);
  ellipse(ctx, -1, 12.5, 4.4, 3.6, look.band, INK, 1);
  ctx.strokeStyle = look.trim;
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 8, 13.6, 0, 1.9, 4.4);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 8;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(3, 11);
  ctx.lineTo(17, 7);
  ctx.stroke();
  ctx.strokeStyle = look.coat;
  ctx.lineWidth = 5;
  ctx.stroke();
  drawLantern(ctx, 20, 6, moodOf(watcher));
  ellipse(ctx, 0, 0, 12.4, 12.4, look.hat, INK, 2);
  ctx.strokeStyle = 'rgba(255,235,210,0.55)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(0, 0, 10.6, 2.6, 4.9);
  ctx.stroke();
  ellipse(ctx, 0, 0, 7.2, 7.2, look.band, INK, 1);
  ellipse(ctx, 0.4, 0, 5.8, 5.8, look.crown);
  ctx.fillStyle = look.band;
  ctx.beginPath();
  ctx.moveTo(12.4, 0);
  ctx.lineTo(8.2, -2.8);
  ctx.lineTo(8.2, 2.8);
  ctx.fill();
  ctx.restore();
}

/** The clockwork owl: brass rings, a turning head, two lamps for eyes. */
export function drawOwl(ctx, watcher, time) {
  const mood = moodOf(watcher);
  const eye = mood === 'alarm' ? '#ff5a44' : mood === 'curious' ? '#ffae45' : '#ffe79c';
  ctx.save();
  ctx.translate(watcher.x, watcher.y);
  ctx.save();
  ctx.rotate(time * 0.6);
  for (let tooth = 0; tooth < 10; tooth += 1) {
    ctx.rotate(0.6283);
    ctx.fillStyle = '#e0b565';
    ctx.fillRect(14, -2.4, 4.4, 4.8);
  }
  ctx.restore();
  ellipse(ctx, 0, 0, 15, 15, '#8d6a35', INK, 2);
  ctx.rotate(watcher.facing);
  ellipse(ctx, 0, -9, 6, 7, '#b98b48', INK, 1.2);
  ellipse(ctx, 0, 9, 6, 7, '#b98b48', INK, 1.2);
  ellipse(ctx, 1, 0, 11, 11, '#e6bf74', INK, 1.8);
  for (const side of [-1, 1]) {
    ctx.fillStyle = '#b98b48';
    ctx.beginPath();
    ctx.moveTo(-7, side * 6);
    ctx.lineTo(-12, side * 13);
    ctx.lineTo(0, side * 10);
    ctx.fill();
    ellipse(ctx, 6, side * 4.6, 4.4, 4.4, '#fff8e2', INK, 1.2);
    ellipse(ctx, 7, side * 4.6, 2.6, 2.6, eye);
  }
  ctx.fillStyle = '#7a3f22';
  ctx.beginPath();
  ctx.moveTo(15.5, 0);
  ctx.lineTo(9, -2.6);
  ctx.lineTo(9, 2.6);
  ctx.fill();
  ctx.restore();
}

function traceWing(ctx, side, spread, sweep) {
  ctx.beginPath();
  ctx.moveTo(5, side * 3);
  ctx.bezierCurveTo(6, side * (12 + spread), -2 - sweep, side * (21 + spread), -13 - sweep, side * (17 + spread * 0.8));
  ctx.bezierCurveTo(-9 - sweep, side * 11, -13 - sweep, side * 9, -17 - sweep, side * 4);
  ctx.quadraticCurveTo(-8, side * 1, 5, side * 3);
}

/** Moth from above, facing along +x: cloak wings that spread at a run and fold at a creep. */
export function drawMoth(ctx, moth, time, rim = 'rgba(150,240,255,0.95)') {
  const pace = moth.speed / GAITS.run.speed;
  const beat = Math.sin(moth.walked / 9) * pace;
  const spread = moth.gait === 'creep' || moth.gait === 'still' ? -5 + Math.sin(time * 1.8) * 0.8 : beat * 4;
  const sweep = pace * 8;
  ctx.save();
  ctx.translate(moth.x, moth.y);
  ctx.globalAlpha = 0.4;
  ellipse(ctx, 2, 6, 16, 12, '#050814');
  ctx.globalAlpha = 1;
  ctx.rotate(moth.facing);
  ctx.scale(1.12, 1.12);
  ctx.save();
  ctx.shadowColor = rim;
  ctx.shadowBlur = 12;
  for (const side of [-1, 1]) {
    traceWing(ctx, side, spread, sweep);
    ctx.fillStyle = '#f4ecd6';
    ctx.fill();
  }
  ctx.restore();
  for (const side of [-1, 1]) {
    traceWing(ctx, side, spread, sweep);
    ctx.strokeStyle = '#1c4a5a';
    ctx.lineWidth = 1.8;
    ctx.stroke();
    const spotY = side * (12 + spread * 0.7);
    ellipse(ctx, -6 - sweep * 0.7, spotY, 4.4, 3.8, '#2d8f9c', '#1c4a5a', 1);
    ellipse(ctx, -6 - sweep * 0.7, spotY, 1.8, 1.6, '#fbe9a6');
    ctx.strokeStyle = '#1c4a5a';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, side * 2.4);
    ctx.quadraticCurveTo(14, side * 4, 17, side * 9);
    ctx.stroke();
  }
  ellipse(ctx, 2, 0, 8, 7.4, '#2b7a86', '#103844', 1.8);
  ellipse(ctx, 4.4, 0, 4.4, 4.8, '#0d2a36');
  ellipse(ctx, 6, -2, 1.3, 1.3, '#d8fbff');
  ellipse(ctx, 6, 2, 1.3, 1.3, '#d8fbff');
  ctx.restore();
}

/** The bubble over a warden's hat: how sure they are, as a ring that fills, and what they make of it. */
export function drawThought(ctx, watcher, time) {
  const mood = moodOf(watcher);
  const sure = watcher.suspicion;
  if (sure < 0.04 && mood === 'calm') return;
  const alarm = mood === 'alarm';
  const x = watcher.x;
  const y = watcher.y - 37 - (alarm ? Math.abs(Math.sin(time * 9)) * 4 : 0);
  const colour = alarm ? '#ff4d3d' : mood === 'curious' ? '#ffa437' : '#ffe08a';
  ctx.save();
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(x, y, 14, 0, 6.3);
  ctx.moveTo(x - 5, y + 11);
  ctx.lineTo(x, y + 20);
  ctx.lineTo(x + 5, y + 11);
  ctx.fill();
  ctx.lineWidth = 3.4;
  ctx.strokeStyle = 'rgba(255,255,255,0.18)';
  ctx.beginPath();
  ctx.arc(x, y, 11.4, 0, 6.3);
  ctx.stroke();
  ctx.strokeStyle = colour;
  ctx.beginPath();
  ctx.arc(x, y, 11.4, -1.5708, -1.5708 + 6.2832 * Math.max(0.02, sure));
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.font = '800 17px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(alarm ? '!' : '?', x, y + 0.5);
  ctx.restore();
}
