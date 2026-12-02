// Keyboard and pointer input. Held keys steer the harvester; one-shot presses
// (start, restart, pause) are queued as bit flags and taken once by the loop, so
// a press landing between two frames is never lost and never counted twice.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;

const STEER_LEFT = new Set(['ArrowLeft', 'KeyA']);
const STEER_RIGHT = new Set(['ArrowRight', 'KeyD']);
const CONFIRM_KEYS = new Set(['Space', 'Enter']);
const PAUSE_KEYS = new Set(['KeyP', 'Escape']);

export function createInput(target) {
  let holdingLeft = false;
  let holdingRight = false;
  let queued = 0;

  window.addEventListener('keydown', (event) => {
    if (STEER_LEFT.has(event.code)) holdingLeft = true;
    else if (STEER_RIGHT.has(event.code)) holdingRight = true;
    else if (CONFIRM_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_CONFIRM;
    } else if (PAUSE_KEYS.has(event.code)) {
      if (!event.repeat) queued |= ACTION_PAUSE;
    } else return;
    event.preventDefault();
  });
  window.addEventListener('keyup', (event) => {
    if (STEER_LEFT.has(event.code)) holdingLeft = false;
    else if (STEER_RIGHT.has(event.code)) holdingRight = false;
  });
  // A key let go while the tab is hidden never sends keyup: drop both on blur.
  window.addEventListener('blur', () => {
    holdingLeft = false;
    holdingRight = false;
  });
  target.addEventListener('pointerdown', () => {
    queued |= ACTION_CONFIRM;
  });

  return {
    /** -1 for left, 1 for right, 0 for neither or both. */
    direction() {
      return (holdingRight ? 1 : 0) - (holdingLeft ? 1 : 0);
    },
    /** The one-shot presses since the last call, as ACTION_* flags. */
    takeActions() {
      const taken = queued;
      queued = 0;
      return taken;
    },
  };
}
