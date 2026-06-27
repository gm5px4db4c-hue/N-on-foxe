// Neon Fox Runner — the player (a cute neon fox) with double-jump physics.
class Player {
  constructor(game, spawn) {
    this.game = game;
    this.w = 34;
    this.h = 42;
    this.x = spawn.x;
    this.y = spawn.y;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.jumpsLeft = 2;
    this.onGround = false;
    this.invuln = 80;
    this.animTime = 0;
    this.running = false;
    this.dying = false;
    this.dieT = 0;
    this.standing = null;
  }

  update(level) {
    const GRAV = 0.62;

    if (this.dying) {
      this.x += this.vx;
      this.vy += GRAV;
      this.y += this.vy;
      this.animTime += 0.3;
      this.dieT++;
      return;
    }

    const platforms = level.platforms;
    const SPEED = 4.8, ACC = 0.85, FRIC = 0.80, JUMP = -13.2, MAXFALL = 17;

    // ride a moving platform we were standing on
    if (this.standing && this.standing.move) {
      this.x += this.standing.dx;
      this.y += this.standing.dy;
    }
    this.standing = null;

    // horizontal input
    let move = 0;
    if (Input.state.left) move -= 1;
    if (Input.state.right) move += 1;
    if (move !== 0) { this.vx += move * ACC; this.facing = move; this.running = true; }
    else { this.vx *= FRIC; this.running = Math.abs(this.vx) > 0.5; }
    this.vx = clamp(this.vx, -SPEED, SPEED);
    if (Math.abs(this.vx) < 0.06) this.vx = 0;

    // jump (edge-triggered) + double jump
    if (Input.consumeJump() && this.jumpsLeft > 0) {
      this.vy = JUMP;
      this.jumpsLeft--;
      this.onGround = false;
      if (this.jumpsLeft >= 1) SFX.jump(); else SFX.djump();
      this.game.jumpDust();
    }
    // variable jump height
    if (!Input.state.jumpHeld && this.vy < 0) this.vy *= 0.86;

    // gravity
    this.vy += GRAV;
    if (this.vy > MAXFALL) this.vy = MAXFALL;

    // horizontal move + collision
    this.x += this.vx;
    for (const p of platforms) {
      if (aabb(this, p)) {
        if (this.vx > 0) this.x = p.x - this.w;
        else if (this.vx < 0) this.x = p.x + p.w;
        this.vx = 0;
      }
    }
    this.x = clamp(this.x, 0, level.width - this.w);

    // vertical move + collision
    this.onGround = false;
    this.y += this.vy;
    for (const p of platforms) {
      if (aabb(this, p)) {
        if (this.vy > 0) {
          this.y = p.y - this.h;
          this.onGround = true;
          this.standing = p;
          this.jumpsLeft = 2;
        } else if (this.vy < 0) {
          this.y = p.y + p.h;
        }
        this.vy = 0;
      }
    }

    this.animTime += this.running && this.onGround ? 0.32 : 0.12;
    if (this.invuln > 0) this.invuln--;
  }

  render(ctx, cam) {
    if (this.invuln > 0 && Math.floor(this.invuln / 4) % 2 === 0) return;
    const x = Math.round(this.x - cam.x);
    const y = Math.round(this.y - cam.y);
    ctx.save();
    ctx.translate(x + this.w / 2, y + this.h / 2);
    ctx.scale(this.facing < 0 ? -1 : 1, 1);
    const squash = this.onGround && this.running ? 1 + Math.sin(this.animTime) * 0.04 : 1;
    ctx.scale(1, this.dying ? 1.05 : squash);
    drawFox(ctx, this.running && this.onGround, this.animTime);
    ctx.restore();
  }
}

// Draws a cute neon fox centered at the current origin (facing right).
function drawFox(ctx, running, t) {
  const legA = running ? Math.sin(t) * 4 : 0;
  const legB = running ? Math.sin(t + Math.PI) * 4 : 0;
  ctx.lineJoin = 'round';

  // TAIL
  ctx.shadowColor = 'rgba(255,122,24,0.9)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ff7a18';
  ctx.beginPath();
  ctx.moveTo(-9, 2);
  ctx.quadraticCurveTo(-34, 4, -33, -16);
  ctx.quadraticCurveTo(-24, -10, -16, -8);
  ctx.quadraticCurveTo(-12, -4, -9, 2);
  ctx.closePath();
  ctx.fill();
  // tail tip (cyan)
  ctx.shadowColor = 'rgba(0,240,255,0.9)';
  ctx.fillStyle = '#9bf6ff';
  ctx.beginPath();
  ctx.moveTo(-33, -16);
  ctx.quadraticCurveTo(-31, -25, -22, -21);
  ctx.quadraticCurveTo(-27, -12, -33, -16);
  ctx.closePath();
  ctx.fill();

  // LEGS
  ctx.shadowColor = 'rgba(255,122,24,0.7)';
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#e25e0c';
  rr(ctx, -9, 12 + legA, 7, 11, 3); ctx.fill();
  rr(ctx, 5, 12 + legB, 7, 11, 3); ctx.fill();

  // BODY
  ctx.shadowColor = 'rgba(255,122,24,0.85)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = '#ff7a18';
  ellipse(ctx, -1, 2, 16, 14); ctx.fill();
  // belly
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffd9b0';
  ellipse(ctx, 1, 7, 9, 9); ctx.fill();

  // HEAD
  ctx.shadowBlur = 14;
  ctx.shadowColor = 'rgba(255,122,24,0.85)';
  ctx.fillStyle = '#ff7a18';
  ellipse(ctx, 9, -8, 13, 12); ctx.fill();
  // face mask (cream)
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9d2';
  ctx.beginPath();
  ctx.moveTo(9, -15);
  ctx.quadraticCurveTo(21, -7, 16, 2);
  ctx.quadraticCurveTo(9, 4, 4, -2);
  ctx.quadraticCurveTo(4, -11, 9, -15);
  ctx.closePath();
  ctx.fill();

  // EARS
  ctx.shadowBlur = 14;
  ctx.shadowColor = 'rgba(255,122,24,0.85)';
  ctx.fillStyle = '#ff7a18';
  ctx.beginPath(); ctx.moveTo(2, -16); ctx.lineTo(4, -29); ctx.lineTo(13, -18); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(12, -18); ctx.lineTo(20, -28); ctx.lineTo(22, -13); ctx.closePath(); ctx.fill();
  // inner ears (cyan)
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#7fe9ff';
  ctx.beginPath(); ctx.moveTo(5, -17); ctx.lineTo(6, -25); ctx.lineTo(11, -18); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(14, -18); ctx.lineTo(18, -24); ctx.lineTo(20, -14); ctx.closePath(); ctx.fill();

  // NOSE
  ctx.fillStyle = '#2a0d3a';
  ellipse(ctx, 21, -5, 3, 2.4); ctx.fill();
  // EYE (glowing cyan)
  ctx.shadowBlur = 10;
  ctx.shadowColor = 'rgba(0,240,255,0.9)';
  ctx.fillStyle = '#eaffff';
  ellipse(ctx, 11, -9, 3.2, 3.6); ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#06222a';
  ellipse(ctx, 12, -9, 1.5, 2); ctx.fill();
}
