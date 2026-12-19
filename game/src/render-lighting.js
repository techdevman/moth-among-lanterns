// Night, and what lights it. Every lamp, lantern and skylight is drawn into a light map that the
// daylight garden is multiplied by, so a dark floor really is the safe floor. The lantern beams on
// top use the same outline that detection uses (vision-cone.js): if the beam touches you, so do they.
import { COLS, ROWS, TILE, WATCHERS } from './config.js';
import { traceBeam } from './vision-cone.js';

const WIDTH = COLS * TILE;
const HEIGHT = ROWS * TILE;
const SCALE = 0.5;

/** Beam colours by mood: calm amber, curious orange, alarmed red. */
export const MOODS = {
  calm: { light: [255, 205, 120], edge: '255,222,150' },
  curious: { light: [255, 158, 62], edge: '255,178,84' },
  alarm: { light: [255, 78, 58], edge: '255,112,92' },
};

export function moodOf(watcher) {
  if (watcher.mode === 'chase' || watcher.mode === 'hoot') return 'alarm';
  if (watcher.mode === 'curious' || watcher.mode === 'look' || watcher.mode === 'search') return 'curious';
  return watcher.suspicion >= 0.3 ? 'curious' : 'calm';
}

function tracePoints(ctx, points, fromX, fromY) {
  ctx.beginPath();
  if (fromX !== undefined) ctx.moveTo(fromX, fromY);
  for (let index = 0; index < points.length; index += 2) ctx.lineTo(points[index], points[index + 1]);
  ctx.closePath();
}

function glow(ctx, x, y, radius, [red, green, blue], strength) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `rgba(${red},${green},${blue},${strength})`);
  gradient.addColorStop(0.45, `rgba(${red},${green},${blue},${strength * 0.52})`);
  gradient.addColorStop(1, `rgba(${red},${green},${blue},0)`);
  ctx.fillStyle = gradient;
}

