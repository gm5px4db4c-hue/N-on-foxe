// Neon Fox Runner — platforms, enemies, particles + their renderers.

class Platform {
  constructor(d) {
    this.x = d.x; this.y = d.y; this.w = d.w; this.h = d.h;
    this.ground = !!d.ground;
    this.move = d.move || null;
    this.ox = d.x; this.oy = d.y;
    this.t = Math.random() * Math.PI * 2;
    this.dx = 0; this.dy = 0;
  }
  update() {
    if (!this.move) { this.dx = 0; this.dy = 0; return; }
    this.t += 0.02 * (this.move.speed || 1);
    const off = Math.sin(this.t) * this.move.range;
    let nx = this.ox, ny = this.oy;
    if (this.move.axis === 'x') nx = this.ox + off; else ny = this.oy + off;
    this.dx = nx - this.x; this.dy = ny - this.y;
    this.x = nx; this.y = ny;
  }
}

class Enemy {
  constructor(d) {
    this.type = d.type || 'crawler';
    this.x = d.x; this.y = d.y;
    this.baseY = d.y;
    this.startX = d.x;
    this.range = Math.max(40, d.range || 80);
    this.w = this.type === 'drone' ? 40 : 42;
    this.h = this.type === 'drone' ? 32 : 30;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.speed = this.type === 'drone' ? 1.9 : 1.5;
    this.dead = false;
    this.deadT = 0;
    this.t = Math.random() * Math.PI * 2;
  }
  update() {
    if (this.dead) { this.deadT++; return; }
    this.x += this.dir * this.speed;
    if (this.x > this.startX + this.range) { this.x = this.startX + this.range; this.dir = -1; }
    if (this.x < this.startX - this.range) { this.x = this.startX - this.range; this.dir = 1; }
    this.t += 0.12;
    if (this.type === 'drone') this.y = this.baseY + Math.sin(this.t) * 10;
  }
}

class Particle {
  constructor(x, y, vx, vy, color, life, size) {
    this.x = x; this.y = y; this.vx = vx; this.vy = vy;
    this.color = color; this.life = life; this.max = life;
    this.size = size || 3; this.grav = 0.12;
  }
  update() {
    this.x += this.vx; this.y += this.vy;
    this.vy += this.grav; this.vx *= 0.98;
    this.life--;
  }
  get dead() { return this.life <= 0; }
}

// ---- renderers ----
function drawCoin(ctx, cx, cy, t) {
  const pulse = 1 + Math.sin(t) * 0.1;
  ctx.save();
  ctx.translate(cx, cy + Math.sin(t) * 2);
  ctx.scale(pulse, pulse);
  ctx.shadowColor = 'rgba(255,224,64,0.9)';
  ctx.shadowBlur = 18;
  ctx.fillStyle = '#ffe046';
  ctx.strokeStyle = '#fff4b0';
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = Math.PI / 3 * i - Math.PI / 2;
    const px = Math.cos(a) * 12, py = Math.sin(a) * 12;
    if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ellipse(ctx, -3, -3, 2.4, 3); ctx.fill();
  ctx.restore();
}

function drawEnemy(ctx, e, camx, t) {
  ctx.save();
  if (e.dead) {
    const k = 1 - e.deadT / 14;
    ctx.globalAlpha = Math.max(0, k);
    ctx.translate(e.x - camx + e.w / 2, e.y + e.h / 2 + e.deadT * 1.6);
    ctx.scale(1 + e.deadT * 0.04, Math.max(0.08, k));
  } else {
    ctx.translate(e.x - camx + e.w / 2, e.y + e.h / 2);
  }

  if (e.type === 'drone') {
    ctx.strokeStyle = 'rgba(0,240,255,0.7)';
    ctx.lineWidth = 2;
    const span = Math.abs(Math.sin(t * 4)) * 6 + 10;
    ctx.beginPath(); ctx.moveTo(-span, -12); ctx.lineTo(span, -12); ctx.stroke();
    ctx.shadowColor = 'rgba(255,46,151,0.9)';
    ctx.shadowBlur = 16;
    ctx.fillStyle = '#2a0820';
    ctx.strokeStyle = '#ff2e97';
    ctx.lineWidth = 2.5;
    ellipse(ctx, 0, 0, 16, 12); ctx.fill(); ctx.stroke();
    ctx.shadowColor = 'rgba(0,240,255,0.9)';
    ctx.fillStyle = '#bff8ff';
    ellipse(ctx, e.dir * 2, -1, 6, 5); ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#06222a';
    ellipse(ctx, e.dir * 3, -1, 2.4, 3); ctx.fill();
  } else {
    ctx.shadowColor = 'rgba(57,255,20,0.85)';
    ctx.shadowBlur = 14;
    ctx.fillStyle = '#0c2a10';
    ctx.strokeStyle = '#39ff14';
    ctx.lineWidth = 2.5;
    rr(ctx, -17, -12, 34, 22, 8); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#39ff14';
    for (let i = -12; i <= 8; i += 8) {
      ctx.beginPath();
      ctx.moveTo(i, -12); ctx.lineTo(i + 4, -19); ctx.lineTo(i + 8, -12);
      ctx.closePath(); ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#eaffff';
    ellipse(ctx, e.dir * 4 - 4, -2, 3, 3); ctx.fill();
    ellipse(ctx, e.dir * 4 + 4, -2, 3, 3); ctx.fill();
    ctx.fillStyle = '#06222a';
    ellipse(ctx, e.dir * 5 - 4, -2, 1.4, 1.7); ctx.fill();
    ellipse(ctx, e.dir * 5 + 4, -2, 1.4, 1.7); ctx.fill();
    ctx.fillStyle = '#1f5a26';
    rr(ctx, -16, 8, 32, 6, 3); ctx.fill();
  }
  ctx.restore();
}

function drawGoal(ctx, cx, cy, t) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.shadowBlur = 26;
  ctx.fillStyle = 'rgba(180,250,255,0.18)';
  ellipse(ctx, 0, 0, 18, 46); ctx.fill();
  for (let i = 0; i < 3; i++) {
    const r = 22 + i * 11 + Math.sin(t * 2 + i) * 3;
    const col = i % 2 ? 'rgba(0,240,255,0.85)' : 'rgba(255,46,151,0.85)';
    ctx.strokeStyle = col;
    ctx.shadowColor = col;
    ctx.shadowBlur = 18;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.6, r, t * 0.6 + i, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.restore();
}

function drawParticle(ctx, p) {
  const a = p.life / p.max;
  ctx.globalAlpha = Math.max(0, a);
  ctx.fillStyle = p.color;
  ctx.shadowColor = p.color;
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.shadowBlur = 0;
}
