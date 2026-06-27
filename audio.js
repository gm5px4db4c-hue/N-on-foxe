// Neon Fox Runner — lightweight WebAudio SFX + looping background music.
const SFX = (function () {
  let ctx = null;
  let muted = false;

  // --- Background music (HTML5 audio, loops through menu + gameplay) ---
  let music = null;
  let musicWanted = false; // user has triggered playback at least once

  function ensureMusic() {
    if (!music) {
      music = new Audio('assets/music.mp3');
      music.loop = true;
      music.volume = 0.35;
      music.preload = 'auto';
    }
    return music;
  }

  function startMusic() {
    musicWanted = true;
    if (muted) return;
    const m = ensureMusic();
    const p = m.play();
    if (p && p.catch) p.catch(() => {});
  }

  function stopMusic() {
    if (music) music.pause();
  }

  function getCtx() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); }
      catch (e) { ctx = null; }
    }
    return ctx;
  }

  function resume() {
    const c = getCtx();
    if (c && c.state === 'suspended') c.resume();
    startMusic();
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = getCtx();
    if (!c) return;
    const t = c.currentTime;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(1, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  // Start music on the first user gesture (respects autoplay policies).
  function firstGesture() {
    startMusic();
    window.removeEventListener('pointerdown', firstGesture);
    window.removeEventListener('keydown', firstGesture);
  }
  window.addEventListener('pointerdown', firstGesture);
  window.addEventListener('keydown', firstGesture);

  // Pause music while the tab is hidden; resume when visible (unless muted).
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { stopMusic(); }
    else if (!muted && musicWanted) { startMusic(); }
  });

  return {
    jump() { tone(440, 0.16, 'square', 0.10, 720); },
    djump() { tone(620, 0.16, 'square', 0.10, 1020); },
    coin() { tone(900, 0.06, 'square', 0.10); setTimeout(() => tone(1340, 0.09, 'square', 0.10), 55); },
    stomp() { tone(220, 0.16, 'sawtooth', 0.13, 70); },
    hurt() { tone(320, 0.32, 'sawtooth', 0.14, 80); },
    portal() { [523, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.12), i * 70)); },
    win() { [523, 659, 784, 1046, 1318].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'triangle', 0.13), i * 130)); },
    over() { [400, 330, 260, 180].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'sawtooth', 0.13), i * 130)); },
    click() { tone(660, 0.05, 'square', 0.08); },
    setMuted(m) {
      muted = m;
      if (m) { stopMusic(); }
      else if (musicWanted) { startMusic(); }
    },
    get muted() { return muted; },
    startMusic, stopMusic, resume
  };
})();
