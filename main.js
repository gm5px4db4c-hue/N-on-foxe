// Neon Fox Runner — bootstrap: SDK init, input, UI wiring, fixed-timestep loop.
(function () {
  if ('ontouchstart' in window || navigator.maxTouchPoints > 0) {
    document.body.classList.add('touch');
  }

  const canvas = document.getElementById('game');
  const stage = document.getElementById('stage');
  const game = new Game(canvas);
  window.__game = game;

  function resize() {
    const ww = window.innerWidth, wh = window.innerHeight;
    const ar = 1280 / 720;
    let w = ww, h = ww / ar;
    if (h > wh) { h = wh; w = wh * ar; }
    stage.style.width = Math.floor(w) + 'px';
    stage.style.height = Math.floor(h) + 'px';
  }
  window.addEventListener('resize', resize);
  resize();

  Input.attach();

  const on = (id, fn) => {
    const el = document.getElementById(id);
    if (el) el.addEventListener('click', () => { SFX.resume(); SFX.click(); fn(); });
  };
  on('btn-play', () => game.startNewGame());
  on('btn-continue', () => game.continueGame());
  on('btn-pause', () => game.togglePause());
  on('btn-resume', () => game.resume());
  on('btn-quit', () => game.quitToMenu());
  on('btn-next', () => game.nextLevel());
  on('btn-revive', () => game.revive());
  on('btn-restart', () => game.quitToMenu());
  on('btn-win-restart', () => game.startNewGame());

  const muteBtn = document.getElementById('btn-mute');
  if (muteBtn) {
    muteBtn.addEventListener('click', () => {
      SFX.setMuted(!SFX.muted);
      muteBtn.textContent = SFX.muted ? '🔇' : '♪';
      muteBtn.style.opacity = SFX.muted ? 0.5 : 1;
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyP' || e.code === 'Escape') {
      if (game.state === 'playing') game.pause();
      else if (game.state === 'paused') game.resume();
    }
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && game.state === 'playing') game.pause();
  });

  // fixed-timestep loop (logic at 60Hz, render every frame)
  let last = performance.now();
  let acc = 0;
  function loop(now) {
    let frame = (now - last) / 16.6667;
    last = now;
    if (frame > 4) frame = 4;
    acc += frame;
    let steps = 0;
    while (acc >= 1 && steps < 5) { game.update(); acc -= 1; steps++; }
    if (acc > 1) acc = 1;
    game.render();
    requestAnimationFrame(loop);
  }
  requestAnimationFrame(loop);

  // Platform init (non-blocking; game already runs on the menu)
  CGSDK.init().then(() => {
    CGSDK.loadingStop();
    game.loadProgress();
    game.refreshMenu();
  });
})();
