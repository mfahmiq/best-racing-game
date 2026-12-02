// Rainline GP — input: keyboard driving and mouse clicks on the menus.
//
// Arrow keys / WASD drive. Enter starts, R restarts, M mutes, Esc goes
// back to the title. The game also exposes the pointer position and a
// click queue so the menus (car select, buttons) work with the mouse.

export function makeInput() {
  const keys = new Set();
  const clicks = [];
  const input = {
    keys,
    clicks,
    mouseX: 0,
    mouseY: 0,
    // Driving state, read every physics step.
    get steer() {
      const left = keys.has('ArrowLeft') || keys.has('KeyA');
      const right = keys.has('ArrowRight') || keys.has('KeyD');
      return (right ? 1 : 0) - (left ? 1 : 0);
    },
    get throttle() {
      return keys.has('ArrowUp') || keys.has('KeyW') ? 1 : 0;
    },
    get brake() {
      return keys.has('ArrowDown') || keys.has('KeyS') ? 1 : 0;
    },
    pressed(code) {
      return keys.has(code);
    },
    // Consume one click, if any. Returns { x, y } in canvas pixels.
    takeClick() {
      return clicks.shift() ?? null;
    },
  };

  function onKeyDown(e) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) keys.add(e.code);
  }
  function onKeyUp(e) {
    keys.delete(e.code);
  }
  function onBlur() {
    keys.clear();
  }

  input.attach = (canvas) => {
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', onBlur);
    canvas.addEventListener('pointermove', (e) => {
      const r = canvas.getBoundingClientRect();
      input.mouseX = ((e.clientX - r.left) / r.width) * canvas.width;
      input.mouseY = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('pointerdown', (e) => {
      const r = canvas.getBoundingClientRect();
      clicks.push({
        x: ((e.clientX - r.left) / r.width) * canvas.width,
        y: ((e.clientY - r.top) / r.height) * canvas.height,
      });
    });
  };

  input.detach = () => {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    window.removeEventListener('blur', onBlur);
  };

  return input;
}
