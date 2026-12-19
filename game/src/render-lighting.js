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
  calm: { light: [255, 168, 52], edge: '255,206,112' },
  curious: { light: [255, 116, 16], edge: '255,158,58' },
  alarm: { light: [255, 38, 24], edge: '255,104,84' },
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
  const still = document.createElement('canvas');
  still.width = map.width;
  still.height = map.height;
  const stillLight = still.getContext('2d');
  let stillKey = '';
  const lampPools = world.state.lamps.map((lamp) => traceBeam(world.grid, lamp.x, lamp.y, 0, Math.PI, lamp.radius, 14));
  const flicker = (id, time) => 0.94 + 0.06 * Math.sin(time * 7 + id * 2.1) * Math.sin(time * 3.1 + id);

  function lightMoon(target) {
    for (const [col, row, wide, high] of world.level.moonlight ?? []) {
      const x = col * TILE;
      const y = row * TILE;
      target.save();
      target.shadowColor = 'rgba(150,190,255,0.9)';
      target.shadowBlur = 8;
      target.fillStyle = 'rgba(128,168,236,0.5)';
      const panes = Math.max(1, Math.round(wide / 1.5));
      const paneWidth = (wide * TILE) / panes;
      for (let pane = 0; pane < panes; pane += 1) {
        target.fillRect(x + pane * paneWidth + 3, y + 3, paneWidth - 6, (high * TILE) / 2 - 5);
        target.fillRect(x + pane * paneWidth + 3, y + (high * TILE) / 2 + 2, paneWidth - 6, (high * TILE) / 2 - 5);
      }
      target.restore();
    }
  }

  /** The lights that stay put, kept between frames and redrawn only when a lamp or the gate changes. */
  function refreshStillLight() {
    const open = world.orchidsLeft() === 0;
    const key = `${open}${world.state.lamps.map((lamp) => Number(lamp.burning)).join('')}`;
    if (key === stillKey) return;
    stillKey = key;
    stillLight.setTransform(1, 0, 0, 1, 0, 0);
    stillLight.globalCompositeOperation = 'source-over';
    stillLight.fillStyle = world.level.palette.ambient;
    stillLight.fillRect(0, 0, still.width, still.height);
    stillLight.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    stillLight.globalCompositeOperation = 'lighter';
    lightMoon(stillLight);
    for (const lamp of world.state.lamps) {
      if (!lamp.burning) continue;
      tracePoints(stillLight, lampPools[lamp.id]);
      glow(stillLight, lamp.x, lamp.y, lamp.radius, [255, 138, 14], 1);
      stillLight.fill();
    }
    for (const gate of world.grid.places.gates) {
      stillLight.beginPath();
      stillLight.arc(gate.x, gate.y, 130, 0, 6.3);
      glow(stillLight, gate.x, gate.y, 130, open ? [150, 255, 170] : [110, 170, 120], 0.6);
      stillLight.fill();
    }
  }

  /** The light map for this moment: the still lights, then everything that moves added on top. */
  function drawLightMap(time, beams) {
    refreshStillLight();
    light.setTransform(1, 0, 0, 1, 0, 0);
    light.globalCompositeOperation = 'copy';
    light.drawImage(still, 0, 0);
    light.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    light.globalCompositeOperation = 'lighter';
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
    return map;
  }

  /** The beam itself over the lit floor: a soft wedge, a crisp edge, and the part suspicion has filled. */
  function drawBeam(ctx, { watcher, sharp }, time) {
    const sight = WATCHERS[watcher.kind];
    const { light: [red, green, blue], edge } = MOODS[moodOf(watcher)];
    tracePoints(ctx, sharp, watcher.x, watcher.y);
    const wash = ctx.createRadialGradient(watcher.x, watcher.y, 6, watcher.x, watcher.y, sight.range);
    wash.addColorStop(0, `rgba(${red},${green},${blue},0.4)`);
    wash.addColorStop(0.6, `rgba(${red},${green},${blue},0.26)`);
    wash.addColorStop(1, `rgba(${red},${green},${blue},0.18)`);
    ctx.fillStyle = wash;
    ctx.fill();
    ctx.strokeStyle = `rgba(${edge},0.8)`;
    ctx.lineWidth = 2;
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
      for (const [radius, strength] of [[42, 0.6], [112, 0.2]]) {
        ctx.beginPath();
        ctx.arc(lamp.x, lamp.y, radius, 0, 6.3);
        glow(ctx, lamp.x, lamp.y, radius, radius > 50 ? [255, 150, 40] : [255, 206, 128], strength * flicker(lamp.id, time));
        ctx.fill();
      }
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
