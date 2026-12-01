/* Game - Magic Lights.
   A cause-and-effect sensory light box. Hold the lamp with the right hand,
   choose an effect and a colour with the left, then move/touch the play side.
   Six effects: Slime, Plasma, Bubbles, Glow Worms, Stars and Ripples.
   No score, no timer, no failure. */
window.MG = window.MG || {};
(function (MG) {
  'use strict';
  var U = MG.U;
  var T = MG.Theme;

  var MODES = [
    { id: 'slime', label: 'Slime' },
    { id: 'plasma', label: 'Plasma' },
    { id: 'bubbles', label: 'Bubbles' },
    { id: 'worms', label: 'Glow Worms' },
    { id: 'stars', label: 'Stars' },
    { id: 'ripples', label: 'Ripples' }
  ];
  var HUES = [0, 28, 52, 120, 172, 208, 270, 330];
  var RAINBOW = HUES.length;

  function Sensory(app) {
    this.mode = 0;
    this.modes = MODES;
    this.modeOpen = false;
    this.grid = null;
    this.modeBtn = null;
    this.palette = [];
    this.paletteIndex = RAINBOW;
    this.effect = null;
    this.paletteBar = null;
    this.blobs = [];
    this.bubbles = [];
    this.particles = [];
    this.worms = [];
    this.rings = [];
    this.plasmaSeeds = [];
    this.plasmaBoost = 0;
    this.bgStars = null;
    this.pointer = null;
    this.lastSound = -9;
    this.brush = 30;
    MG.BaseGame.call(this, app);
    this.id = 'sensory';
    this.title = 'Magic Lights';
  }

  Sensory.prototype = Object.create(MG.BaseGame.prototype);
  Sensory.prototype.constructor = Sensory;

  Sensory.prototype.layout = function () {
    var p = this.inset;
    var palH = U.clamp(p.h * 0.09, 48, 84);

    this.effect = {
      x: p.x + p.w * 0.015,
      y: p.y + p.h * 0.015,
      w: p.w * 0.97,
      h: p.h - palH - p.h * 0.035
    };
    this.paletteBar = {
      x: p.x + p.w * 0.02,
      y: p.y + p.h - palH - p.h * 0.005,
      w: p.w * 0.96,
      h: palH
    };
    this.brush = Math.max(18, Math.min(this.effect.w, this.effect.h) * 0.09 * this.sizeFactor);

    var btn = U.clamp(Math.min(this.effect.w, this.effect.h) * 0.12, 38, 62);
    this.modeBtn = { x: this.effect.x + 12, y: this.effect.y + 12, w: btn, h: btn };

    this.layoutPalette();
    if (!this.bgStars) this.bgStars = T.stars(52, 21);
    if (!this.plasmaSeeds.length) {
      for (var i = 0; i < 6; i++) {
        this.plasmaSeeds.push({
          nx: U.rand(0.15, 0.85),
          ny: U.rand(0.2, 0.8),
          r: U.rand(0.16, 0.3),
          hue: HUES[i % HUES.length],
          sp: U.rand(0.3, 0.9),
          ph: U.rand(0, U.TAU)
        });
      }
    }
    if (this.modeOpen) this.buildGrid();
  };

  Sensory.prototype.layoutPalette = function () {
    var b = this.paletteBar;
    var n = HUES.length + 1;
    var pad = b.h * 0.14;
    var area = b.w - pad * 2;
    var step = area / n;
    this.palette = [];
    for (var i = 0; i < n; i++) {
      var cx = b.x + pad + step * (i + 0.5);
      var cy = b.y + b.h * 0.5;
      var r = Math.min(b.h * 0.31, step * 0.37);
      this.palette.push({ x: cx - r, y: cy - r, w: r * 2, h: r * 2, cx: cx, cy: cy, r: r, index: i });
    }
  };

  Sensory.prototype.enter = function () {
    this.mode = 0;
    this.modeOpen = false;
    this.grid = null;
    this.paletteIndex = RAINBOW;
    this.pointer = null;
    this.lastSound = -9;
    this.resetEffects();
  };

  Sensory.prototype.resetEffects = function () {
    this.blobs.length = 0;
    this.bubbles.length = 0;
    this.particles.length = 0;
    this.worms.length = 0;
    this.rings.length = 0;
    this.plasmaBoost = 0;
  };

  Sensory.prototype.currentHue = function (offset) {
    if (this.paletteIndex >= RAINBOW) return U.rand(0, 360);
    return (HUES[this.paletteIndex] + (offset || 0)) % 360;
  };

  Sensory.prototype.modeId = function () {
    return MODES[this.mode].id;
  };

  /* --------------------------------------------------------------- input */

  Sensory.prototype.activate = function (x, y, info) {
    var deliberate = !info || info.reason === 'touch' || info.reason === 'dwell';

    if (this.modeOpen) {
      if (!deliberate) return true;
      return this.gridTap(x, y);
    }

    if (this.modeBtn && this.hit(this.modeBtn, x, y)) {
      if (deliberate) this.openGrid();
      return true;
    }

    for (var i = 0; i < this.palette.length; i++) {
      if (this.hit(this.palette[i], x, y)) {
        if (deliberate) this.selectColor(this.palette[i].index);
        return true;
      }
    }

    if (U.inRect(x, y, this.effect)) {
      this.touch(x, y, true);
      return true;
    }
    return false;
  };

  Sensory.prototype.hit = function (r, x, y) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  };

  Sensory.prototype.openGrid = function () {
    this.modeOpen = true;
    this.buildGrid();
    MG.Audio.play('tap');
  };

  Sensory.prototype.selectColor = function (index) {
    this.paletteIndex = U.clamp(index, 0, RAINBOW);
    MG.Audio.play('tap');
  };

  Sensory.prototype.selectMode = function (index) {
    this.mode = U.clamp(index, 0, MODES.length - 1);
    this.modeOpen = false;
    this.grid = null;
    this.resetEffects();
    MG.Audio.play('chime', this.mode + 2);
  };

  Sensory.prototype.buildGrid = function () {
    var e = this.effect;
    var panel = {
      x: e.x + e.w * 0.03,
      y: e.y + e.h * 0.03,
      w: e.w * 0.94,
      h: e.h * 0.94
    };
    var headH = panel.h * 0.11;
    var gap = panel.w * 0.02;
    var cols = 3;
    var rows = 2;
    var tileW = (panel.w - gap * (cols + 1)) / cols;
    var tileH = (panel.h - headH - gap * (rows + 1)) / rows;
    var tiles = [];
    for (var i = 0; i < MODES.length; i++) {
      var c = i % cols;
      var r = Math.floor(i / cols);
      tiles.push({
        x: panel.x + gap + c * (tileW + gap),
        y: panel.y + headH + gap + r * (tileH + gap),
        w: tileW,
        h: tileH,
        index: i
      });
    }
    this.grid = {
      panel: panel,
      headH: headH,
      tiles: tiles,
      close: {
        x: panel.x + panel.w - headH * 0.85,
        y: panel.y + headH * 0.12,
        w: headH * 0.7,
        h: headH * 0.7
      }
    };
  };

  Sensory.prototype.gridTap = function (x, y) {
    var g = this.grid;
    if (!g) { this.modeOpen = false; return true; }
    if (this.hit(g.close, x, y)) {
      this.modeOpen = false;
      MG.Audio.play('tap');
      return true;
    }
    for (var i = 0; i < g.tiles.length; i++) {
      if (this.hit(g.tiles[i], x, y)) {
        this.selectMode(g.tiles[i].index);
        return true;
      }
    }
    return true;
  };

  /* -------------------------------------------------------------- effects */

  Sensory.prototype.sound = function () {
    if (this.t - this.lastSound < 0.09) return;
    this.lastSound = this.t;
    var id = this.modeId();
    if (id === 'slime') MG.Audio.play('bubble', this.blobs.length % 6);
    else if (id === 'plasma') MG.Audio.play('bloom', this.rings.length % 8);
    else if (id === 'bubbles') MG.Audio.play('bubble', this.bubbles.length % 6);
    else if (id === 'worms') MG.Audio.play('chime', this.worms.length + 1);
    else if (id === 'stars') MG.Audio.play('sparkle');
    else MG.Audio.play('chime', this.rings.length % 8);
  };

  Sensory.prototype.touch = function (x, y, burst) {
    var id = this.modeId();
    var n = burst ? 3 : 1;
    if (this.calm) n = Math.max(1, Math.ceil(n * 0.6));
    if (id === 'slime') this.spawnSlime(x, y, n + 1);
    else if (id === 'bubbles') this.spawnBubbles(x, y, n + 1);
    else if (id === 'stars') this.burstStars(x, y, burst ? 16 : 4);
    else if (id === 'worms') this.spawnWorm(x, y);
    else if (id === 'ripples') this.addRing(x, y, burst ? 2 : 1);
    else if (id === 'plasma') {
      this.plasmaBoost = Math.min(1, this.plasmaBoost + 0.35);
      this.addRing(x, y, 1);
    }
    this.sound();
  };

  Sensory.prototype.spawnSlime = function (x, y, n) {
    var cap = this.calm ? 34 : 58;
    for (var i = 0; i < n && this.blobs.length < cap; i++) {
      var r = this.brush * U.rand(0.45, 0.8);
      this.blobs.push({
        x: x + U.rand(-r * 0.4, r * 0.4),
        y: y + U.rand(-r * 0.4, r * 0.4),
        vx: U.rand(-16, 16),
        vy: U.rand(-22, 4),
        r: r,
        hue: this.currentHue(U.rand(-12, 12)),
        ph: U.rand(0, U.TAU),
        age: 0,
        life: U.rand(2.2, 4.2)
      });
    }
  };

  Sensory.prototype.spawnBubbles = function (x, y, n) {
    var cap = this.calm ? 30 : 46;
    for (var i = 0; i < n && this.bubbles.length < cap; i++) {
      var r = this.brush * U.rand(0.18, 0.42);
      this.bubbles.push({
        x: x + U.rand(-r, r),
        y: y + U.rand(-r * 0.5, r * 0.5),
        r: r,
        vy: -U.rand(22, 46),
        hue: this.currentHue(U.rand(-18, 18)),
        ph: U.rand(0, U.TAU),
        age: 0
      });
    }
  };

  Sensory.prototype.burstStars = function (x, y, n) {
    var cap = this.calm ? 110 : 190;
    for (var i = 0; i < n && this.particles.length < cap; i++) {
      var a = U.rand(0, U.TAU);
      var sp = U.rand(30, 190);
      this.particles.push({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: U.rand(10, 70),
        r: U.rand(2.5, 6) * (this.sizeFactor || 1),
        hue: this.currentHue(U.rand(-20, 20)),
        life: U.rand(0.6, 1.8),
        age: 0,
        star: Math.random() < 0.35
      });
    }
  };

  Sensory.prototype.spawnWorm = function (x, y) {
    if (this.worms.length >= 3) this.worms.shift();
    var pts = [];
    for (var i = 0; i < 16; i++) pts.push({ x: x, y: y });
    this.worms.push({
      pts: pts,
      x: x, y: y,
      hue: this.currentHue(U.rand(-16, 16)),
      ph: U.rand(0, U.TAU),
      age: 0
    });
  };

  Sensory.prototype.addRing = function (x, y, n) {
    for (var i = 0; i < n && this.rings.length < 16; i++) {
      this.rings.push({
        x: x, y: y,
        r: this.brush * U.rand(0.2, 0.5),
        age: 0,
        life: U.rand(0.9, 1.8),
        hue: this.currentHue(U.rand(-10, 10)),
        delay: i * 0.08
      });
    }
  };

  Sensory.prototype.pointerEffect = function (p, dt) {
    if (!U.inRect(p.x, p.y, this.effect)) return;
    if (p._senseT === undefined) p._senseT = 0;
    p._senseT += dt;
    var id = this.modeId();
    if (id === 'slime' && p._senseT > 0.045) {
      p._senseT = 0;
      this.spawnSlime(p.x, p.y, 1);
      this.sound();
    } else if (id === 'bubbles' && p._senseT > 0.11) {
      p._senseT = 0;
      this.spawnBubbles(p.x, p.y, 1);
    } else if (id === 'stars' && p._senseT > 0.075) {
      p._senseT = 0;
      this.burstStars(p.x, p.y, 3);
    } else if (id === 'ripples' && p._senseT > 0.16) {
      p._senseT = 0;
      this.addRing(p.x, p.y, 1);
    }
  };

  /* --------------------------------------------------------------- update */

  Sensory.prototype.update = function (dt) {
    MG.BaseGame.prototype.update.call(this, dt);
    var list = this.app.playPointers();
    this.pointer = null;
    for (var i = 0; i < list.length; i++) {
      if (U.inRect(list[i].x, list[i].y, this.effect)) { this.pointer = list[i]; break; }
    }

    if (!this.modeOpen) {
      for (var p = 0; p < list.length; p++) this.pointerEffect(list[p], dt);
    }

    var id = this.modeId();
    var motion = 0.5 + 0.5 * this.motion;
    var i2;

    /* Slime: viscous blobs that spread and settle. */
    for (i2 = this.blobs.length - 1; i2 >= 0; i2--) {
      var b = this.blobs[i2];
      b.age += dt;
      b.vx *= (1 - dt * 1.4);
      b.vy *= (1 - dt * 1.4);
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += dt * this.brush * 0.03;
      if (b.age >= b.life) this.blobs.splice(i2, 1);
    }

    /* Bubbles rise and wobble. */
    for (i2 = this.bubbles.length - 1; i2 >= 0; i2--) {
      var bb = this.bubbles[i2];
      bb.age += dt;
      bb.y += bb.vy * dt * motion;
      bb.x += Math.sin(this.t * 1.6 + bb.ph) * 14 * dt;
      if (bb.y + bb.r < this.effect.y - 10) this.bubbles.splice(i2, 1);
    }

    /* Stars fall and twinkle. */
    for (i2 = this.particles.length - 1; i2 >= 0; i2--) {
      var pt = this.particles[i2];
      pt.age += dt;
      pt.vy += pt.g * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.age >= pt.life) this.particles.splice(i2, 1);
    }

    /* Worm heads follow the pointer (or drift) and leave a glowing body. */
    for (i2 = 0; i2 < this.worms.length; i2++) {
      var w = this.worms[i2];
      w.age += dt;
      var head = w.pts[0];
      var tx = this.pointer ? this.pointer.x : this.effect.x + this.effect.w * (0.5 + Math.sin(this.t + w.ph) * 0.25);
      var ty = this.pointer ? this.pointer.y : this.effect.y + this.effect.h * (0.5 + Math.cos(this.t * 0.8 + w.ph) * 0.25);
      head.x = U.approach(head.x, tx, 5.5, dt);
      head.y = U.approach(head.y, ty, 5.5, dt);
      var prev = head;
      for (var k = 1; k < w.pts.length; k++) {
        var q = w.pts[k];
        q.x = U.approach(q.x, prev.x + Math.sin(this.t * 3 + k * 0.5 + w.ph) * 2.5, 16, dt);
        q.y = U.approach(q.y, prev.y + Math.cos(this.t * 3 + k * 0.5 + w.ph) * 2.5, 16, dt);
        prev = q;
      }
    }

    /* Expanding ripples. */
    for (i2 = this.rings.length - 1; i2 >= 0; i2--) {
      var ring = this.rings[i2];
      if (ring.delay > 0) { ring.delay -= dt; continue; }
      ring.age += dt;
      if (ring.age >= ring.life) this.rings.splice(i2, 1);
    }

    if (this.plasmaBoost > 0) this.plasmaBoost = Math.max(0, this.plasmaBoost - dt * 0.5);
  };

  /* ----------------------------------------------------------------- draw */

  Sensory.prototype.draw = function (ctx) {
    var e = this.effect;
    var i;

    var bg = ctx.createLinearGradient(0, e.y, 0, e.y + e.h);
    bg.addColorStop(0, '#05050f');
    bg.addColorStop(0.55, '#0c0a1d');
    bg.addColorStop(1, '#15102a');
    ctx.fillStyle = bg;
    ctx.fillRect(e.x, e.y, e.w, e.h);

    /* slow nebula wash in the current colour family */
    var hue = this.paletteIndex >= RAINBOW ? (this.t * 18) % 360 : HUES[this.paletteIndex];
    this.glow(ctx, e.x + e.w * 0.28, e.y + e.h * 0.65, e.w * 0.5, hue, 80, 55, 0.1, 0.5);
    this.glow(ctx, e.x + e.w * 0.75, e.y + e.h * 0.3, e.w * 0.42, hue + 90, 80, 55, 0.07, 0.5);

    /* faint fixed star field */
    if (this.bgStars) {
      for (i = 0; i < this.bgStars.length; i++) {
        var st = this.bgStars[i];
        var tw = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(this.t * st.sp + st.ph));
        ctx.globalAlpha = tw * 0.5;
        ctx.fillStyle = '#dfe8ff';
        ctx.beginPath();
        ctx.arc(e.x + st.nx * e.w, e.y + st.ny * e.h, st.r, 0, U.TAU);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    var id = this.modeId();
    if (id === 'slime') this.drawSlime(ctx);
    else if (id === 'plasma') this.drawPlasma(ctx, hue);
    else if (id === 'bubbles') this.drawBubbles(ctx);
    else if (id === 'worms') this.drawWorms(ctx);
    else if (id === 'stars') this.drawStars(ctx);
    else this.drawRipples(ctx);

    this.drawPointerGlow(ctx);
    this.drawModeButton(ctx);
    this.drawPalette(ctx);
    if (this.modeOpen) this.drawGrid(ctx);
  };

  Sensory.prototype.glow = function (ctx, x, y, r, hue, sat, lum, alpha, mid) {
    if (r <= 0 || alpha <= 0) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, U.hsl(hue, sat, lum, alpha));
    g.addColorStop(mid === undefined ? 0.42 : mid, U.hsl(hue, sat, lum, alpha * 0.26));
    g.addColorStop(1, U.hsl(hue, sat, lum, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  Sensory.prototype.drawSlime = function (ctx) {
    var i;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (i = 0; i < this.blobs.length; i++) {
      var b = this.blobs[i];
      var t = U.clamp(b.age / b.life, 0, 1);
      var r = b.r * (1 - t * 0.25);
      var a = (1 - t * t) * 0.75;
      var g = ctx.createRadialGradient(b.x - r * 0.3, b.y - r * 0.35, r * 0.08, b.x, b.y, r * 1.2);
      g.addColorStop(0, U.hsl(b.hue, 100, 88, a));
      g.addColorStop(0.4, U.hsl(b.hue, 92, 64, a * 0.75));
      g.addColorStop(1, U.hsl(b.hue + 18, 90, 48, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(b.x, b.y, r * 1.2, 0, U.TAU);
      ctx.fill();
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(b.x - r * 0.32, b.y - r * 0.38, r * 0.16, 0, U.TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  Sensory.prototype.drawPlasma = function (ctx, baseHue) {
    var e = this.effect;
    var boost = 1 + this.plasmaBoost * 0.6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.plasmaSeeds.length; i++) {
      var s = this.plasmaSeeds[i];
      var x = e.x + e.w * (s.nx + Math.sin(this.t * s.sp + s.ph) * 0.09);
      var y = e.y + e.h * (s.ny + Math.cos(this.t * s.sp * 0.8 + s.ph) * 0.1);
      var r = Math.min(e.w, e.h) * s.r * boost;
      var hue = this.paletteIndex >= RAINBOW ? (baseHue + i * 52) % 360 : (HUES[this.paletteIndex] + i * 14) % 360;
      var g = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
      g.addColorStop(0, U.hsl(hue, 100, 76, 0.22));
      g.addColorStop(0.45, U.hsl(hue + 20, 90, 58, 0.12));
      g.addColorStop(1, U.hsl(hue + 40, 90, 46, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, U.TAU);
      ctx.fill();
    }
    ctx.restore();
    this.drawRings(ctx);
  };

  Sensory.prototype.drawBubbles = function (ctx) {
    var i;
    for (i = 0; i < this.bubbles.length; i++) {
      var b = this.bubbles[i];
      var wobble = Math.sin(this.t * 2 + b.ph) * b.r * 0.06;
      var x = b.x + wobble;
      var y = b.y;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.glow(ctx, x, y, b.r * 2.4, b.hue, 95, 65, 0.18, 0.35);
      var g = ctx.createRadialGradient(x - b.r * 0.3, y - b.r * 0.35, b.r * 0.05, x, y, b.r);
      g.addColorStop(0, U.hsl(b.hue, 100, 92, 0.7));
      g.addColorStop(0.55, U.hsl(b.hue, 92, 70, 0.18));
      g.addColorStop(0.88, U.hsl(b.hue, 95, 78, 0.6));
      g.addColorStop(1, U.hsl(b.hue, 92, 72, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, b.r, 0, U.TAU);
      ctx.fill();
      ctx.strokeStyle = U.hsl(b.hue, 100, 90, 0.4);
      ctx.lineWidth = Math.max(1, b.r * 0.06);
      ctx.beginPath();
      ctx.arc(x, y, b.r * 0.92, Math.PI * 1.05, Math.PI * 1.7);
      ctx.stroke();
      ctx.restore();
    }
  };

  Sensory.prototype.drawWorms = function (ctx) {
    for (var i = 0; i < this.worms.length; i++) {
      var w = this.worms[i];
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var layer = 0; layer < 2; layer++) {
        ctx.strokeStyle = U.hsl(w.hue + layer * 12, 95, layer ? 84 : 52, layer ? 0.55 : 0.16);
        ctx.lineWidth = this.brush * (layer ? 0.22 : 0.65);
        ctx.beginPath();
        for (var k = 0; k < w.pts.length; k++) {
          var p = w.pts[k];
          if (k === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      var head = w.pts[0];
      this.glow(ctx, head.x, head.y, this.brush * 0.8, w.hue, 100, 70, 0.3, 0.35);
      ctx.restore();
    }
  };

  Sensory.prototype.drawStars = function (ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      var a = 1 - p.age / p.life;
      if (a <= 0.01) continue;
      ctx.globalAlpha = a;
      ctx.fillStyle = U.hsl(p.hue, 100, 72);
      if (p.star) {
        U.starPath(ctx, p.x, p.y, p.r * 2, p.r * 0.45, 5, p.age * 2);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, U.TAU);
        ctx.fill();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    this.drawRings(ctx);
  };

  Sensory.prototype.drawRipples = function (ctx) {
    this.drawRings(ctx);
  };

  Sensory.prototype.drawRings = function (ctx) {
    for (var i = 0; i < this.rings.length; i++) {
      var r = this.rings[i];
      if (r.delay > 0) continue;
      var t = U.clamp(r.age / r.life, 0, 1);
      var rr = r.r + t * this.brush * 2.4;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = (1 - t) * 0.6;
      ctx.strokeStyle = U.hsl(r.hue, 95, 70);
      ctx.lineWidth = Math.max(1.5, this.brush * 0.11 * (1 - t));
      ctx.beginPath();
      ctx.arc(r.x, r.y, rr, 0, U.TAU);
      ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  };

  Sensory.prototype.drawPointerGlow = function (ctx) {
    var list = this.app.playPointers();
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (!U.inRect(p.x, p.y, this.effect)) continue;
      var hue = this.paletteIndex >= RAINBOW ? (this.t * 40 + i * 80) % 360 : HUES[this.paletteIndex];
      this.glow(ctx, p.x, p.y, this.brush * 1.8, hue, 100, 68, 0.2, 0.35);
    }
  };

  /* ------------------------------------------------------------------- ui */

  Sensory.prototype.drawModeButton = function (ctx) {
    var b = this.modeBtn;
    if (!b) return;
    T.panel(ctx, b.x, b.y, b.w, b.h, b.w * 0.22, { warm: true, shadow: false });
    var pad = b.w * 0.26;
    var cell = (b.w - pad * 2) * 0.44;
    var gap = (b.w - pad * 2) * 0.12;
    for (var y = 0; y < 2; y++) {
      for (var x = 0; x < 2; x++) {
        ctx.fillStyle = U.hsl((this.t * 30 + x * 40 + y * 90) % 360, 85, 66, 0.9);
        U.rr(ctx, b.x + pad + x * (cell + gap), b.y + pad + y * (cell + gap), cell, cell, cell * 0.3);
        ctx.fill();
      }
    }
  };

  Sensory.prototype.drawPalette = function (ctx) {
    var b = this.paletteBar;
    T.panel(ctx, b.x, b.y, b.w, b.h, b.h * 0.28, { warm: true, shadow: false });
    for (var i = 0; i < this.palette.length; i++) {
      var s = this.palette[i];
      var selected = this.paletteIndex === s.index;
      if (selected) T.glow(ctx, s.cx, s.cy, s.r * 2.4, T.C.gold, 0.35, 0.35);
      if (s.index >= RAINBOW) {
        this.drawRainbow(ctx, s.cx, s.cy, s.r);
      } else {
        ctx.fillStyle = U.hsl(HUES[s.index], 88, 58);
        ctx.beginPath();
        ctx.arc(s.cx, s.cy, s.r, 0, U.TAU);
        ctx.fill();
      }
      ctx.strokeStyle = selected ? 'rgba(255,238,190,0.95)' : 'rgba(20,14,26,0.55)';
      ctx.lineWidth = selected ? Math.max(2.5, s.r * 0.16) : Math.max(1.2, s.r * 0.08);
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, s.r * 0.9, 0, U.TAU);
      ctx.stroke();
    }
  };

  Sensory.prototype.drawRainbow = function (ctx, cx, cy, r) {
    var n = 6;
    for (var i = 0; i < n; i++) {
      var a0 = (i / n) * U.TAU - Math.PI / 2;
      var a1 = ((i + 1) / n) * U.TAU - Math.PI / 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, a0, a1);
      ctx.closePath();
      ctx.fillStyle = U.hsl(i * 60, 90, 58);
      ctx.fill();
    }
  };

  Sensory.prototype.drawGrid = function (ctx) {
    var g = this.grid;
    if (!g) return;
    var e = this.effect;

    ctx.fillStyle = 'rgba(4,3,10,0.78)';
    ctx.fillRect(e.x, e.y, e.w, e.h);
    T.panel(ctx, g.panel.x, g.panel.y, g.panel.w, g.panel.h, g.headH * 0.3, { warm: true });

    T.text(ctx, 'Choose a light', g.panel.x + g.panel.w * 0.04,
      g.panel.y + g.headH * 0.5, U.clamp(g.headH * 0.42, 14, 28), T.C.ink, 600, true, 'left');

    ctx.strokeStyle = 'rgba(242,200,132,0.85)';
    ctx.lineWidth = Math.max(2, g.close.w * 0.12);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(g.close.x + g.close.w * 0.25, g.close.y + g.close.h * 0.25);
    ctx.lineTo(g.close.x + g.close.w * 0.75, g.close.y + g.close.h * 0.75);
    ctx.moveTo(g.close.x + g.close.w * 0.75, g.close.y + g.close.h * 0.25);
    ctx.lineTo(g.close.x + g.close.w * 0.25, g.close.y + g.close.h * 0.75);
    ctx.stroke();

    for (var i = 0; i < g.tiles.length; i++) {
      var tile = g.tiles[i];
      var on = i === this.mode;
      ctx.fillStyle = on ? 'rgba(232,198,128,0.22)' : 'rgba(255,255,255,0.06)';
      U.rr(ctx, tile.x, tile.y, tile.w, tile.h, Math.min(tile.w, tile.h) * 0.1);
      ctx.fill();
      ctx.strokeStyle = on ? 'rgba(232,198,128,0.9)' : 'rgba(232,198,128,0.18)';
      ctx.lineWidth = on ? 2 : 1;
      ctx.stroke();

      var cx = tile.x + tile.w / 2;
      var cy = tile.y + tile.h * 0.42;
      var r = Math.min(tile.w, tile.h) * 0.22;
      var hue = HUES[i % HUES.length];
      this.glow(ctx, cx, cy, r * 3, hue, 90, 60, 0.22, 0.35);
      this.drawModePreview(ctx, MODES[i].id, cx, cy, r, hue);

      U.text(ctx, MODES[i].label, cx, tile.y + tile.h * 0.82,
        U.clamp(tile.h * 0.12, 9, 16), on ? T.C.gold : T.C.inkSoft, 600);
    }
  };

  Sensory.prototype.drawModePreview = function (ctx, id, cx, cy, r, hue) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (id === 'slime') {
      ctx.fillStyle = U.hsl(hue, 92, 66, 0.8);
      ctx.beginPath();
      ctx.arc(cx, cy, r * 0.75, 0, U.TAU);
      ctx.arc(cx - r * 0.55, cy + r * 0.2, r * 0.36, 0, U.TAU);
      ctx.arc(cx + r * 0.5, cy + r * 0.15, r * 0.4, 0, U.TAU);
      ctx.fill();
    } else if (id === 'plasma') {
      this.glow(ctx, cx, cy, r * 1.6, hue, 90, 65, 0.5, 0.4);
      ctx.fillStyle = U.hsl(hue + 50, 90, 70, 0.6);
      ctx.beginPath();
      ctx.arc(cx + r * 0.3, cy - r * 0.2, r * 0.5, 0, U.TAU);
      ctx.fill();
    } else if (id === 'bubbles') {
      for (var b = 0; b < 3; b++) {
        ctx.strokeStyle = U.hsl(hue + b * 30, 90, 75, 0.8);
        ctx.lineWidth = Math.max(1.5, r * 0.08);
        ctx.beginPath();
        ctx.arc(cx - r * 0.5 + b * r * 0.5, cy + (b % 2 ? -r * 0.25 : r * 0.2), r * (0.38 - b * 0.05), 0, U.TAU);
        ctx.stroke();
      }
    } else if (id === 'worms') {
      ctx.strokeStyle = U.hsl(hue, 95, 72, 0.9);
      ctx.lineWidth = Math.max(3, r * 0.25);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.8, cy + r * 0.4);
      ctx.quadraticCurveTo(cx - r * 0.2, cy - r * 0.8, cx + r * 0.3, cy + r * 0.2);
      ctx.quadraticCurveTo(cx + r * 0.7, cy + r * 0.6, cx + r * 0.9, cy - r * 0.3);
      ctx.stroke();
    } else if (id === 'stars') {
      ctx.fillStyle = U.hsl(hue, 100, 78);
      U.starPath(ctx, cx, cy, r * 0.8, r * 0.36, 5, this.t);
      ctx.fill();
    } else {
      for (var k = 0; k < 3; k++) {
        ctx.strokeStyle = U.hsl(hue + k * 20, 90, 72, 0.7 - k * 0.2);
        ctx.lineWidth = Math.max(1.2, r * 0.07);
        ctx.beginPath();
        ctx.arc(cx, cy, r * (0.35 + k * 0.3), 0, U.TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
  };

  MG.Games = MG.Games || {};
  MG.Games.sensory = Sensory;
})(window.MG);
