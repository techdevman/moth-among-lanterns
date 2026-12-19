// Turns what happens in the world into things seen for a moment: floating words, boot prints, petals,
// a shake and a flash when the alarm goes up, and the half-second of slow time that goes with it.

const WORDS = {
  curious: ['Hm?', '#ffc069', 18],
  alarm: ['SPOTTED!', '#ff6a55', 26],
  hoot: ['HOO-HOO!', '#ff8a60', 24],
  lost: ['Lost them...', '#ffd7a0', 17],
  'close-call': ['Close call', '#9defff', 20],
  orchid: ['Moon orchid!', '#d8f6ff', 20],
  'gate-open': ['The gate is open', '#b9ffc2', 18],
  snuff: ['Snuffed', '#c9d6ff', 16],
  relight: ['Relit', '#ffdc9a', 15],
  bells: ['ting!', '#d9c2ff', 16],
  splash: ['Splash', '#bfeaff', 17],
  clack: ['clack', '#ffffff', 16],
};

export function createEffects(random) {
  const state = { words: [], prints: [], petals: [], shake: 0, flash: 0, slow: 0 };
  const steps = new Map();

  function burst(x, y, colours, count) {
    for (let index = 0; index < count; index += 1) {
      const angle = random.between(0, 6.283);
      const speed = random.between(20, 130);
      state.petals.push({ x, y, dx: Math.cos(angle) * speed, dy: Math.sin(angle) * speed - 30, age: 0, life: random.between(0.6, 1.5), turn: angle, colour: random.pick(colours) });
    }
  }

  return {
    state,
    take(event, watchers) {
      const word = WORDS[event.type];
      if (word) state.words.push({ text: word[0], colour: word[1], size: word[2], x: event.x, y: event.y - 52, age: 0, life: event.type === 'alarm' ? 1.6 : 1.25 });
      if (event.type === 'warden-step') {
        const walker = watchers.find((watcher) => watcher.x === event.x && watcher.y === event.y);
        const side = (steps.get(walker?.id) ?? 1) * -1;
        steps.set(walker?.id, side);
        state.prints.push({ x: event.x, y: event.y, angle: walker?.facing ?? 0, side, age: 0, life: 3.4 });
      } else if (event.type === 'alarm' || event.type === 'hoot') {
        state.shake = 0.42;
        state.flash = 1;
        state.slow = 0.5;
      } else if (event.type === 'orchid') {
        burst(event.x, event.y, ['#ffffff', '#c9efff', '#b992ff'], 26);
      } else if (event.type === 'splash') {
        burst(event.x, event.y, ['#dff6ff', '#8fd3ee'], 16);
      } else if (event.type === 'caught') {
        state.shake = 0.6;
        state.flash = 1;
        burst(event.x, event.y, ['#f4ecd6', '#2d8f9c'], 22);
      }
    },
    step(dt) {
      for (const list of [state.words, state.prints, state.petals]) for (const item of list) item.age += dt;
      for (const petal of state.petals) {
        petal.x += petal.dx * dt;
        petal.y += petal.dy * dt;
        petal.dx *= 1 - 2.2 * dt;
        petal.dy += 50 * dt;
      }
      state.words = state.words.filter((item) => item.age < item.life);
      state.prints = state.prints.filter((item) => item.age < item.life);
      state.petals = state.petals.filter((item) => item.age < item.life);
      state.shake = Math.max(0, state.shake - dt);
      state.flash = Math.max(0, state.flash - dt * 1.6);
      state.slow = Math.max(0, state.slow - dt);
    },
    clear() {
      state.words = [];
      state.prints = [];
      state.petals = [];
      state.shake = 0;
      state.flash = 0;
      state.slow = 0;
    },
  };
}

export function drawPetals(ctx, petals) {
  for (const petal of petals) {
    ctx.save();
    ctx.globalAlpha = 1 - petal.age / petal.life;
    ctx.translate(petal.x, petal.y);
    ctx.rotate(petal.turn + petal.age * 4);
    ctx.fillStyle = petal.colour;
    ctx.beginPath();
    ctx.ellipse(0, 0, 4.6, 2.4, 0, 0, 6.3);
    ctx.fill();
    ctx.restore();
  }
}