export function createLighting(world) {
  const map = document.createElement('canvas');
  map.width = WIDTH * SCALE;
  map.height = HEIGHT * SCALE;
  const light = map.getContext('2d');
  const lampPools = world.state.lamps.map((lamp) => traceBeam(world.grid, lamp.x, lamp.y, 0, Math.PI, lamp.radius, 14));
  const flicker = (id, time) => 0.94 + 0.06 * Math.sin(time * 7 + id * 2.1) * Math.sin(time * 3.1 + id);

  function lightMoon(time) {
    for (const [col, row, wide, high] of world.level.moonlight ?? []) {
      const x = col * TILE;
      const y = row * TILE;
      light.save();
      light.shadowColor = 'rgba(150,190,255,0.9)';
      light.shadowBlur = 8;
      light.fillStyle = `rgba(128,168,236,${0.5 + 0.03 * Math.sin(time * 0.7)})`;
      const panes = Math.max(1, Math.round(wide / 1.5));
      const paneWidth = (wide * TILE) / panes;
      for (let pane = 0; pane < panes; pane += 1) {
        light.fillRect(x + pane * paneWidth + 3, y + 3, paneWidth - 6, (high * TILE) / 2 - 5);
        light.fillRect(x + pane * paneWidth + 3, y + (high * TILE) / 2 + 2, paneWidth - 6, (high * TILE) / 2 - 5);
      }
      light.restore();
    }
  }

  function lightLamps(time) {
    for (const lamp of world.state.lamps) {
      if (!lamp.burning) continue;
      tracePoints(light, lampPools[lamp.id]);
      glow(light, lamp.x, lamp.y, lamp.radius, [255, 190, 104], 0.95 * flicker(lamp.id, time));
      light.fill();
    }
  }

  /** The light map for this moment: ambient night, then every light added on top. */
  function drawLightMap(time, beams) {
    light.setTransform(1, 0, 0, 1, 0, 0);
    light.globalCompositeOperation = 'source-over';
    light.fillStyle = world.level.palette.ambient;
    light.fillRect(0, 0, map.width, map.height);
    light.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    light.globalCompositeOperation = 'lighter';
    lightMoon(time);
    lightLamps(time);
    for (const { watcher, lit } of beams) {
      const sight = WATCHERS[watcher.kind];
      tracePoints(light, lit, watcher.x, watcher.y);
      glow(light, watcher.x, watcher.y, sight.range * 1.12, MOODS[moodOf(watcher)].light, 1);
      light.fill();
      light.beginPath();
      light.arc(watcher.x, watcher.y, 46, 0, 6.3);
      glow(light, watcher.x, watcher.y, 46, MOODS[moodOf(watcher)].light, 0.6);
      light.fill();
    }
    for (const orchid of world.state.orchids) {
      if (orchid.taken) continue;
      light.beginPath();
      light.arc(orchid.x, orchid.y, 62, 0, 6.3);
      glow(light, orchid.x, orchid.y, 62, [150, 220, 255], 0.85);
      light.fill();
    }
    const { moth } = world.state;
    light.beginPath();
    light.arc(moth.x, moth.y, 58, 0, 6.3);
    glow(light, moth.x, moth.y, 58, [120, 190, 210], moth.inFerns ? 0.3 : 0.5);
    light.fill();
    for (const gate of world.grid.places.gates) {
      light.beginPath();
      light.arc(gate.x, gate.y, 130, 0, 6.3);
      glow(light, gate.x, gate.y, 130, world.orchidsLeft() === 0 ? [150, 255, 170] : [110, 170, 120], 0.6);
      light.fill();
    }
    return map;
  }

  /** The beam itself over the lit floor: a soft wedge, a crisp edge, and the part suspicion has filled. */
  function drawBeam(ctx, { watcher, sharp }, time) {
    const sight = WATCHERS[watcher.kind];
    const { light: [red, green, blue], edge } = MOODS[moodOf(watcher)];
    tracePoints(ctx, sharp, watcher.x, watcher.y);
    const wash = ctx.createRadialGradient(watcher.x, watcher.y, 6, watcher.x, watcher.y, sight.range);
    wash.addColorStop(0, `rgba(${red},${green},${blue},0.46)`);
    wash.addColorStop(0.6, `rgba(${red},${green},${blue},0.2)`);
    wash.addColorStop(1, `rgba(${red},${green},${blue},0.09)`);
    ctx.fillStyle = wash;
    ctx.fill();
    ctx.strokeStyle = `rgba(${edge},0.62)`;
    ctx.lineWidth = 1.6;
    ctx.stroke();
    if (watcher.suspicion < 0.03) return;
    ctx.save();
    ctx.clip();
    const reach = sight.range * Math.min(1, watcher.suspicion);
    ctx.beginPath();
    ctx.arc(watcher.x, watcher.y, reach, 0, 6.3);
    ctx.fillStyle = `rgba(${red},${Math.round(green * 0.75)},${Math.round(blue * 0.6)},0.3)`;
    ctx.fill();
    ctx.setLineDash([7, 6]);
    ctx.lineDashOffset = -time * 40;
    ctx.strokeStyle = `rgba(${edge},0.95)`;
    ctx.lineWidth = 2.4;
    ctx.stroke();
    ctx.restore();
  }

  function drawLampBloom(ctx, time) {
    for (const lamp of world.state.lamps) {
      if (!lamp.burning) continue;
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 42, 0, 6.3);
      glow(ctx, lamp.x, lamp.y, 42, [255, 206, 128], 0.6 * flicker(lamp.id, time));
      ctx.fill();
    }
  }

  return {
    /** Both outlines of every beam: `sharp` is what is judged, `lit` spills onto the cover it strikes. */
    traceBeams: () => world.state.watchers.map((watcher) => {
      const sight = WATCHERS[watcher.kind];
      return {
        watcher,
        sharp: traceBeam(world.grid, watcher.x, watcher.y, watcher.facing, sight.halfAngle, sight.range),
        lit: traceBeam(world.grid, watcher.x, watcher.y, watcher.facing, sight.halfAngle, sight.range, 14),
      };
    }),
    drawLightMap,
    drawBeam,
    drawLampBloom,
  };
}
