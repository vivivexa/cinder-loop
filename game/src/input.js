// Keyboard and on-screen pedal input, translated into driving commands.

export function createInput(canvas, toGameCoords) {
  const keys = new Set();
  const pressed = new Set();
  const pedals = { left: false, right: false, gas: false, brake: false, drift: false };
  let pedalRects = [];
  let clickQueue = [];

  window.addEventListener('keydown', (e) => {
    const key = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) e.preventDefault();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
  });
  window.addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur', () => keys.clear());

  function pedalAt(x, y) {
    for (const p of pedalRects) {
      if (x >= p.x && x <= p.x + 76 && y >= p.y && y <= p.y + 62) return p.id;
    }
    return null;
  }
  canvas.addEventListener('pointerdown', (e) => {
    const { x, y } = toGameCoords(e);
    const id = pedalAt(x, y);
    if (id) { pedals[id] = true; canvas.setPointerCapture(e.pointerId); }
    else clickQueue.push({ x, y });
  });
  canvas.addEventListener('pointerup', () => {
    for (const id of Object.keys(pedals)) pedals[id] = false;
  });
  canvas.addEventListener('pointercancel', () => {
    for (const id of Object.keys(pedals)) pedals[id] = false;
  });

  return {
    pedals,
    setPedalRects(rects) { pedalRects = rects; },
    wasPressed(key) { return pressed.has(key); },
    takeClicks() { const c = clickQueue; clickQueue = []; return c; },
    endFrame() { pressed.clear(); },
    driveCommand() {
      const left = keys.has('arrowleft') || keys.has('a') || pedals.left;
      const right = keys.has('arrowright') || keys.has('d') || pedals.right;
      const gas = keys.has('arrowup') || keys.has('w') || pedals.gas;
      const brake = keys.has('arrowdown') || keys.has('s') || pedals.brake;
      const drift = keys.has(' ') || pedals.drift;
      return {
        steer: (right ? 1 : 0) - (left ? 1 : 0),
        throttle: gas ? 1 : 0,
        brake: brake ? 1 : 0,
        handbrake: drift,
      };
    },
    menuDirection() {
      return {
        left: pressed.has('arrowleft') || pressed.has('a'),
        right: pressed.has('arrowright') || pressed.has('d'),
        up: pressed.has('arrowup') || pressed.has('w'),
        down: pressed.has('arrowdown') || pressed.has('s'),
        confirm: pressed.has('enter') || pressed.has(' '),
      };
    },
  };
}
