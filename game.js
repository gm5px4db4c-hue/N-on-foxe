// Neon Fox Runner — core game controller (state, update, render, UI glue).

function setText(sel, val) { const el = document.querySelector(sel); if (el) el.textContent = val; }

const OVERLAYS = ['overlay-menu', 'overlay-pause', 'overlay-level', 'overlay-over', 'overlay-win', 'ad-curtain'];

class Game {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = canvas.width;
    this.H = canvas.height;
    this.time = 0;

    this.state = 'menu';
    this.bestScore = 0;
    this.savedLevel = 0;

    this.levelIndex = 0;
    this.score = 0;
    this.coins = 0;
    this.lives = 3;
    this.lastBonus = 0;

    this.level = null;
    this.player = null;
    this.cam = { x: 0, y: 0 };
    this.particles = [];
    this.floats = [];

    this._adActive = false;
    this._adMuteWas = false;

    this._buildBackground();
  }

  // ---------- background ----------
  _buildBackground() {
    this.stars = [];
    for (let i = 0; i < 170; i++) {
      const r = Math.random();
      this.stars.push({
        x: rand(0, 5200), y: rand(0, 430), r: rand(1, 2.4), tw: rand(0, 6.28),
        c: r < 0.5 ? '#bff8ff' : (r < 0.78 ? '#ffd6ea' : '#ffffff'),
      });
    }
    this.cityFar = this._genCity(0, 5200, 180, 330, '#160c34', '#7a3fd0');
    this.cityMid = this._genCity(0, 5200, 110, 230, '#120826', '#ff2e97');
  }
  _genCity(x0, x1, minH, maxH, fill, edge) {
    const arr = [];
    let x = x0;
    while (x < x1) {
      const w = rand(60, 140);
      arr.push({ x, w, h: rand(minH, maxH), fill, edge });
      x += w + rand(8, 38);
    }
    return arr;
  }

  drawBackground(cam) {
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0, 0, 0, this.H);
    g.addColorStop(0, '#0a0420');
    g.addColorStop(0.55, '#0b0628');
    g.addColorStop(1, '#140a32');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);

    // glow disk
    const mg = ctx.createRadialGradient(this.W * 0.8, 170, 10, this.W * 0.8, 170, 280);
    mg.addColorStop(0, 'rgba(255,46,151,0.45)');
    mg.addColorStop(0.5, 'rgba(157,78,221,0.18)');
    mg.addColorStop(1, 'rgba(157,78,221,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, this.W, this.H);
    ctx.fillStyle = '#170a36';
    ellipse(ctx, this.W * 0.8, 170, 52, 52); ctx.fill();

    // stars
    for (const s of this.stars) {
      const x = s.x - cam.x * 0.15;
      if (x < -4 || x > this.W + 4) continue;
      ctx.globalAlpha = 0.4 + 0.5 * Math.sin(this.time * 0.06 + s.tw);
      ctx.fillStyle = s.c;
      ctx.fillRect(x, s.y, s.r, s.r);
    }
    ctx.globalAlpha = 1;

    this._drawCity(this.cityFar, cam, 0.3);
    this._drawCity(this.cityMid, cam, 0.55);
    this._drawGrid(cam);
  }
  _drawCity(list, cam, par) {
    const ctx = this.ctx;
    for (const b of list) {
      const x = b.x - cam.x * par;
      if (x + b.w < 0 || x > this.W) continue;
      const y = this.H - b.h;
      ctx.fillStyle = b.fill;
      ctx.fillRect(x, y, b.w, b.h);
      ctx.strokeStyle = b.edge;
      ctx.shadowColor = b.edge;
      ctx.shadowBlur = 10;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(x, y + 1); ctx.lineTo(x + b.w, y + 1); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = 'rgba(0,240,255,0.13)';
      for (let wy = y + 12; wy < this.H - 10; wy += 18) {
        for (let wx = x + 8; wx < x + b.w - 6; wx += 15) {
          if ((Math.floor(wx) * 7 + Math.floor(wy) * 3) % 5 === 0) ctx.fillRect(wx, wy, 6, 8);
        }
      }
    }
  }
  _drawGrid(cam) {
    const ctx = this.ctx;
    const horizon = this.H - 118;
    ctx.strokeStyle = 'rgba(0,240,255,1)';
    ctx.lineWidth = 1;
    for (let i = 0; i < 7; i++) {
      const y = horizon + i * ((this.H - horizon) / 6);
      ctx.globalAlpha = 0.14 - i * 0.016;
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(this.W, y); ctx.stroke();
    }
    const off = (cam.x * 0.85) % 80;
    for (let x = -off; x < this.W + 80; x += 80) {
      ctx.globalAlpha = 0.10;
      ctx.beginPath();
      ctx.moveTo(x, horizon);
      ctx.lineTo((x - this.W / 2) * 1.7 + this.W / 2, this.H);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- level lifecycle ----------
  loadLevel(i) {
    const def = LEVELS[i];
    this.level = {
      name: def.name,
      width: def.width,
      spawn: def.spawn,
      platforms: def.platforms.map(p => new Platform(p)),
      coins: def.coins.map(c => ({ x: c[0], y: c[1], got: false })),
      enemies: def.enemies.map(e => new Enemy(e)),
      hazards: def.hazards || [],
      goal: def.goal,
    };
    this.player = new Player(this, def.spawn);
    this.levelTimer = 0;
    this.particles = [];
    this.floats = [];
    this.cam = { x: 0, y: 0 };
    this.updateCamera();
    this.updateHUD();
  }

  reloadLevel() {
    const s = this.score, c = this.coins, l = this.lives;
    this.loadLevel(this.levelIndex);
    this.score = s; this.coins = c; this.lives = l;
    this.updateHUD();
  }

  startNewGame() {
    SFX.resume();
    this.levelIndex = 0;
    this.score = 0; this.coins = 0; this.lives = 3;
    this.loadLevel(0);
    this.state = 'playing';
    document.getElementById('hud').classList.remove('hidden');
    this.showOnly(null);
    this.updateHUD();
    CGSDK.gameplayStart();
  }

  continueGame() {
    SFX.resume();
    this.levelIndex = clamp(this.savedLevel, 0, LEVELS.length - 1);
    this.score = 0; this.coins = 0; this.lives = 3;
    this.loadLevel(this.levelIndex);
    this.state = 'playing';
    document.getElementById('hud').classList.remove('hidden');
    this.showOnly(null);
    this.updateHUD();
    CGSDK.gameplayStart();
  }

  // ---------- main update ----------
  update() {
    this.time++;
    if (this.state !== 'playing') return;

    this.levelTimer++;
    const L = this.level;
    const P = this.player;

    for (const p of L.platforms) p.update();
    P.update(L);

    if (P.dying) {
      if (P.dieT > 46) this.afterDeath();
      this.updateParticles();
      this.updateCamera();
      return;
    }

    // fell into a pit
    if (P.y > this.H + 120) { this.killPlayer(); return; }

    // enemies
    for (const e of L.enemies) {
      e.update();
      if (e.dead) continue;
      if (P.invuln <= 0 && aabb(P, e)) {
        const stomp = P.vy > 1.2 && (P.y + P.h) - e.y < 24;
        if (stomp) {
          e.dead = true;
          P.vy = -10;
          P.jumpsLeft = Math.max(P.jumpsLeft, 1);
          this.score += 60;
          this.popText('+60', e.x + e.w / 2, e.y, '#39ff14');
          SFX.stomp();
          this.burst(e.x + e.w / 2, e.y + e.h / 2, '#39ff14', 12);
        } else {
          this.hitPlayer();
          return;
        }
      }
    }

    // coins
    for (const c of L.coins) {
      if (c.got) continue;
      if (aabb(P, { x: c.x - 12, y: c.y - 12, w: 24, h: 24 })) {
        c.got = true;
        this.coins++;
        this.score += 10;
        SFX.coin();
        this.burst(c.x, c.y, '#ffe046', 8);
        this.updateHUD();
      }
    }

    // hazards
    for (const hz of L.hazards) {
      if (P.invuln <= 0 && aabb(P, hz)) { this.hitPlayer(); return; }
    }

    // goal
    if (aabb(P, L.goal)) { this.completeLevel(); return; }

    this.updateParticles();
    this.updateCamera();
  }

  updateParticles() {
    for (const p of this.particles) p.update();
    this.particles = this.particles.filter(p => !p.dead);
    for (const f of this.floats) { f.y -= 0.7; f.life--; }
    this.floats = this.floats.filter(f => f.life > 0);
  }

  updateCamera() {
    if (!this.level) return;
    const target = this.player.x + this.player.w / 2 - this.W * 0.42;
    this.cam.x = clamp(target, 0, Math.max(0, this.level.width - this.W));
    this.cam.y = 0;
  }

  // ---------- damage / death ----------
  hitPlayer() {
    if (this.player.invuln > 0 || this.player.dying) return;
    this.lives--;
    this.updateHUD();
    SFX.hurt();
    this.burst(this.player.x + this.player.w / 2, this.player.y + this.player.h / 2, '#ff2e97', 16);
    this.player.dying = true;
    this.player.dieT = 0;
    this.player.vy = -9;
    this.player.vx = -this.player.facing * 3;
    CGSDK.gameplayStop();
  }

  killPlayer() {
    if (this.player.dying) return;
    this.lives--;
    this.updateHUD();
    SFX.hurt();
    this.player.dying = true;
    this.player.dieT = 40;
    CGSDK.gameplayStop();
  }

  afterDeath() {
    this.player.dying = false;
    if (this.lives <= 0) {
      this.gameOver();
    } else {
      this.reloadLevel();
      this.state = 'playing';
      CGSDK.gameplayStart();
    }
  }

  // ---------- progression ----------
  completeLevel() {
    if (this.state !== 'playing') return;
    this.state = 'levelclear';
    SFX.portal();
    CGSDK.gameplayStop();

    const bonus = Math.max(0, 600 - this.levelTimer) | 0;
    this.lastBonus = bonus;
    this.score += bonus + 100;

    this.savedLevel = Math.max(this.savedLevel, Math.min(this.levelIndex + 1, LEVELS.length - 1));
    if (this.score > this.bestScore) this.bestScore = this.score;
    this.saveProgress();
    this.updateHUD();

    setText('#lvl-coins', this.coins);
    setText('#lvl-bonus', this.lastBonus);
    setText('#lvl-score', this.score);
    const isLast = this.levelIndex >= LEVELS.length - 1;
    setText('#btn-next', isLast ? 'FINISH ▶' : 'NEXT SECTOR ▶');
    this.showOnly('overlay-level');
  }

  nextLevel() {
    if (this._adActive) return;
    const isLast = this.levelIndex >= LEVELS.length - 1;
    this.runAd('midgame', () => {
      if (isLast) { this.winGame(); return; }
      this.levelIndex++;
      this.loadLevel(this.levelIndex);
      this.state = 'playing';
      this.showOnly(null);
      this.updateHUD();
      CGSDK.gameplayStart();
    });
  }

  gameOver() {
    this.state = 'gameover';
    SFX.over();
    CGSDK.gameplayStop();
    if (this.score > this.bestScore) { this.bestScore = this.score; }
    this.saveProgress();
    setText('#over-score', this.score);
    setText('#over-best', this.bestScore);
    this.showOnly('overlay-over');
  }

  revive() {
    if (this._adActive) return;
    this._adActive = true;
    this.showOnly('ad-curtain');
    this._adMuteWas = SFX.muted;
    let done = false;
    const settle = (rewarded) => {
      if (done) return;
      done = true;
      this._adActive = false;
      SFX.setMuted(this._adMuteWas);
      if (rewarded) {
        this.lives = 1;
        this.updateHUD();
        this.reloadLevel();
        this.state = 'playing';
        this.showOnly(null);
        CGSDK.gameplayStart();
      } else {
        this.showOnly('overlay-over');
      }
    };
    CGSDK.requestAd('rewarded', {
      onStart: () => { SFX.setMuted(true); },
      onFinish: () => settle(true),
      onError: () => settle(false),
    });
  }

  winGame() {
    this.state = 'win';
    SFX.win();
    CGSDK.gameplayStop();
    if (this.score > this.bestScore) this.bestScore = this.score;
    this.savedLevel = 0;
    this.saveProgress();
    setText('#win-score', this.score);
    setText('#win-best', this.bestScore);
    this.showOnly('overlay-win');
  }

  // ---------- ads ----------
  runAd(type, after) {
    if (this._adActive) return;
    this._adActive = true;
    this.showOnly('ad-curtain');
    this._adMuteWas = SFX.muted;
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      this._adActive = false;
      SFX.setMuted(this._adMuteWas);
      after();
    };
    CGSDK.requestAd(type, {
      onStart: () => { SFX.setMuted(true); },
      onFinish: finish,
      onError: finish,
    });
  }

  // ---------- pause / menu ----------
  togglePause() {
    if (this.state === 'playing') this.pause();
    else if (this.state === 'paused') this.resume();
  }
  pause() {
    if (this.state !== 'playing') return;
    this.state = 'paused';
    CGSDK.gameplayStop();
    Input.clearAll();
    this.showOnly('overlay-pause');
  }
  resume() {
    if (this.state !== 'paused') return;
    this.state = 'playing';
    this.showOnly(null);
    CGSDK.gameplayStart();
  }
  quitToMenu() {
    this.state = 'menu';
    CGSDK.gameplayStop();
    document.getElementById('hud').classList.add('hidden');
    this.refreshMenu();
    this.showOnly('overlay-menu');
  }

  refreshMenu() {
    setText('#menu-best', this.bestScore);
    const cont = document.getElementById('continue-row');
    if (this.savedLevel > 0) {
      cont.classList.remove('hidden');
      setText('#continue-level', this.savedLevel + 1);
    } else {
      cont.classList.add('hidden');
    }
  }

  // ---------- persistence ----------
  saveProgress() {
    CGSDK.save('best', this.bestScore);
    CGSDK.save('level', this.savedLevel);
  }
  loadProgress() {
    const b = parseInt(CGSDK.load('best'), 10);
    const l = parseInt(CGSDK.load('level'), 10);
    if (!isNaN(b)) this.bestScore = b;
    if (!isNaN(l)) this.savedLevel = clamp(l, 0, LEVELS.length - 1);
  }

  // ---------- ui helpers ----------
  updateHUD() {
    setText('#hud-level-name', this.level ? this.level.name : 'Level 1');
    setText('#hud-coins', this.coins);
    setText('#hud-score', this.score);
    setText('#hud-lives', this.lives);
  }
  showOnly(id) {
    for (const o of OVERLAYS) {
      const el = document.getElementById(o);
      if (!el) continue;
      if (o === id) el.classList.remove('hidden');
      else el.classList.add('hidden');
    }
  }

  burst(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const s = rand(1, 4.2);
      this.particles.push(new Particle(x, y, Math.cos(a) * s, Math.sin(a) * s - 1, color, rand(20, 40), rand(2, 4)));
    }
  }
  jumpDust() {
    const x = this.player.x + this.player.w / 2;
    const y = this.player.y + this.player.h;
    for (let i = 0; i < 6; i++) {
      this.particles.push(new Particle(x, y, rand(-2.2, 2.2), rand(-1, -2.2), '#7fe9ff', rand(12, 22), rand(2, 3)));
    }
  }
  popText(t, x, y, color) {
    this.floats.push({ t, x, y, life: 42, color: color || '#ffffff' });
  }

  // ---------- render ----------
  render() {
    const ctx = this.ctx;
    const cam = this.cam || { x: 0, y: 0 };
    this.drawBackground(cam);

    if (this.level) {
      for (const p of this.level.platforms) this.drawPlatform(p, cam);
      for (const hz of this.level.hazards) this.drawHazard(hz, cam);
      for (const c of this.level.coins) {
        if (!c.got) drawCoin(ctx, c.x - cam.x, c.y - cam.y, this.time * 0.08 + c.x * 0.01);
      }
      const gl = this.level.goal;
      drawGoal(ctx, gl.x + gl.w / 2 - cam.x, gl.y + gl.h / 2 - cam.y, this.time * 0.05);
      for (const e of this.level.enemies) {
        if (e.dead && e.deadT > 16) continue;
        drawEnemy(ctx, e, cam.x, this.time * 0.1);
      }
      for (const p of this.particles) drawParticle(ctx, { ...p, x: p.x - cam.x, y: p.y - cam.y });
      if (this.player) this.player.render(ctx, cam);
      for (const f of this.floats) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, f.life / 42);
        ctx.fillStyle = f.color;
        ctx.shadowColor = f.color;
        ctx.shadowBlur = 10;
        ctx.font = '700 18px Orbitron, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(f.t, f.x - cam.x, f.y - cam.y);
        ctx.restore();
      }
    }
    this.drawOverlayFX();
  }

  drawPlatform(p, cam) {
    const ctx = this.ctx;
    const x = p.x - cam.x, y = p.y - cam.y;
    const color = p.move ? '#ff2e97' : '#00f0ff';
    ctx.fillStyle = 'rgba(10,14,34,0.94)';
    rr(ctx, x, y, p.w, p.h, p.ground ? 10 : 8);
    ctx.fill();
    ctx.shadowColor = color;
    ctx.shadowBlur = 16;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 6, y + 1.6);
    ctx.lineTo(x + p.w - 6, y + 1.6);
    ctx.stroke();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = p.move ? 'rgba(255,46,151,0.22)' : 'rgba(0,240,255,0.18)';
    ctx.lineWidth = 1.5;
    rr(ctx, x + 1.5, y + 1.5, p.w - 3, Math.min(p.h - 3, 58), 8);
    ctx.stroke();
    if (p.move) {
      ctx.fillStyle = 'rgba(255,46,151,0.85)';
      ctx.shadowColor = color; ctx.shadowBlur = 8;
      const cx = x + p.w / 2;
      if (p.move.axis === 'y') { tri(ctx, cx, y + 9, 5, -1); tri(ctx, cx, y + 18, 5, 1); }
      else { tri(ctx, x + 10, y + 13, 5, 0, -1); tri(ctx, x + p.w - 10, y + 13, 5, 0, 1); }
      ctx.shadowBlur = 0;
    }
  }

  drawHazard(hz, cam) {
    const ctx = this.ctx;
    const x = hz.x - cam.x, y = hz.y - cam.y;
    ctx.save();
    ctx.shadowColor = 'rgba(255,46,151,0.9)';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#ff2e97';
    const step = 18;
    for (let sx = x; sx < x + hz.w - 2; sx += step) {
      ctx.beginPath();
      ctx.moveTo(sx, y + hz.h);
      ctx.lineTo(sx + step / 2, y);
      ctx.lineTo(sx + step, y + hz.h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawOverlayFX() {
    const ctx = this.ctx;
    const g = ctx.createRadialGradient(this.W / 2, this.H / 2, this.H * 0.32, this.W / 2, this.H / 2, this.H * 0.78);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(1, 'rgba(0,0,0,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, this.W, this.H);
  }
}

function tri(ctx, cx, cy, s, dirY, dirX) {
  ctx.beginPath();
  if (dirX) {
    ctx.moveTo(cx, cy - s);
    ctx.lineTo(cx + dirX * s, cy);
    ctx.lineTo(cx, cy + s);
  } else {
    ctx.moveTo(cx - s, cy);
    ctx.lineTo(cx + s, cy);
    ctx.lineTo(cx, cy + (dirY || 1) * s);
  }
  ctx.closePath();
  ctx.fill();
}
