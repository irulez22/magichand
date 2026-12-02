/* Game - Magic Lights.
   A cause-and-effect sensory light box. Hold the lamp with the right hand,
   then move/touch the play side. A strip of round light buttons along the
   bottom switches between ten effects with one tap:
   Slime, Plasma, Bubbles, Glow Worms, Stars, Ripples, Kaleidoscope,
   Fireflies, Aurora and Fireworks. Colours drift slowly through the rainbow
   on their own, so there is nothing to set up.
   No score, no timer, no failure. */
window.MG = window.MG || {};
(function (MG) {
  'use strict';
  var U = MG.U;
  var T = MG.Theme;

  var MODES = [
    { id: 'slime', label: 'Slime', hue: 120 },
    { id: 'plasma', label: 'Plasma', hue: 300 },
    { id: 'bubbles', label: 'Bubbles', hue: 190 },
    { id: 'worms', label: 'Glow Worms', hue: 90 },
    { id: 'stars', label: 'Stars', hue: 48 },
    { id: 'ripples', label: 'Ripples', hue: 205 },
    { id: 'kaleido', label: 'Kaleidoscope', hue: 330 },
    { id: 'fireflies', label: 'Fireflies', hue: 62 },
    { id: 'aurora', label: 'Aurora', hue: 150 },
    { id: 'fireworks', label: 'Fireworks', hue: 15 }
  ];
  var KALEIDO_SIDES = 6;

  function Sensory(app) {
    this.mode = 0;
    this.modes = MODES;
    this.effect = null;
    this.field = null;
    this.bar = null;
    this.buttons = [];
    this.blobs = [];
    this.bubbles = [];
    this.particles = [];
    this.worms = [];
    this.rings = [];
    this.segments = [];
    this.flies = [];
    this.rockets = [];
    this.waves = [];
    this.plasmaSeeds = [];
    this.plasmaBoost = 0;
    this.auroraGlow = 0;
    this.bgStars = null;
    this.pointer = null;
    this.lastSound = -9;
    this.labelT = 0;
    this.pick = 0;
    this.brush = 30;
    MG.BaseGame.call(this, app);
    this.id = 'sensory';
    this.title = 'Magic Lights';
  }

  Sensory.prototype = Object.create(MG.BaseGame.prototype);
  Sensory.prototype.constructor = Sensory;

  Sensory.prototype.layout = function () {
    var p = this.inset;
    var barH = U.clamp(p.h * 0.13, 56, 96);

    this.effect = { x: p.x, y: p.y, w: p.w, h: p.h };
    this.bar = {
      x: p.x + p.w * 0.02,
      y: p.y + p.h - barH - p.h * 0.02,
      w: p.w * 0.96,
      h: barH
    };
    /* Where touches make light: everything above the button strip. */
    this.field = { x: p.x, y: p.y, w: p.w, h: this.bar.y - p.y - 4 };
    this.brush = Math.max(18, Math.min(this.field.w, this.field.h) * 0.09 * this.sizeFactor);

    this.layoutButtons();
    if (!this.bgStars) this.bgStars = T.stars(60, 21);
    if (!this.plasmaSeeds.length) {
      for (var i = 0; i < 7; i++) {
        this.plasmaSeeds.push({
          nx: U.rand(0.15, 0.85),
          ny: U.rand(0.2, 0.75),
          ox: 0, oy: 0,
          r: U.rand(0.18, 0.32),
          hue: i * 51,
          sp: U.rand(0.3, 0.8),
          ph: U.rand(0, U.TAU)
        });
      }
    }
    if (this.flies.length) this.keepFliesInside();
  };

  Sensory.prototype.layoutButtons = function () {
    var b = this.bar;
    var n = MODES.length;
    var pad = b.h * 0.12;
    var step = (b.w - pad * 2) / n;
    var r = Math.min(b.h * 0.36, step * 0.4);
    this.buttons = [];
    for (var i = 0; i < n; i++) {
      var cx = b.x + pad + step * (i + 0.5);
      var cy = b.y + b.h * 0.5;
      /* The hit box is the whole slot, not just the circle: easy to press. */
      this.buttons.push({ x: cx - step / 2, y: b.y, w: step, h: b.h, cx: cx, cy: cy, r: r, index: i });
    }
  };

  Sensory.prototype.enter = function () {
    /* Keep the last chosen light while the app is open. */
    this.pointer = null;
    this.lastSound = -9;
    this.labelT = 0;
    this.pick = this.mode;
    this.resetEffects();
  };

  Sensory.prototype.resetEffects = function () {
    this.blobs.length = 0;
    this.bubbles.length = 0;
    this.particles.length = 0;
    this.worms.length = 0;
    this.rings.length = 0;
    this.segments.length = 0;
    this.rockets.length = 0;
    this.waves.length = 0;
    this.flies.length = 0;
    this.plasmaBoost = 0;
    this.auroraGlow = 0;
    if (this.modeId() === 'fireflies') this.spawnFlies();
  };

  /* Colours drift slowly round the rainbow; each new light varies a little. */
  Sensory.prototype.currentHue = function (spread) {
    var s = spread === undefined ? 30 : spread;
    return ((this.t * 14 + MODES[this.mode].hue + U.rand(-s, s)) % 360 + 360) % 360;
  };

  Sensory.prototype.modeId = function () {
    return MODES[this.mode].id;
  };

  Sensory.prototype.inField = function (x, y) {
    return U.inRect(x, y, this.field);
  };

  /* --------------------------------------------------------------- input */

  Sensory.prototype.activate = function (x, y, info) {
    var deliberate = !info || info.reason === 'touch' || info.reason === 'dwell';

    if (U.inRect(x, y, this.bar)) {
      for (var i = 0; i < this.buttons.length; i++) {
        if (this.hit(this.buttons[i], x, y)) {
          if (deliberate) this.selectMode(this.buttons[i].index);
          return true;
        }
      }
      return true;
    }

    if (this.inField(x, y)) {
      this.touch(x, y, true);
      return true;
    }
    return false;
  };

  Sensory.prototype.hit = function (r, x, y) {
    return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  };

  Sensory.prototype.selectMode = function (index) {
    index = U.clamp(index, 0, MODES.length - 1);
    if (index === this.mode) {
      MG.Audio.play('tap');
      return;
    }
    this.mode = index;
    this.labelT = 1.8;
    this.resetEffects();
    MG.Audio.play('chime', this.mode + 2);
  };

  /* -------------------------------------------------------------- effects */

  Sensory.prototype.sound = function (gap) {
    if (this.t - this.lastSound < (gap || 0.09)) return;
    this.lastSound = this.t;
    var id = this.modeId();
    var n = (Math.random() * 8) | 0;
    if (id === 'slime') MG.Audio.play('bubble', this.blobs.length % 6);
    else if (id === 'plasma') MG.Audio.play('bloom', n);
    else if (id === 'bubbles') MG.Audio.play('bubble', this.bubbles.length % 6);
    else if (id === 'worms') MG.Audio.play('chime', this.worms.length + 1);
    else if (id === 'stars') MG.Audio.play('sparkle');
    else if (id === 'kaleido') MG.Audio.play('chime', n);
    else if (id === 'fireflies') MG.Audio.play('sparkle');
    else if (id === 'aurora') MG.Audio.play('star', n);
    else if (id === 'fireworks') MG.Audio.play('bloom', n);
    else MG.Audio.play('chime', this.rings.length % 8);
  };

  Sensory.prototype.touch = function (x, y, burst) {
    var id = this.modeId();
    var n = burst ? 3 : 1;
    if (this.calm) n = Math.max(1, Math.ceil(n * 0.6));
    if (id === 'slime') this.spawnSlime(x, y, n + 1, 0, 0);
    else if (id === 'bubbles') {
      if (!this.popNear(x, y, this.brush * 1.2)) this.spawnBubbles(x, y, n + 1);
    } else if (id === 'stars') this.burstStars(x, y, burst ? 18 : 4);
    else if (id === 'worms') this.spawnWorm(x, y);
    else if (id === 'ripples') this.addRing(x, y, burst ? 3 : 1);
    else if (id === 'plasma') {
      this.plasmaBoost = Math.min(1, this.plasmaBoost + 0.4);
      this.addRing(x, y, 1);
    } else if (id === 'kaleido') this.addSegment(x, y, x, y, 1.4);
    else if (id === 'fireflies') this.scatterFlies(x, y);
    else if (id === 'aurora') {
      this.auroraGlow = Math.min(1, this.auroraGlow + 0.45);
      if (this.waves.length < 6) this.waves.push({ x: x, age: 0 });
      this.twinkle(x, y, 8);
    } else if (id === 'fireworks') this.launch(x, y);
    this.sound(id === 'aurora' || id === 'kaleido' ? 0.25 : 0.09);
  };

  Sensory.prototype.spawnSlime = function (x, y, n, vx, vy) {
    var cap = this.calm ? 34 : 60;
    for (var i = 0; i < n && this.blobs.length < cap; i++) {
      var r = this.brush * U.rand(0.45, 0.85);
      this.blobs.push({
        x: x + U.rand(-r * 0.4, r * 0.4),
        y: y + U.rand(-r * 0.4, r * 0.4),
        vx: U.rand(-16, 16) + (vx || 0) * 0.35,
        vy: U.rand(-22, 4) + (vy || 0) * 0.35,
        r: r,
        hue: this.currentHue(14),
        ph: U.rand(0, U.TAU),
        age: 0,
        life: U.rand(2.4, 4.4)
      });
    }
  };

  Sensory.prototype.spawnBubbles = function (x, y, n) {
    var cap = this.calm ? 30 : 46;
    for (var i = 0; i < n && this.bubbles.length < cap; i++) {
      var r = this.brush * U.rand(0.2, 0.48);
      this.bubbles.push({
        x: x + U.rand(-r, r),
        y: y + U.rand(-r * 0.5, r * 0.5),
        vx: 0,
        r: r,
        vy: -U.rand(22, 46),
        hue: this.currentHue(40),
        ph: U.rand(0, U.TAU),
        age: 0
      });
    }
  };

  /* Touching a bubble pops it softly into a little ring of sparkles. */
  Sensory.prototype.popNear = function (x, y, reach) {
    var popped = false;
    for (var i = this.bubbles.length - 1; i >= 0; i--) {
      var b = this.bubbles[i];
      if (U.dist(x, y, b.x, b.y) < b.r + reach * 0.5 && b.age > 0.25) {
        this.popBubble(i);
        popped = true;
      }
    }
    return popped;
  };

  Sensory.prototype.popBubble = function (i) {
    var b = this.bubbles[i];
    this.sparkRing(b.x, b.y, this.calm ? 6 : 10, b.r * 2.2, b.hue, 0.7);
    this.bubbles.splice(i, 1);
  };

  Sensory.prototype.spark = function (o) {
    var cap = this.calm ? 140 : 240;
    if (this.particles.length >= cap) return;
    this.particles.push({
      x: o.x, y: o.y, px: o.x, py: o.y,
      vx: o.vx || 0, vy: o.vy || 0,
      g: o.g === undefined ? 30 : o.g,
      drag: o.drag || 0,
      r: o.r || 3,
      hue: o.hue,
      life: o.life || 1,
      age: 0,
      star: !!o.star,
      trail: !!o.trail,
      tw: U.rand(4, 9)
    });
  };

  Sensory.prototype.sparkRing = function (x, y, n, speed, hue, life) {
    for (var i = 0; i < n; i++) {
      var a = (i / n) * U.TAU + U.rand(-0.2, 0.2);
      var sp = speed * U.rand(0.7, 1.1);
      this.spark({ x: x, y: y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 20, drag: 2.2,
        r: U.rand(1.8, 3.4) * this.sizeFactor, hue: hue + U.rand(-15, 15), life: life * U.rand(0.8, 1.2) });
    }
  };

  Sensory.prototype.twinkle = function (x, y, n) {
    for (var i = 0; i < n; i++) {
      this.spark({ x: x + U.rand(-this.brush, this.brush), y: y + U.rand(-this.brush, this.brush),
        vx: U.rand(-12, 12), vy: U.rand(-24, -4), g: 0, r: U.rand(1.5, 3) * this.sizeFactor,
        hue: this.currentHue(50), life: U.rand(0.8, 1.6), star: Math.random() < 0.3 });
    }
  };

  Sensory.prototype.burstStars = function (x, y, n) {
    for (var i = 0; i < n; i++) {
      var a = U.rand(0, U.TAU);
      var sp = U.rand(30, 200);
      this.spark({
        x: x, y: y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        g: U.rand(10, 70),
        drag: 0.6,
        r: U.rand(2.5, 6) * this.sizeFactor,
        hue: this.currentHue(60),
        life: U.rand(0.7, 1.9),
        star: Math.random() < 0.4,
        trail: true
      });
    }
  };

  Sensory.prototype.spawnWorm = function (x, y) {
    if (this.worms.length >= 4) this.worms.shift();
    var pts = [];
    for (var i = 0; i < 18; i++) pts.push({ x: x, y: y });
    this.worms.push({
      pts: pts,
      hue: this.currentHue(50),
      ph: U.rand(0, U.TAU),
      orbit: this.worms.length * (U.TAU / 4),
      dust: 0,
      age: 0
    });
  };

  Sensory.prototype.addRing = function (x, y, n) {
    var cap = this.calm ? 8 : 14;
    for (var i = 0; i < n && this.rings.length < cap; i++) {
      this.rings.push({
        x: x, y: y,
        r: this.brush * U.rand(0.2, 0.4),
        age: 0,
        life: U.rand(1.3, 2.1),
        hue: this.currentHue(20),
        delay: i * 0.14
      });
    }
  };

  /* Kaleidoscope strokes are stored relative to the middle of the field. */
  Sensory.prototype.addSegment = function (x1, y1, x2, y2, width) {
    var cap = this.calm ? 80 : 130;
    var c = this.center();
    /* Undo the slow spin so the stroke lands right under the finger. */
    var a = -this.kaleidoSpin();
    var ca = Math.cos(a), sa = Math.sin(a);
    var ax = x1 - c.x, ay = y1 - c.y, bx = x2 - c.x, by = y2 - c.y;
    if (this.segments.length >= cap) this.segments.shift();
    this.segments.push({
      x1: ax * ca - ay * sa, y1: ax * sa + ay * ca,
      x2: bx * ca - by * sa, y2: bx * sa + by * ca,
      hue: this.currentHue(10),
      w: this.brush * 0.16 * (width || 1),
      age: 0,
      life: 3.2
    });
  };

  Sensory.prototype.kaleidoSpin = function () {
    return this.t * 0.12 * this.motion;
  };

  Sensory.prototype.center = function () {
    var f = this.field;
    return { x: f.x + f.w / 2, y: f.y + f.h / 2 };
  };

  Sensory.prototype.spawnFlies = function () {
    var f = this.field;
    var n = this.calm ? 22 : 38;
    for (var i = 0; i < n; i++) {
      this.flies.push({
        x: f.x + U.rand(0.05, 0.95) * f.w,
        y: f.y + U.rand(0.1, 0.9) * f.h,
        vx: U.rand(-20, 20), vy: U.rand(-20, 20),
        ph: U.rand(0, U.TAU),
        sp: U.rand(1.2, 2.6),
        orbit: U.rand(0.9, 3.2),
        dir: Math.random() < 0.5 ? -1 : 1,
        hue: U.chance(0.7) ? U.rand(48, 95) : U.rand(0, 360),
        glow: 0
      });
    }
  };

  Sensory.prototype.keepFliesInside = function () {
    var f = this.field;
    for (var i = 0; i < this.flies.length; i++) {
      var q = this.flies[i];
      q.x = U.clamp(q.x, f.x, f.x + f.w);
      q.y = U.clamp(q.y, f.y, f.y + f.h);
    }
  };

  Sensory.prototype.scatterFlies = function (x, y) {
    for (var i = 0; i < this.flies.length; i++) {
      var q = this.flies[i];
      var d = Math.max(20, U.dist(x, y, q.x, q.y));
      if (d < this.brush * 6) {
        var push = 260 * (1 - d / (this.brush * 6));
        q.vx += (q.x - x) / d * push;
        q.vy += (q.y - y) / d * push;
      }
      q.glow = 1;
    }
  };

  Sensory.prototype.launch = function (x, y) {
    var cap = this.calm ? 3 : 6;
    if (this.rockets.length >= cap) return;
    var f = this.field;
    var sx = x + U.rand(-f.w * 0.06, f.w * 0.06);
    this.rockets.push({
      sx: sx, sy: f.y + f.h,
      tx: x, ty: y,
      x: sx, y: f.y + f.h,
      age: 0,
      life: U.rand(0.6, 0.85),
      hue: this.currentHue(80)
    });
  };

  Sensory.prototype.explode = function (r) {
    var n = this.calm ? 18 : 30;
    var speed = this.brush * U.rand(3.2, 4.4);
    var hue2 = (r.hue + U.pick([40, 120, 180])) % 360;
    for (var i = 0; i < n; i++) {
      var a = (i / n) * U.TAU + U.rand(-0.08, 0.08);
      var sp = speed * U.rand(0.75, 1.05);
      this.spark({ x: r.x, y: r.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, g: 46, drag: 1.5,
        r: U.rand(2, 3.6) * this.sizeFactor, hue: i % 3 === 0 ? hue2 : r.hue, life: U.rand(1.4, 2.2),
        trail: true, star: i % 5 === 0 });
    }
    this.rings.push({ x: r.x, y: r.y, r: this.brush * 0.2, age: 0, life: 0.9, hue: r.hue, delay: 0, soft: true });
    MG.Audio.play('star', (Math.random() * 8) | 0);
  };

  /* Continuous effects from a contact that is resting or moving. */
  Sensory.prototype.pointerEffect = function (p, dt) {
    var inside = this.inField(p.x, p.y);
    var lx = p._senseX, ly = p._senseY;
    p._senseX = p.x;
    p._senseY = p.y;
    if (!inside) { p._senseX = undefined; return; }
    if (p._senseT === undefined) p._senseT = 0;
    p._senseT += dt;
    var moved = lx === undefined ? 0 : U.dist(lx, ly, p.x, p.y);
    var vx = lx === undefined || dt <= 0 ? 0 : (p.x - lx) / dt;
    var vy = ly === undefined || dt <= 0 ? 0 : (p.y - ly) / dt;
    var id = this.modeId();
    if (id === 'slime' && p._senseT > 0.05) {
      p._senseT = 0;
      this.spawnSlime(p.x, p.y, 1, vx, vy);
      this.sound(0.14);
    } else if (id === 'bubbles' && p._senseT > 0.11) {
      p._senseT = 0;
      this.spawnBubbles(p.x, p.y, 1);
    } else if (id === 'stars' && p._senseT > 0.07) {
      p._senseT = 0;
      this.burstStars(p.x, p.y, moved > 2 ? 4 : 2);
    } else if (id === 'ripples' && p._senseT > (moved > 2 ? 0.22 : 0.6)) {
      p._senseT = 0;
      this.addRing(p.x, p.y, 1);
    } else if (id === 'kaleido') {
      if (lx !== undefined && moved > 2.5) {
        this.addSegment(lx, ly, p.x, p.y, 1);
        if (p._senseT > 0.32) { p._senseT = 0; this.sound(0.3); }
      }
    } else if (id === 'aurora') {
      this.auroraGlow = Math.min(1, this.auroraGlow + dt * (moved > 2 ? 1.2 : 0.4));
      if (p._senseT > 0.12 && moved > 2) { p._senseT = 0; this.twinkle(p.x, p.y, 2); }
    } else if (id === 'fireworks' && p._senseT > 0.55) {
      p._senseT = 0;
      this.launch(p.x, p.y);
    }
  };

  /* --------------------------------------------------------------- update */

  Sensory.prototype.update = function (dt) {
    MG.BaseGame.prototype.update.call(this, dt);
    var list = this.app.playPointers();
    this.pointer = null;
    for (var i = 0; i < list.length; i++) {
      if (this.inField(list[i].x, list[i].y)) { this.pointer = list[i]; break; }
    }
    for (var p = 0; p < list.length; p++) this.pointerEffect(list[p], dt);

    if (this.labelT > 0) this.labelT = Math.max(0, this.labelT - dt);
    this.pick = U.approach(this.pick, this.mode, 10, dt);

    var motion = 0.5 + 0.5 * this.motion;
    var f = this.field;
    var i2;

    /* Slime: viscous blobs that spread, droop and settle. */
    for (i2 = this.blobs.length - 1; i2 >= 0; i2--) {
      var b = this.blobs[i2];
      b.age += dt;
      b.vx *= (1 - dt * 1.4);
      b.vy *= (1 - dt * 1.4);
      b.vy += dt * 7;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.r += dt * this.brush * 0.03;
      if (b.age >= b.life) this.blobs.splice(i2, 1);
    }

    /* Bubbles rise, wobble, drift away from the hand and pop at the top. */
    for (i2 = this.bubbles.length - 1; i2 >= 0; i2--) {
      var bb = this.bubbles[i2];
      bb.age += dt;
      if (this.pointer) {
        var dx = bb.x - this.pointer.x, dy = bb.y - this.pointer.y;
        var d = Math.sqrt(dx * dx + dy * dy);
        if (d < this.brush * 2.5 && d > 1 && bb.age > 0.6) bb.vx += (dx / d) * 90 * dt;
      }
      bb.vx *= (1 - dt * 1.5);
      bb.y += bb.vy * dt * motion;
      bb.x += (bb.vx + Math.sin(this.t * 1.6 + bb.ph) * 14) * dt;
      if (bb.y - bb.r < f.y + f.h * 0.04 || bb.age > 9) this.popBubble(i2);
    }

    /* Sparkles of every kind. */
    for (i2 = this.particles.length - 1; i2 >= 0; i2--) {
      var pt = this.particles[i2];
      pt.age += dt;
      pt.px = pt.x;
      pt.py = pt.y;
      if (pt.drag) {
        pt.vx *= (1 - Math.min(1, dt * pt.drag));
        pt.vy *= (1 - Math.min(1, dt * pt.drag));
      }
      pt.vy += pt.g * dt;
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      if (pt.age >= pt.life) this.particles.splice(i2, 1);
    }

    /* Worm heads circle the hand (or wander) and leave glowing dust. */
    for (i2 = 0; i2 < this.worms.length; i2++) {
      var w = this.worms[i2];
      w.age += dt;
      var head = w.pts[0];
      var tx, ty;
      if (this.pointer) {
        var oa = w.orbit + this.t * 1.6;
        var orad = this.worms.length > 1 ? this.brush * 0.9 : 0;
        tx = this.pointer.x + Math.cos(oa) * orad;
        ty = this.pointer.y + Math.sin(oa) * orad;
      } else {
        tx = f.x + f.w * (0.5 + Math.sin(this.t * 0.7 + w.ph) * 0.32);
        ty = f.y + f.h * (0.5 + Math.cos(this.t * 0.55 + w.ph * 1.3) * 0.3);
      }
      var hx = head.x, hy = head.y;
      head.x = U.approach(head.x, tx, 5.5, dt);
      head.y = U.approach(head.y, ty, 5.5, dt);
      var prev = head;
      for (var k = 1; k < w.pts.length; k++) {
        var q = w.pts[k];
        q.x = U.approach(q.x, prev.x + Math.sin(this.t * 3 + k * 0.5 + w.ph) * 2.5, 16, dt);
        q.y = U.approach(q.y, prev.y + Math.cos(this.t * 3 + k * 0.5 + w.ph) * 2.5, 16, dt);
        prev = q;
      }
      w.dust += U.dist(hx, hy, head.x, head.y);
      if (w.dust > this.brush * 0.5) {
        w.dust = 0;
        this.spark({ x: head.x, y: head.y, vx: U.rand(-10, 10), vy: U.rand(-10, 10), g: 8,
          r: U.rand(1.4, 2.6) * this.sizeFactor, hue: w.hue + U.rand(-20, 20), life: U.rand(0.6, 1.2) });
      }
    }

    /* Expanding ripples. */
    for (i2 = this.rings.length - 1; i2 >= 0; i2--) {
      var ring = this.rings[i2];
      if (ring.delay > 0) { ring.delay -= dt; continue; }
      ring.age += dt;
      if (ring.age >= ring.life) this.rings.splice(i2, 1);
    }

    /* Kaleidoscope strokes fade. */
    for (i2 = this.segments.length - 1; i2 >= 0; i2--) {
      this.segments[i2].age += dt;
      if (this.segments[i2].age >= this.segments[i2].life) this.segments.splice(i2, 1);
    }

    /* Fireflies wander, and gather round a resting hand. */
    if (this.modeId() === 'fireflies') this.updateFlies(dt, motion);

    /* Rockets rise softly to the touch, then open. */
    for (i2 = this.rockets.length - 1; i2 >= 0; i2--) {
      var r = this.rockets[i2];
      r.age += dt;
      var e = U.easeOutCubic(U.clamp(r.age / r.life, 0, 1));
      r.x = U.lerp(r.sx, r.tx, e);
      r.y = U.lerp(r.sy, r.ty, e);
      if (Math.random() < 0.7) {
        this.spark({ x: r.x, y: r.y, vx: U.rand(-8, 8), vy: U.rand(10, 30), g: 20, r: 1.6 * this.sizeFactor,
          hue: 40, life: U.rand(0.3, 0.6) });
      }
      if (r.age >= r.life) {
        this.explode(r);
        this.rockets.splice(i2, 1);
      }
    }

    /* Aurora waves travel out along the curtain. */
    for (i2 = this.waves.length - 1; i2 >= 0; i2--) {
      this.waves[i2].age += dt;
      if (this.waves[i2].age > 3) this.waves.splice(i2, 1);
    }
    if (this.auroraGlow > 0) this.auroraGlow = Math.max(0, this.auroraGlow - dt * 0.35);

    /* Plasma blobs lean towards the hand. */
    if (this.modeId() === 'plasma') {
      for (i2 = 0; i2 < this.plasmaSeeds.length; i2++) {
        var s = this.plasmaSeeds[i2];
        var gx = 0, gy = 0;
        if (this.pointer) {
          gx = ((this.pointer.x - f.x) / f.w - s.nx) * 0.45;
          gy = ((this.pointer.y - f.y) / f.h - s.ny) * 0.45;
        }
        s.ox = U.approach(s.ox, gx, 1.6, dt);
        s.oy = U.approach(s.oy, gy, 1.6, dt);
      }
    }
    if (this.plasmaBoost > 0) this.plasmaBoost = Math.max(0, this.plasmaBoost - dt * 0.5);
  };

  Sensory.prototype.updateFlies = function (dt, motion) {
    var f = this.field;
    var hand = this.pointer;
    for (var i = 0; i < this.flies.length; i++) {
      var q = this.flies[i];
      var ax, ay;
      if (hand) {
        /* Orbit the hand at a gentle distance. */
        var dx = q.x - hand.x, dy = q.y - hand.y;
        var d = Math.max(1, Math.sqrt(dx * dx + dy * dy));
        var want = this.brush * q.orbit;
        var pull = (d - want) * 2.2;
        ax = -dx / d * pull + (-dy / d) * 90 * q.dir;
        ay = -dy / d * pull + (dx / d) * 90 * q.dir;
        q.glow = Math.min(1, q.glow + dt * 0.8);
      } else {
        ax = Math.sin(this.t * q.sp + q.ph) * 40;
        ay = Math.cos(this.t * q.sp * 0.8 + q.ph * 1.7) * 40;
      }
      q.vx += ax * dt;
      q.vy += ay * dt;
      q.vx *= (1 - dt * 1.6);
      q.vy *= (1 - dt * 1.6);
      q.x += q.vx * dt * motion;
      q.y += q.vy * dt * motion;
      if (q.x < f.x) { q.x = f.x; q.vx = Math.abs(q.vx); }
      if (q.x > f.x + f.w) { q.x = f.x + f.w; q.vx = -Math.abs(q.vx); }
      if (q.y < f.y) { q.y = f.y; q.vy = Math.abs(q.vy); }
      if (q.y > f.y + f.h) { q.y = f.y + f.h; q.vy = -Math.abs(q.vy); }
      q.glow = Math.max(0, q.glow - dt * 0.4);
    }
  };

  /* ----------------------------------------------------------------- draw */

  Sensory.prototype.draw = function (ctx) {
    var e = this.effect;
    var i;

    ctx.save();
    U.rr(ctx, e.x, e.y, e.w, e.h, Math.min(e.w, e.h) * 0.03);
    ctx.clip();

    var bg = ctx.createLinearGradient(0, e.y, 0, e.y + e.h);
    bg.addColorStop(0, '#05050f');
    bg.addColorStop(0.55, '#0b0a1c');
    bg.addColorStop(1, '#130f26');
    ctx.fillStyle = bg;
    ctx.fillRect(e.x, e.y, e.w, e.h);

    /* A slow, quiet nebula wash that follows the light's colour. */
    var hue = (this.t * 14 + MODES[this.mode].hue) % 360;
    this.glow(ctx, e.x + e.w * 0.28, e.y + e.h * 0.65, e.w * 0.5, hue, 70, 50, 0.08, 0.5);
    this.glow(ctx, e.x + e.w * 0.75, e.y + e.h * 0.3, e.w * 0.42, hue + 90, 70, 50, 0.06, 0.5);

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
    else if (id === 'kaleido') this.drawKaleido(ctx);
    else if (id === 'fireflies') this.drawFlies(ctx);
    else if (id === 'aurora') this.drawAurora(ctx);
    else if (id === 'fireworks') this.drawRockets(ctx);
    if (id !== 'slime') this.drawRings(ctx);
    this.drawSparks(ctx);

    this.drawPointerGlow(ctx);
    this.drawLabel(ctx);
    ctx.restore();

    this.drawBar(ctx);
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
      /* gentle jelly wobble: a slightly squashed, breathing blob */
      var sq = 1 + Math.sin(this.t * 3 + b.ph) * 0.08;
      ctx.save();
      ctx.translate(b.x, b.y);
      ctx.scale(sq, 2 - sq);
      var g = ctx.createRadialGradient(-r * 0.3, -r * 0.35, r * 0.08, 0, 0, r * 1.2);
      g.addColorStop(0, U.hsl(b.hue, 100, 88, a));
      g.addColorStop(0.4, U.hsl(b.hue, 92, 64, a * 0.75));
      g.addColorStop(1, U.hsl(b.hue + 18, 90, 48, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.2, 0, U.TAU);
      ctx.fill();
      ctx.globalAlpha = a * 0.5;
      ctx.fillStyle = '#fffaf0';
      ctx.beginPath();
      ctx.arc(-r * 0.32, -r * 0.38, r * 0.16, 0, U.TAU);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  };

  Sensory.prototype.drawPlasma = function (ctx, baseHue) {
    var f = this.field;
    var boost = 1 + this.plasmaBoost * 0.6;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.plasmaSeeds.length; i++) {
      var s = this.plasmaSeeds[i];
      var x = f.x + f.w * (s.nx + s.ox + Math.sin(this.t * s.sp + s.ph) * 0.09);
      var y = f.y + f.h * (s.ny + s.oy + Math.cos(this.t * s.sp * 0.8 + s.ph) * 0.1);
      var r = Math.min(f.w, f.h) * s.r * boost * (1 + Math.sin(this.t * 1.3 + s.ph) * 0.08);
      var hue = (baseHue + s.hue * 0.5) % 360;
      var g = ctx.createRadialGradient(x, y, r * 0.05, x, y, r);
      g.addColorStop(0, U.hsl(hue, 100, 74, 0.34 + this.plasmaBoost * 0.12));
      g.addColorStop(0.45, U.hsl(hue + 25, 92, 58, 0.16));
      g.addColorStop(1, U.hsl(hue + 50, 90, 46, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, U.TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  Sensory.prototype.drawBubbles = function (ctx) {
    var i;
    for (i = 0; i < this.bubbles.length; i++) {
      var b = this.bubbles[i];
      var grow = U.easeOutBack(U.clamp(b.age / 0.35, 0, 1));
      var r = b.r * grow;
      if (r <= 0.5) continue;
      var wobble = Math.sin(this.t * 2 + b.ph) * r * 0.06;
      var x = b.x + wobble;
      var y = b.y;
      /* the bubble's colour slowly swirls, like soap film */
      var h = b.hue + Math.sin(this.t * 1.4 + b.ph) * 40;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      this.glow(ctx, x, y, r * 2.4, h, 95, 65, 0.16, 0.35);
      var g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.35, r * 0.05, x, y, r);
      g.addColorStop(0, U.hsl(h, 100, 92, 0.6));
      g.addColorStop(0.55, U.hsl(h + 40, 92, 70, 0.14));
      g.addColorStop(0.88, U.hsl(h + 80, 95, 78, 0.55));
      g.addColorStop(1, U.hsl(h + 80, 92, 72, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, U.TAU);
      ctx.fill();
      ctx.strokeStyle = U.hsl(h, 100, 92, 0.5);
      ctx.lineWidth = Math.max(1, r * 0.07);
      ctx.beginPath();
      ctx.arc(x, y, r * 0.78, Math.PI * 1.1, Math.PI * 1.55);
      ctx.stroke();
      ctx.restore();
    }
  };

  Sensory.prototype.drawWorms = function (ctx) {
    for (var i = 0; i < this.worms.length; i++) {
      var w = this.worms[i];
      var hue = w.hue + Math.sin(this.t * 0.6 + w.ph) * 30;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (var layer = 0; layer < 3; layer++) {
        ctx.strokeStyle = U.hsl(hue + layer * 12, 95, [50, 66, 88][layer], [0.12, 0.3, 0.6][layer]);
        ctx.lineWidth = this.brush * [0.9, 0.45, 0.16][layer];
        ctx.beginPath();
        for (var k = 0; k < w.pts.length; k++) {
          var p = w.pts[k];
          if (k === 0) ctx.moveTo(p.x, p.y);
          else ctx.lineTo(p.x, p.y);
        }
        ctx.stroke();
      }
      var head = w.pts[0];
      this.glow(ctx, head.x, head.y, this.brush * 0.9, hue, 100, 70, 0.32, 0.35);
      ctx.restore();
    }
  };

  Sensory.prototype.drawSparks = function (ctx) {
    if (!this.particles.length) return;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    for (var i = 0; i < this.particles.length; i++) {
      var p = this.particles[i];
      var a = 1 - p.age / p.life;
      if (a <= 0.01) continue;
      a *= 0.75 + 0.25 * Math.sin(p.age * p.tw);
      var col = U.hsl(p.hue, 100, 72);
      if (p.trail) {
        ctx.globalAlpha = a * 0.45;
        ctx.strokeStyle = col;
        ctx.lineWidth = p.r * 0.9;
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 0.07, p.y - p.vy * 0.07);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }
      ctx.globalAlpha = a;
      ctx.fillStyle = col;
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
  };

  Sensory.prototype.drawRings = function (ctx) {
    if (!this.rings.length) return;
    var water = this.modeId() === 'ripples';
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.rings.length; i++) {
      var r = this.rings[i];
      if (r.delay > 0) continue;
      var t = U.clamp(r.age / r.life, 0, 1);
      var e = U.easeOutCubic(t);
      var rr = r.r + e * this.brush * (water ? 3.2 : 2.4);
      if (water && t < 0.35) {
        this.glow(ctx, r.x, r.y, this.brush * 1.2, r.hue, 90, 70, 0.18 * (1 - t / 0.35), 0.3);
      }
      var waves = water ? 3 : 1;
      for (var k = 0; k < waves; k++) {
        var wr = rr * (1 - k * 0.22);
        if (wr <= 1) continue;
        ctx.globalAlpha = (1 - t) * (r.soft ? 0.3 : 0.6) * (1 - k * 0.28);
        ctx.strokeStyle = U.hsl(r.hue + k * 18, 95, 70);
        ctx.lineWidth = Math.max(1.5, this.brush * 0.11 * (1 - t) * (1 - k * 0.25));
        ctx.beginPath();
        ctx.ellipse(r.x, r.y, wr, water ? wr * 0.82 : wr, 0, 0, U.TAU);
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  };

  Sensory.prototype.drawKaleido = function (ctx) {
    var c = this.center();
    var spin = this.kaleidoSpin();
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    /* a soft gem in the middle so the mirror point is visible */
    this.glow(ctx, 0, 0, this.brush * 1.4, (this.t * 14 + 330) % 360, 90, 70, 0.14, 0.4);
    for (var s = 0; s < KALEIDO_SIDES; s++) {
      for (var m = 0; m < 2; m++) {
        ctx.save();
        ctx.rotate(spin + s * U.TAU / KALEIDO_SIDES);
        if (m) ctx.scale(1, -1);
        for (var i = 0; i < this.segments.length; i++) {
          var g = this.segments[i];
          var t = g.age / g.life;
          var a = (1 - t) * (1 - t);
          var x2 = g.x2 === g.x1 && g.y2 === g.y1 ? g.x2 + 0.1 : g.x2;
          ctx.strokeStyle = U.hsl(g.hue + s * 8, 95, 62, a * 0.35);
          ctx.lineWidth = g.w * 2.2;
          ctx.beginPath();
          ctx.moveTo(g.x1, g.y1);
          ctx.lineTo(x2, g.y2);
          ctx.stroke();
          if (t < 0.5) {
            ctx.strokeStyle = U.hsl(g.hue + s * 8, 100, 88, a * 0.8);
            ctx.lineWidth = g.w * 0.6;
            ctx.stroke();
          }
        }
        ctx.restore();
      }
    }
    ctx.restore();
  };

  Sensory.prototype.drawFlies = function (ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.flies.length; i++) {
      var q = this.flies[i];
      var blink = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(this.t * q.sp * 1.4 + q.ph), 2);
      var a = U.clamp(blink * 0.7 + q.glow * 0.4, 0, 1);
      var r = this.brush * (0.45 + q.glow * 0.25) * this.sizeFactor;
      this.glow(ctx, q.x, q.y, r * 1.6, q.hue, 100, 62, a * 0.35, 0.3);
      ctx.globalAlpha = a;
      ctx.fillStyle = U.hsl(q.hue, 100, 86);
      ctx.beginPath();
      ctx.arc(q.x, q.y, Math.max(1.6, r * 0.12), 0, U.TAU);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();
  };

  Sensory.prototype.auroraOffset = function (x, band) {
    var f = this.field;
    var y = Math.sin(x * 0.006 + this.t * 0.45 * (0.6 + this.motion * 0.4) + band * 1.7) * f.h * 0.05 +
      Math.sin(x * 0.013 - this.t * 0.3 + band) * f.h * 0.025;
    for (var i = 0; i < this.waves.length; i++) {
      var w = this.waves[i];
      var travel = w.age * f.w * 0.22;
      var fade = 1 - w.age / 3;
      var d1 = (x - (w.x + travel)) / (f.w * 0.06);
      var d2 = (x - (w.x - travel)) / (f.w * 0.06);
      y -= (Math.exp(-d1 * d1) + Math.exp(-d2 * d2)) * f.h * 0.07 * fade;
    }
    if (this.pointer) {
      var dp = (x - this.pointer.x) / (f.w * 0.12);
      y += (this.pointer.y - (f.y + f.h * (0.42 + band * 0.1))) * 0.35 * Math.exp(-dp * dp);
    }
    return y;
  };

  /* Curtains of light: a bright wavy lower hem with rays fading upwards. */
  Sensory.prototype.drawAurora = function (ctx) {
    var f = this.field;
    var cols = 48;
    var step = f.w / cols;
    var glow = this.auroraGlow;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineJoin = 'round';
    for (var band = 0; band < 3; band++) {
      var base = f.y + f.h * (0.42 + band * 0.1);
      var h = f.h * (0.34 - band * 0.04) * (1 + glow * 0.35);
      var hue = (this.t * 14 + 140 + band * 50) % 360;
      var hem = [];
      for (var c = 0; c <= cols; c++) {
        var x = f.x + c * step;
        hem.push({ x: x, y: base + this.auroraOffset(x, band) });
      }
      var g = ctx.createLinearGradient(0, base + f.h * 0.06, 0, base - h);
      g.addColorStop(0, U.hsl(hue, 95, 62, 0));
      g.addColorStop(0.1, U.hsl(hue, 95, 66, 0.32 + glow * 0.22));
      g.addColorStop(0.45, U.hsl(hue + 35, 90, 58, 0.12 + glow * 0.08));
      g.addColorStop(1, U.hsl(hue + 70, 90, 50, 0));
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(hem[0].x, hem[0].y);
      for (c = 1; c < hem.length; c++) ctx.lineTo(hem[c].x, hem[c].y);
      for (c = hem.length - 1; c >= 0; c--) {
        var rays = 0.8 + 0.2 * Math.sin(this.t * 0.9 + c * 0.32 + band * 2);
        ctx.lineTo(hem[c].x, hem[c].y - h * rays);
      }
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = U.hsl(hue, 100, 80, 0.16 + glow * 0.22);
      ctx.lineWidth = Math.max(2, this.brush * 0.14);
      ctx.beginPath();
      ctx.moveTo(hem[0].x, hem[0].y);
      for (c = 1; c < hem.length; c++) ctx.lineTo(hem[c].x, hem[c].y);
      ctx.stroke();
    }
    ctx.restore();
  };

  Sensory.prototype.drawRockets = function (ctx) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < this.rockets.length; i++) {
      var r = this.rockets[i];
      this.glow(ctx, r.x, r.y, this.brush * 0.6, 45, 100, 75, 0.4, 0.3);
      ctx.fillStyle = '#fff6dc';
      ctx.beginPath();
      ctx.arc(r.x, r.y, Math.max(2, this.brush * 0.07), 0, U.TAU);
      ctx.fill();
    }
    ctx.restore();
  };

  Sensory.prototype.drawPointerGlow = function (ctx) {
    var list = this.app.playPointers();
    for (var i = 0; i < list.length; i++) {
      var p = list[i];
      if (!this.inField(p.x, p.y)) continue;
      var hue = (this.t * 40 + i * 80 + MODES[this.mode].hue) % 360;
      this.glow(ctx, p.x, p.y, this.brush * 1.8, hue, 100, 68, 0.2, 0.35);
    }
  };

  /* The chosen light's name fades in and out briefly after a switch. */
  Sensory.prototype.drawLabel = function (ctx) {
    if (this.labelT <= 0) return;
    var a = Math.min(1, this.labelT / 0.5) * Math.min(1, (1.8 - this.labelT) / 0.3 + 0.001);
    var f = this.field;
    ctx.save();
    ctx.globalAlpha = U.clamp(a, 0, 1) * 0.85;
    T.text(ctx, MODES[this.mode].label, f.x + f.w / 2, f.y + f.h * 0.1,
      U.clamp(f.h * 0.06, 16, 30), T.C.gold, 600, true, 'center');
    ctx.restore();
  };

  /* ------------------------------------------------------------------- ui */

  Sensory.prototype.drawBar = function (ctx) {
    var b = this.bar;
    ctx.save();
    ctx.fillStyle = 'rgba(8,6,18,0.62)';
    U.rr(ctx, b.x, b.y, b.w, b.h, b.h * 0.5);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,198,128,0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    /* a soft gold highlight slides to the chosen light */
    if (this.buttons.length) {
      var b0 = this.buttons[0];
      var b1 = this.buttons[this.buttons.length - 1];
      var hx = U.lerp(b0.cx, b1.cx, this.pick / (this.buttons.length - 1));
      T.glow(ctx, hx, b0.cy, b0.r * 2, T.C.gold, 0.3, 0.35);
    }

    for (var i = 0; i < this.buttons.length; i++) {
      var s = this.buttons[i];
      var on = i === this.mode;
      var r = s.r * (on ? 1.08 : 0.92);
      ctx.fillStyle = on ? 'rgba(30,22,44,0.95)' : 'rgba(18,14,30,0.9)';
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, r, 0, U.TAU);
      ctx.fill();

      ctx.save();
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, r, 0, U.TAU);
      ctx.clip();
      ctx.globalAlpha = on ? 1 : 0.72;
      this.drawModePreview(ctx, MODES[i].id, s.cx, s.cy, r * 0.78, (MODES[i].hue + this.t * 14) % 360);
      ctx.restore();

      ctx.strokeStyle = on ? 'rgba(255,230,170,0.95)' : 'rgba(232,198,128,0.22)';
      ctx.lineWidth = on ? Math.max(2.5, r * 0.12) : 1.2;
      ctx.beginPath();
      ctx.arc(s.cx, s.cy, r, 0, U.TAU);
      ctx.stroke();
    }
    ctx.restore();
  };

  Sensory.prototype.drawModePreview = function (ctx, id, cx, cy, r, hue) {
    var t = this.t;
    var k;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    if (id === 'slime') {
      var sq = 1 + Math.sin(t * 3) * 0.08;
      ctx.fillStyle = U.hsl(hue, 92, 62, 0.85);
      ctx.beginPath();
      ctx.ellipse(cx, cy, r * 0.62 * sq, r * 0.62 * (2 - sq), 0, 0, U.TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(cx - r * 0.5, cy + r * 0.3, r * 0.3, 0, U.TAU);
      ctx.arc(cx + r * 0.48, cy + r * 0.25, r * 0.34, 0, U.TAU);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,250,240,0.6)';
      ctx.beginPath();
      ctx.arc(cx - r * 0.2, cy - r * 0.25, r * 0.12, 0, U.TAU);
      ctx.fill();
    } else if (id === 'plasma') {
      this.glow(ctx, cx + Math.sin(t) * r * 0.2, cy, r * 1.2, hue, 95, 62, 0.7, 0.4);
      this.glow(ctx, cx - Math.sin(t) * r * 0.3, cy + r * 0.2, r * 0.9, hue + 60, 95, 62, 0.6, 0.4);
    } else if (id === 'bubbles') {
      for (k = 0; k < 3; k++) {
        var by = cy + r * 0.4 - ((t * 0.4 + k / 3) % 1) * r * 1.2;
        ctx.strokeStyle = U.hsl(hue + k * 40, 90, 75, 0.9);
        ctx.lineWidth = Math.max(1.5, r * 0.09);
        ctx.beginPath();
        ctx.arc(cx - r * 0.4 + k * r * 0.4, by, r * (0.3 - k * 0.04), 0, U.TAU);
        ctx.stroke();
      }
    } else if (id === 'worms') {
      ctx.strokeStyle = U.hsl(hue, 95, 70, 0.95);
      ctx.lineWidth = Math.max(3, r * 0.24);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (k = 0; k <= 12; k++) {
        var wx = cx - r * 0.75 + k * r * 0.125;
        var wy = cy + Math.sin(t * 3 + k * 0.6) * r * 0.3;
        if (k === 0) ctx.moveTo(wx, wy); else ctx.lineTo(wx, wy);
      }
      ctx.stroke();
    } else if (id === 'stars') {
      ctx.fillStyle = U.hsl(hue, 100, 76);
      U.starPath(ctx, cx, cy, r * 0.7, r * 0.3, 5, t * 0.6);
      ctx.fill();
      ctx.fillStyle = U.hsl(hue + 60, 100, 80, 0.8);
      ctx.beginPath();
      ctx.arc(cx + r * 0.6, cy - r * 0.5, r * 0.08, 0, U.TAU);
      ctx.arc(cx - r * 0.6, cy + r * 0.55, r * 0.07, 0, U.TAU);
      ctx.fill();
    } else if (id === 'ripples') {
      for (k = 0; k < 3; k++) {
        var rp = ((t * 0.5 + k / 3) % 1);
        ctx.strokeStyle = U.hsl(hue + k * 20, 90, 72, 0.9 * (1 - rp));
        ctx.lineWidth = Math.max(1.2, r * 0.08);
        ctx.beginPath();
        ctx.arc(cx, cy, r * (0.1 + rp * 0.85), 0, U.TAU);
        ctx.stroke();
      }
    } else if (id === 'kaleido') {
      for (k = 0; k < 6; k++) {
        var a = k * U.TAU / 6 + t * 0.4;
        ctx.fillStyle = U.hsl(hue + k * 25, 95, 66, 0.8);
        ctx.beginPath();
        ctx.ellipse(cx + Math.cos(a) * r * 0.42, cy + Math.sin(a) * r * 0.42, r * 0.36, r * 0.14, a, 0, U.TAU);
        ctx.fill();
      }
    } else if (id === 'fireflies') {
      for (k = 0; k < 5; k++) {
        var fa = t * 0.9 + k * 1.3;
        var fx = cx + Math.cos(fa) * r * (0.25 + k * 0.1);
        var fy = cy + Math.sin(fa * 1.3) * r * (0.2 + k * 0.08);
        var bl = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 2 + k * 2));
        this.glow(ctx, fx, fy, r * 0.4, 60 + k * 8, 100, 70, 0.95 * bl, 0.3);
        ctx.fillStyle = U.hsl(60 + k * 8, 100, 88, bl);
        ctx.beginPath();
        ctx.arc(fx, fy, Math.max(1.2, r * 0.07), 0, U.TAU);
        ctx.fill();
      }
    } else if (id === 'aurora') {
      for (k = 0; k < 2; k++) {
        ctx.strokeStyle = U.hsl(hue + k * 60, 95, 66, 0.85);
        ctx.lineWidth = Math.max(3, r * 0.22);
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (var j = 0; j <= 10; j++) {
          var ax = cx - r * 0.85 + j * r * 0.17;
          var ay = cy - r * 0.15 + k * r * 0.4 + Math.sin(t * 1.5 + j * 0.7 + k) * r * 0.18;
          if (j === 0) ctx.moveTo(ax, ay); else ctx.lineTo(ax, ay);
        }
        ctx.stroke();
      }
    } else if (id === 'fireworks') {
      var fp = (t * 0.6) % 1;
      var len = r * (0.25 + fp * 0.6);
      ctx.strokeStyle = U.hsl(hue, 100, 72, 1 - fp * 0.7);
      ctx.lineWidth = Math.max(1.5, r * 0.1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (k = 0; k < 8; k++) {
        var fa2 = k * U.TAU / 8;
        ctx.moveTo(cx + Math.cos(fa2) * len * 0.4, cy + Math.sin(fa2) * len * 0.4);
        ctx.lineTo(cx + Math.cos(fa2) * len, cy + Math.sin(fa2) * len);
      }
      ctx.stroke();
    }
    ctx.restore();
  };

  MG.Games = MG.Games || {};
  MG.Games.sensory = Sensory;
})(window.MG);
