// What the garden tells you: patrol trails, footfall rings and boot prints, the exit sign, lamps, the
// arc of a pebble, and the small words that float up when something happens.
import { PEBBLE, TILE } from './config.js';

const RING = { watcher: '255,196,110', moth: '140,230,255', pebble: '255,255,255', bells: '205,170,255' };

/** Each warden's round as a dotted trail with arrows, so a patrol can be learned by looking. */
export function drawPatrolTrails(ctx, world) {
  ctx.save();
  world.patrols.forEach((patrol, id) => {
    if (patrol.length < 2) return;
    const kind = world.level.watchers[id].kind;
    ctx.fillStyle = kind === 'head' ? 'rgba(236,190,255,0.5)' : 'rgba(255,214,140,0.42)';
    patrol.forEach((stop, index) => {
      const next = patrol[(index + 1) % patrol.length];
      const angle = Math.atan2(next.y - stop.y, next.x - stop.x);
      if (index % 4 === 2) {
        ctx.save();
        ctx.translate(stop.x, stop.y);
        ctx.rotate(angle);
        ctx.beginPath();
        ctx.moveTo(7, 0);
        ctx.lineTo(-4, -5);
        ctx.lineTo(-1.5, 0);
        ctx.lineTo(-4, 5);
        ctx.fill();
        ctx.restore();
        return;
      }
      for (const along of [0, 0.5]) {
        ctx.beginPath();
        ctx.arc(stop.x + (next.x - stop.x) * along, stop.y + (next.y - stop.y) * along, 1.9, 0, 6.3);
        ctx.fill();
      }
    });
  });
  ctx.restore();
}

export function drawRipples(ctx, ripples) {
  for (const ripple of ripples) {
    const age = ripple.age / ripple.life;
    const reach = ripple.reach * (1 - (1 - age) * (1 - age));
    const strength = (1 - age) * (ripple.from === 'watcher' ? 0.75 : 0.85);
    ctx.strokeStyle = `rgba(${RING[ripple.from]},${strength})`;
    ctx.lineWidth = ripple.from === 'watcher' ? 2 : 2.6;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, Math.max(1, reach), 0, 6.3);
    ctx.stroke();
    if (ripple.reach < 90) continue;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(ripple.x, ripple.y, Math.max(1, reach * 0.68), 0, 6.3);
    ctx.stroke();
  }
}

/** Moonlight sliding over the ponds: a short bright curve on each water tile, drifting and fading. */
export function drawWaterGlints(ctx, waterTiles, time) {
  ctx.lineWidth = 1.6;
  for (const { x, y, seed } of waterTiles) {
    const phase = (time * 0.32 + seed) % 1;
    ctx.strokeStyle = `rgba(190,232,255,${0.5 * Math.sin(phase * Math.PI)})`;
    ctx.beginPath();
    const left = x - 14 + phase * 12;
    const drop = y - 10 + ((seed * 97) % 1) * 20;
    ctx.moveTo(left, drop);
    ctx.quadraticCurveTo(left + 7, drop - 3, left + 14, drop);
    ctx.stroke();
  }
}

export function drawBootPrints(ctx, prints) {
  for (const print of prints) {
    ctx.save();
    ctx.translate(print.x, print.y);
    ctx.rotate(print.angle);
    ctx.fillStyle = `rgba(255,205,130,${0.5 * (1 - print.age / print.life)})`;
    ctx.beginPath();
    ctx.ellipse(1, print.side * 6, 4.6, 2.5, 0, 0, 6.3);
    ctx.ellipse(-5, print.side * 6, 2, 2, 0, 0, 6.3);
    ctx.fill();
    ctx.restore();
  }
}

export function drawLampPost(ctx, lamp, time) {
  ctx.fillStyle = '#1c2133';
  ctx.beginPath();
  ctx.arc(lamp.x, lamp.y, 12, 0, 6.3);
  ctx.fill();
  ctx.strokeStyle = '#8a7a58';
  ctx.lineWidth = 2;
  ctx.stroke();
  for (let arm = 0; arm < 4; arm += 1) {
    ctx.beginPath();
    ctx.moveTo(lamp.x, lamp.y);
    ctx.lineTo(lamp.x + Math.cos(arm * 1.5708 + 0.785) * 12, lamp.y + Math.sin(arm * 1.5708 + 0.785) * 12);
    ctx.stroke();
  }
  ctx.fillStyle = lamp.burning ? '#fff1c4' : '#39415c';
  ctx.beginPath();
  ctx.arc(lamp.x, lamp.y, 6.5, 0, 6.3);
  ctx.fill();
  if (lamp.burning || lamp.darkFor > 3) return;
  for (let puff = 0; puff < 4; puff += 1) {
    const rise = (lamp.darkFor * 14 + puff * 9) % 38;
    ctx.fillStyle = `rgba(200,210,230,${0.35 * (1 - rise / 38)})`;
    ctx.beginPath();
    ctx.arc(lamp.x + Math.sin(time * 3 + puff) * 4, lamp.y - rise, 3 + rise * 0.14, 0, 6.3);
    ctx.fill();
  }
}

