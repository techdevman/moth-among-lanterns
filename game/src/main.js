// Boot, the window and the one loop: commands are taken every frame, the night advances in fixed
// steps, and the stage is painted to fit the window. ?shot=... stages a screenshot (see shots.js).
import { createGame } from './game.js';
import { createAudio } from './audio.js';
import { STAGE, STEP } from './config.js';
import { createInput } from './input.js';
import { createProgress } from './progress.js';
import { stageShot } from './shots.js';

const LONGEST_FRAME = 0.1;

const canvas = document.getElementById('stage');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const fit = { scale: 1, left: 0, top: 0 };

function fitStage() {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const scale = Math.min(window.innerWidth / STAGE.width, window.innerHeight / STAGE.height);
  fit.scale = scale;
  fit.left = (window.innerWidth - STAGE.width * scale) / 2;
  fit.top = (window.innerHeight - STAGE.height * scale) / 2;
  canvas.width = Math.round(STAGE.width * scale * ratio);
  canvas.height = Math.round(STAGE.height * scale * ratio);
  canvas.style.width = `${STAGE.width * scale}px`;
  canvas.style.height = `${STAGE.height * scale}px`;
}

const toStage = (clientX, clientY) => ({ x: (clientX - fit.left) / fit.scale, y: (clientY - fit.top) / fit.scale });
const paintScale = () => Math.min(2, Math.max(1, canvas.width / STAGE.width));

function paint(host) {
  const scale = canvas.width / STAGE.width;
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  host.draw(ctx);
}

function runLoop(host, input) {
  let spare = 0;
  let last = performance.now();
  let told = '';
  function frame(now) {
    requestAnimationFrame(frame);
    spare += Math.min((now - last) / 1000, LONGEST_FRAME);
    last = now;
    for (const command of input.takeCommands()) host.command(command);
    while (spare >= STEP) {
      host.step(input.intent());
      spare -= STEP;
    }
    host.pointAt(input.pointer);
    paint(host);
    if (told !== host.game.screen) {
      told = host.game.screen;
      status.textContent = { title: 'Title. Choose a garden and press Enter.', play: `Playing ${host.game.world.level.name}.`, paused: 'Paused.', caught: 'Caught. Press Enter to try again.', getaway: 'You got away.' }[told];
    }
  }
  requestAnimationFrame(frame);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && host.game.screen === 'play') host.show('paused');
  });
}

fitStage();
window.addEventListener('resize', fitStage);
const params = new URLSearchParams(window.location.search);
const host = createGame({ progress: createProgress(), audio: createAudio(), scale: paintScale });
if (params.has('shot')) {
  stageShot(params, host);
  paint(host);
  window.__shotReady = true;
} else {
  runLoop(host, createInput(canvas, toStage));
  window.__game = host.game;
}
