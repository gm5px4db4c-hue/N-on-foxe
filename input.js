// Neon Fox Runner — keyboard + touch input
const Input = (function () {
  const state = {
    left: false,
    right: false,
    jumpHeld: false,
    jumpQueued: false, // edge-triggered jump request
  };

  function press(dir) {
    if (dir === 'left') state.left = true;
    else if (dir === 'right') state.right = true;
    else if (dir === 'jump') {
      if (!state.jumpHeld) state.jumpQueued = true;
      state.jumpHeld = true;
    }
  }
  function release(dir) {
    if (dir === 'left') state.left = false;
    else if (dir === 'right') state.right = false;
    else if (dir === 'jump') state.jumpHeld = false;
  }

  function consumeJump() {
    if (state.jumpQueued) { state.jumpQueued = false; return true; }
    return false;
  }

  function clearAll() {
    state.left = state.right = state.jumpHeld = state.jumpQueued = false;
  }

  function attach() {
    window.addEventListener('keydown', (e) => {
      switch (e.code) {
        case 'ArrowLeft': case 'KeyA': press('left'); break;
        case 'ArrowRight': case 'KeyD': press('right'); break;
        case 'ArrowUp': case 'KeyW': case 'Space': press('jump'); e.preventDefault(); break;
      }
    });
    window.addEventListener('keyup', (e) => {
      switch (e.code) {
        case 'ArrowLeft': case 'KeyA': release('left'); break;
        case 'ArrowRight': case 'KeyD': release('right'); break;
        case 'ArrowUp': case 'KeyW': case 'Space': release('jump'); break;
      }
    });

    const bindTouch = (id, dir) => {
      const el = document.getElementById(id);
      if (!el) return;
      const down = (e) => { e.preventDefault(); SFX.resume(); press(dir); };
      const up = (e) => { e.preventDefault(); release(dir); };
      el.addEventListener('touchstart', down, { passive: false });
      el.addEventListener('touchend', up, { passive: false });
      el.addEventListener('touchcancel', up, { passive: false });
      el.addEventListener('mousedown', down);
      el.addEventListener('mouseup', up);
      el.addEventListener('mouseleave', up);
    };
    bindTouch('tc-left', 'left');
    bindTouch('tc-right', 'right');
    bindTouch('tc-jump', 'jump');
  }

  return { state, consumeJump, clearAll, attach, press, release };
})();
