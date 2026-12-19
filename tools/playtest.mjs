// Plays the real page with real key presses and clicks, and fails on the first thing that is not so.
//   node tools/playtest.mjs            does every control do what the pause card says?
//   node tools/playtest.mjs --frames   how long does a frame take? (run it with nothing else going on)
import { openBrowser } from './browser.mjs';

const browser = await openBrowser();
const page = await browser.openPage('');
const game = 'window.__game';
const moth = `${game}.world.state.moth`;
const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const tap = async (code) => {
  await page.key('keyDown', code);
  await page.key('keyUp', code);
};
const onScreen = (name) => page.until(`${game}.screen === '${name}'`, 5);

function check(claim, holds) {
  if (!holds) throw new Error(`not so: ${claim}`);
  console.log(`ok   ${claim}`);
}

/** Hold some keys until Moth has been walking a while, and measure the pace in pixels a second. */
async function paceWhileHolding(...codes) {
  for (const code of codes) await page.key('keyDown', code);
  await pause(250);
  const from = await page.evaluate(`({ x: ${moth}.x, t: ${game}.world.state.seconds })`);
  await pause(350);
  const to = await page.evaluate(`({ x: ${moth}.x, t: ${game}.world.state.seconds, gait: ${moth}.gait })`);
  for (const code of codes) await page.key('keyUp', code);
  return { pace: (to.x - from.x) / (to.t - from.t), gait: to.gait };
}

async function testControls() {
  check('the title comes first', (await page.evaluate(`${game}.screen`)) === 'title');
  await tap('ArrowRight');
  await pause(80);
  check('a locked garden cannot be chosen', (await page.evaluate(`${game}.levelIndex`)) === 0);
  await tap('Enter');
  await onScreen('play');
  check('Enter opens the first garden', true);

  await page.evaluate(`Object.assign(${moth}, { x: 60, y: 580 }), 1`);
  const walk = await paceWhileHolding('KeyD');
  await page.evaluate(`Object.assign(${moth}, { x: 60, y: 580 }), 1`);
  const creep = await paceWhileHolding('ShiftLeft', 'KeyD');
  await page.evaluate(`Object.assign(${moth}, { x: 60, y: 580 }), 1`);
  const run = await paceWhileHolding('Space', 'KeyD');
  check(`creep ${creep.pace.toFixed(0)} < walk ${walk.pace.toFixed(0)} < run ${run.pace.toFixed(0)} px/s`,
    creep.gait === 'creep' && walk.gait === 'walk' && run.gait === 'run' && creep.pace < walk.pace && walk.pace < run.pace);

  await tap('KeyR');
  await page.until(`${game}.world.state.seconds < 1`, 5);
  check('R starts the night again', true);
  await page.mouse('mouseMoved', 300, 330);
  await page.until(`${game}.aim !== null`, 5);
  await page.mouse('mousePressed', 300, 330);
  await page.mouse('mouseReleased', 300, 330);
  await page.until(`${moth}.pebbles === 2`, 5);
  check('a click tosses a pebble', true);

  await tap('Escape');
  await onScreen('paused');
  const held = await page.evaluate(`${game}.world.state.seconds`);
  await pause(200);
  check('Esc stops the clock', held === (await page.evaluate(`${game}.world.state.seconds`)));
  await tap('Escape');
  await onScreen('play');
  await tap('KeyH');
  await page.until(`${game}.hint?.length > 10`, 10);
  check('H calls the fireflies', true);

  await page.evaluate(`(() => { const l = ${game}.world.state.lamps[0]; Object.assign(${moth}, { x: l.x - 40, y: l.y }); return 1; })()`);
  await tap('KeyE');
  await page.until(`!${game}.world.state.lamps[0].burning`, 5);
  check('E snuffs the lamp beside Moth', true);

  await page.evaluate(`(() => { const w = ${game}.world.state.watchers[0]; Object.assign(${moth}, { x: w.x + Math.cos(w.facing) * 70, y: w.y + Math.sin(w.facing) * 70 }); return 1; })()`);
  await page.until(`${game}.world.state.stats.alarms > 0`, 5);
  check('standing in a beam raises the alarm', true);
  await onScreen('caught');
  check('a warden that reaches Moth ends the night', true);
  await pause(500);
  await tap('Enter');
  await onScreen('play');
  check('Enter tries again', true);

  await page.evaluate(`(() => { const { state, grid } = ${game}.world; state.orchids.forEach((o) => { o.taken = true; }); state.watchers.forEach((w) => { w.suspicion = 0; }); Object.assign(state.moth, { x: grid.places.gates[0].x - 42, y: grid.places.gates[0].y }); return 1; })()`);
  await onScreen('getaway');
  check('the gate with every orchid is a getaway', true);
  await pause(500);
  await tap('Enter');
  await page.until(`${game}.screen === 'play' && ${game}.levelIndex === 1`, 5);
  check('the next garden opens', true);
  await tap('Escape');
  await onScreen('paused');
  await tap('KeyQ');
  await onScreen('title');
  const card = { x: 50 + 400 + 100, y: 196 + 60 };
  await page.mouse('mousePressed', card.x, card.y);
  await page.mouse('mouseReleased', card.x, card.y);
  await page.until(`${game}.screen === 'play' && ${game}.levelIndex === 1`, 5);
  check('a click on an open garden enters it', true);
}

async function timeFrames() {
  await page.evaluate(`${game}.progress.unlocked = () => 99`);
  await tap('Digit6');
  await onScreen('play');
  // The gap between frames includes waiting for the display; the work is the time spent inside the loop itself.
  const { gaps, work } = await page.evaluate(`new Promise((resolve) => {
    const gaps = []; const work = []; let last = 0;
    const ask = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (frame) => ask((now) => {
      const began = performance.now();
      frame(now);
      work.push(performance.now() - began);
      gaps.push(now - last);
      last = now;
      if (gaps.length === 320) resolve({ gaps: gaps.slice(20), work: work.slice(20) });
    });
  })`);
  const at = (list, share) => [...list].sort((a, b) => a - b)[Math.floor(list.length * share)].toFixed(1);
  console.log(`the busiest garden: work per frame median ${at(work, 0.5)} ms, slowest in twenty ${at(work, 0.95)} ms; `
    + `gap between frames median ${at(gaps, 0.5)} ms, slowest in twenty ${at(gaps, 0.95)} ms, over 25 ms: ${gaps.filter((gap) => gap > 25).length} of ${gaps.length}`);
}

try {
  await page.until(`${game} && ${game}.cards.length === 6`, 30);
  if (process.argv.includes('--frames')) await timeFrames();
  else await testControls();
  if (browser.problems.length) throw new Error(browser.problems.join('\n'));
} catch (error) {
  console.error(`FAIL ${error.message}`);
  process.exitCode = 1;
} finally {
  await browser.close();
}
