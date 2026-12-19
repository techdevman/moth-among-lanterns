// Keyboard and mouse. Held keys become a walking intent; single presses and clicks are queued as
// named commands and taken once, so a tap between two frames is never lost.

const HELD = {
  KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'creep', ShiftRight: 'creep', Space: 'run',
};
const PRESSED = {
  Enter: 'confirm', Space: 'confirm-space', Escape: 'pause', KeyP: 'pause', KeyR: 'restart', KeyE: 'snuff', KeyH: 'hint', KeyM: 'mute', KeyQ: 'leave',
  ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', KeyA: 'left', KeyD: 'right', KeyW: 'up', KeyS: 'down',
  Digit1: 'level-0', Digit2: 'level-1', Digit3: 'level-2', Digit4: 'level-3', Digit5: 'level-4', Digit6: 'level-5',
};

export function createInput(canvas, toStage) {
  const held = new Set();
  let commands = [];
  const pointer = { x: 0, y: 0, idle: 99 };

  window.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    if (HELD[event.code]) held.add(HELD[event.code]);
    if (PRESSED[event.code] && !event.repeat) commands.push({ name: PRESSED[event.code] });
    if (HELD[event.code] || PRESSED[event.code]) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => held.delete(HELD[event.code]));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('pointermove', (event) => {
    Object.assign(pointer, toStage(event.clientX, event.clientY), { idle: 0 });
  });
  canvas.addEventListener('pointerdown', (event) => {
    Object.assign(pointer, toStage(event.clientX, event.clientY), { idle: 0 });
    commands.push({ name: 'click', x: pointer.x, y: pointer.y });
  });

  return {
    pointer,
    intent: () => ({
      x: Number(held.has('right')) - Number(held.has('left')),
      y: Number(held.has('down')) - Number(held.has('up')),
      creep: held.has('creep'),
      run: held.has('run'),
    }),
    takeCommands() {
      const taken = commands;
      commands = [];
      return taken;
    },
  };
}