/** The way out: iron doors in the wall, shut until every orchid is in the bag, under a sign that says so. */
export function drawGate(ctx, world, time) {
  const { gates } = world.grid.places;
  const open = world.orchidsLeft() === 0;
  const top = Math.min(...gates.map((gate) => gate.y)) - TILE / 2;
  const left = gates[0].x - TILE / 2;
  const high = gates.length * TILE;
  ctx.save();
  if (open) {
    const glow = ctx.createLinearGradient(left + TILE, 0, left - 90, 0);
    glow.addColorStop(0, `rgba(170,255,180,${0.7 + 0.15 * Math.sin(time * 4)})`);
    glow.addColorStop(1, 'rgba(120,255,160,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.moveTo(left + TILE, top);
    ctx.lineTo(left - 90, top - 22);
    ctx.lineTo(left - 90, top + high + 22);
    ctx.lineTo(left + TILE, top + high);
    ctx.fill();
  }
  ctx.strokeStyle = open ? '#d8ffd0' : '#e8c987';
  ctx.lineWidth = 3;
  for (let half = 0; half < 2; half += 1) {
    const hinge = half === 0 ? top : top + high;
    const way = half === 0 ? 1 : -1;
    for (let bar = 0; bar < 5; bar += 1) {
      ctx.beginPath();
      if (open) {
        ctx.moveTo(left + 5 + bar * 7, hinge);
        ctx.lineTo(left + 5 + bar * 7, hinge + way * 7);
      } else {
        ctx.moveTo(left + 12, hinge + way * (4 + bar * 8));
        ctx.lineTo(left + 32, hinge + way * (4 + bar * 8));
      }
      ctx.stroke();
    }
  }
  if (!open) {
    ctx.strokeRect(left + 12, top + 2, 20, high - 4);
    ctx.fillStyle = '#ffd27a';
    ctx.beginPath();
    ctx.roundRect(left + 13, top + high / 2 - 8, 18, 15, 3);
    ctx.fill();
    ctx.strokeStyle = '#ffd27a';
    ctx.beginPath();
    ctx.arc(left + 22, top + high / 2 - 9, 6, 3.14, 6.28);
    ctx.stroke();
  }
  drawExitSign(ctx, left - 46, top - 34, open, world.orchidsLeft());
  ctx.restore();
}

function drawExitSign(ctx, x, y, open, left) {
  ctx.fillStyle = open ? '#1f7a45' : '#2a2f4a';
  ctx.strokeStyle = open ? '#c9ffd0' : '#e8c987';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, 84, 30, 6);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = open ? '#f2fff0' : '#ffe3ac';
  ctx.font = '800 18px "Segoe UI", system-ui, sans-serif';
  ctx.textBaseline = 'middle';
  ctx.textAlign = 'left';
  ctx.fillText('EXIT', x + 10, y + 16);
  ctx.beginPath();
  ctx.moveTo(x + 60, y + 11);
  ctx.lineTo(x + 70, y + 11);
  ctx.lineTo(x + 70, y + 7);
  ctx.lineTo(x + 78, y + 15);
  ctx.lineTo(x + 70, y + 23);
  ctx.lineTo(x + 70, y + 19);
  ctx.lineTo(x + 60, y + 19);
  ctx.fill();
  if (open) return;
  ctx.font = '600 12px "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'right';
  ctx.strokeStyle = 'rgba(10,14,30,0.8)';
  ctx.lineWidth = 3;
  const words = left === 1 ? '1 orchid to go' : `${left} orchids to go`;
  ctx.strokeText(words, x + 80, y - 9);
  ctx.fillText(words, x + 80, y - 9);
}

/** Where a pebble would fall, and how far its clack would carry. */
export function drawPebbleAim(ctx, moth, landing, time) {
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.75)';
  ctx.lineWidth = 2;
  ctx.setLineDash([5, 7]);
  ctx.lineDashOffset = -time * 30;
  ctx.beginPath();
  ctx.moveTo(moth.x, moth.y);
  ctx.quadraticCurveTo((moth.x + landing.x) / 2, (moth.y + landing.y) / 2 - 46, landing.x, landing.y);
  ctx.stroke();
  ctx.setLineDash([3, 9]);
  ctx.strokeStyle = 'rgba(255,255,255,0.3)';
  ctx.beginPath();
  ctx.arc(landing.x, landing.y, PEBBLE.noise, 0, 6.3);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.ellipse(landing.x, landing.y, 9, 7, 0, 0, 6.3);
  ctx.stroke();
  ctx.restore();
}

export function drawPebbles(ctx, pebbles) {
  for (const pebble of pebbles) {
    const along = Math.min(1, pebble.age / PEBBLE.flight);
    const x = pebble.fromX + (pebble.x - pebble.fromX) * along;
    const y = pebble.fromY + (pebble.y - pebble.fromY) * along - Math.sin(along * Math.PI) * 34;
    ctx.fillStyle = '#eef2f6';
    ctx.strokeStyle = '#12172b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.ellipse(x, y, 4.6, 3.8, 0.4, 0, 6.3);
    ctx.fill();
    ctx.stroke();
  }
}

export function drawFloatingWords(ctx, words) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const word of words) {
    const age = word.age / word.life;
    ctx.globalAlpha = Math.min(1, (1 - age) * 2.5);
    ctx.font = `800 ${word.size}px "Segoe UI", system-ui, sans-serif`;
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(12,16,34,0.85)';
    const y = word.y - 30 * age;
    ctx.strokeText(word.text, word.x, y);
    ctx.fillStyle = word.colour;
    ctx.fillText(word.text, word.x, y);
  }
  ctx.restore();
}

/** Fireflies strung along one safe way round, for anyone who asks for a hint. */
export function drawFireflyTrail(ctx, steps, time) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  steps.forEach((step, index) => {
    const pulse = 0.5 + 0.5 * Math.sin(time * 5 - index * 0.55);
    const x = (step.col + 0.5) * TILE + Math.sin(time * 2 + index * 1.7) * 4;
    const y = (step.row + 0.5) * TILE + Math.cos(time * 1.7 + index) * 4;
    ctx.fillStyle = `rgba(205,255,130,${0.22 + 0.6 * pulse})`;
    ctx.beginPath();
    ctx.arc(x, y, 2 + 2 * pulse, 0, 6.3);
    ctx.fill();
  });
  ctx.restore();
}
