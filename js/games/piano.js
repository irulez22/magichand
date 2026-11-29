/* Game - Magic Piano.
   An original rainbow keyboard: hold the power side to wake it, then touch
   one or more keys. Four synthesised instruments and four public-domain tunes
   are always available. No score, timer or failure. */
window.MG = window.MG || {};
(function (MG) {
  'use strict';
  var U = MG.U;
  var FX = MG.FX;
  var T = MG.Theme;

  var WHITE = [
    { midi: 60, label: 'C', kind: 'cat' },
    { midi: 62, label: 'D', kind: 'dog' },
    { midi: 64, label: 'E', kind: 'bird' },
    { midi: 65, label: 'F', kind: 'frog' },
    { midi: 67, label: 'G', kind: 'fish' },
    { midi: 69, label: 'A', kind: 'rabbit' },
    { midi: 71, label: 'B', kind: 'bear' },
    { midi: 72, label: 'C', kind: 'owl' },
    { midi: 74, label: 'D', kind: 'fox' },
    { midi: 76, label: 'E', kind: 'sheep' },
    { midi: 77, label: 'F', kind: 'duck' },
    { midi: 79, label: 'G', kind: 'mouse' }
  ];
  var BLACK = [
    { midi: 61, after: 0 },
    { midi: 63, after: 1 },
    { midi: 66, after: 3 },
    { midi: 68, after: 4 },
    { midi: 70, after: 5 }
  ];
  var HUES = [8, 26, 44, 92, 132, 168, 196, 220, 248, 276, 300, 330];
  var INSTRUMENTS = [
    { id: 'piano', label: 'Piano' },
    { id: 'xylophone', label: 'Xylophone' },
    { id: 'flute', label: 'Flute' },
    { id: 'musicbox', label: 'Music box' },
    { id: 'drum', label: 'Drums' },
    { id: 'animal', label: 'Animals' }
  ];
  var SONGS = {
    twinkle: {
      label: 'Twinkle',
      notes: [
        [60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2],
        [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]
      ]
    },
    mary: {
      label: 'Mary',
      notes: [
        [64, 1], [62, 1], [60, 1], [62, 1], [64, 1], [64, 1], [64, 2],
        [62, 1], [62, 1], [62, 2], [64, 1], [67, 1], [67, 2]
      ]
    },
    ode: {
      label: 'Ode',
      notes: [
        [64, 1], [64, 1], [65, 1], [67, 1], [67, 1], [65, 1], [64, 1], [62, 1],
        [60, 1], [60, 1], [62, 1], [64, 1], [64, 1.5], [62, 0.5], [62, 2]
      ]
    },
    birthday: {
      label: 'Birthday',
      notes: [
        [67, 1], [67, 1], [69, 1], [67, 1], [72, 1], [71, 2],
        [67, 1], [67, 1], [69, 1], [67, 1], [74, 1], [72, 2],
        [67, 1], [67, 1], [79, 1], [76, 1], [72, 1], [71, 1], [69, 2],
        [77, 1], [77, 1], [76, 1], [72, 1], [74, 1], [72, 2]
      ]
    }
  };
  var BEAT = 0.48;

  function Piano(app) {
    this.instrument = 'piano';
    this.songId = null;
    this.song = null;
    this.songIndex = 0;
    this.songT = 0;
    this.songStarted = false;
    this.songKey = -1;
    this.songGlow = 0;
    this.keys = [];
    this.chips = [];
    this.keyGlow = [];
    this.power = 0;
    this.powered = false;
    this.lastNote = null;
    this.arch = 0;
    this.archFlash = 0;
    this.archSpin = 0;
    this.bounce = [];
    this.holdStyle = 'power';
    this.keepLit = true;
    MG.BaseGame.call(this, app);
    this.id = 'piano';
    this.title = MG.I18n.t('piano.title');
  }

  Piano.prototype = Object.create(MG.BaseGame.prototype);
  Piano.prototype.constructor = Piano;

  /* --------------------------------------------------------------- layout */

  Piano.prototype.layout = function () {
    var p = this.inset;
    var i;

    /* chunky yellow toy body under a row of round instrument buttons */
    var bd = Math.min(p.h * 0.125, p.w * 0.085);
    var body = this.body = { x: p.x + p.w * 0.015, y: p.y + p.h * 0.175, w: p.w * 0.97, h: p.h * 0.745 };
    var kb = this.keyboard = {
      x: body.x + body.w * 0.03, y: body.y + body.h * 0.34, w: body.w * 0.94, h: body.h * 0.6
    };
    var keyW = kb.w / WHITE.length;
    this.keys = [];
    this.keyGlow = [];

    for (i = 0; i < WHITE.length; i++) {
      this.keys.push({
        index: this.keys.length, black: false, midi: WHITE[i].midi, label: WHITE[i].label,
        kind: WHITE[i].kind, hue: HUES[i],
        x: kb.x + i * keyW + 2, y: kb.y, w: Math.max(8, keyW - 4), h: kb.h
      });
      this.keyGlow.push(0);
    }
    for (i = 0; i < BLACK.length; i++) {
      var b = BLACK[i];
      this.keys.push({
        index: this.keys.length, black: true, midi: b.midi, label: '', kind: '',
        hue: HUES[b.after],
        x: kb.x + (b.after + 1) * keyW - keyW * 0.3, y: kb.y, w: Math.max(5, keyW * 0.6), h: kb.h * 0.56
      });
      this.keyGlow.push(0);
    }

    this.chips = [];
    var gap = bd * 0.32;
    var rowW = INSTRUMENTS.length * bd + (INSTRUMENTS.length - 1) * gap;
    var x0 = p.x + (p.w - rowW) / 2;
    for (i = 0; i < INSTRUMENTS.length; i++) {
      this.chips.push({
        type: 'instrument', id: INSTRUMENTS[i].id, label: MG.I18n.t('inst.' + INSTRUMENTS[i].id),
        x: x0 + i * (bd + gap), y: p.y + p.h * 0.02, w: bd, h: bd, round: true, hue: HUES[i * 2]
      });
    }
    var sd = Math.min(body.h * 0.2, body.w * 0.07);
    var ids = Object.keys(SONGS);
    var slots = [0.18, 0.31, 0.69, 0.82];
    for (i = 0; i < ids.length; i++) {
      this.chips.push({
        type: 'song', id: ids[i], label: MG.I18n.t('song.' + ids[i]),
        x: body.x + body.w * slots[i] - sd / 2, y: body.y + body.h * 0.1, w: sd, h: sd,
        round: true, hue: [130, 210, 300, 30][i], note: i
      });
    }
  };

  Piano.prototype.enter = function () {
    this.songId = null;
    this.song = null;
    this.songIndex = 0;
    this.songT = 0;
    this.songStarted = false;
    this.songKey = -1;
    this.songGlow = 0;
    this.lastNote = null;
    this.arch = 0;
    this.archFlash = 0;
    this.power = 0;
  };

  /* ---------------------------------------------------------------- input */

  Piano.prototype.keyAt = function (x, y) {
    for (var i = 0; i < this.keys.length; i++) {
      var k = this.keys[i];
      if (x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h) {
        if (k.black) return k;
      }
    }
    for (var j = 0; j < this.keys.length; j++) {
      var w = this.keys[j];
      if (!w.black && x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h) return w;
    }
    return null;
  };

  Piano.prototype.chipAt = function (x, y) {
    for (var i = 0; i < this.chips.length; i++) {
      var c = this.chips[i];
      if (x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h) return c;
    }
    return null;
  };

  Piano.prototype.keyForMidi = function (midi) {
    for (var i = 0; i < this.keys.length; i++) {
      if (this.keys[i].midi === midi) return this.keys[i];
    }
    return null;
  };

  Piano.prototype.playKey = function (key, soft) {
    if (!key) return;
    var midi = key.midi;
    var pan = U.clamp((key.x + key.w / 2 - this.play.x) / this.play.w * 2 - 1, -1, 1) * 0.45;
    MG.Audio.note(midi, this.instrument, soft ? 0.065 : 0.1, pan, key.kind);
    this.lastNote = { midi: midi, instrument: this.instrument, key: key.index, at: this.t };
    this.keyGlow[key.index] = 1;
    this.songKey = key.index;
    this.songGlow = 1;
    this.addArch(key);
    if (!this.calm) {
      FX.sparkle(key.x + key.w / 2, key.y + key.h * 0.42,
        key.black ? 4 : 8, key.hue);
      FX.ring(key.x + key.w / 2, key.y + key.h * 0.42, {
        r0: 3, r1: Math.min(key.w, key.h) * 0.4, hue: key.hue,
        width: 2, dur: 0.45, alpha: 0.35
      });
    }
  };

  /* Every note adds one band to a rainbow arch above the keys; the seventh
     band completes it with a celebration, then it renews. No score. */
  Piano.prototype.addArch = function (key) {
    this.arch += 1;
    if (this.arch >= 7) {
      this.arch = 0;
      this.archFlash = 1;
      if (!this.calm) {
        var p = this.inset;
        FX.confetti(p.x + p.w / 2, p.y + p.h * 0.3, 40);
        FX.ring(p.x + p.w / 2, p.y + p.h * 0.3, {
          r0: 10, r1: p.w * 0.3, hue: 48, width: 4, dur: 1.0, alpha: 0.4
        });
      }
      MG.Audio.chime && MG.Audio.chime();
    }
  };

  Piano.prototype.selectInstrument = function (id) {
    this.instrument = id;
    var key = this.keyForMidi(67);
    if (key && this.powered) this.playKey(key, true);
  };

  Piano.prototype.selectSong = function (id) {
    if (this.songId === id) {
      this.songId = null;
      this.song = null;
      this.songStarted = false;
      return;
    }
    this.songId = id;
    this.song = SONGS[id];
    this.songIndex = 0;
    this.songT = 0;
    this.songStarted = false;
  };

  Piano.prototype.activate = function (x, y, info) {
    var deliberate = !info || info.reason === 'touch' || info.reason === 'dwell';
    var chip = this.chipAt(x, y);
    if (chip) {
      if (!deliberate || !this.powered) return true;
      if (chip.type === 'instrument') this.selectInstrument(chip.id);
      else this.selectSong(chip.id);
      return true;
    }
    var key = this.keyAt(x, y);
    if (key && this.powered) {
      if (!info || !info.pointer || info.pointer._pianoKey !== key.index) {
        this.playKey(key);
      }
      if (info && info.pointer) info.pointer._pianoKey = key.index;
    }
    return true;
  };

  /* --------------------------------------------------------------- update */

  Piano.prototype.update = function (dt) {
    MG.BaseGame.prototype.update.call(this, dt);
    var app = this.app;
    var active = app.mode === 'playing';
    var wantPower = active && (app.holdRequiredNow() ? app.holdCount > 0 : true);
    this.power = U.approach(this.power, wantPower ? 1 : 0, 4.5, dt);
    this.powered = wantPower;

    for (var g = 0; g < this.keyGlow.length; g++) {
      if (this.keyGlow[g] > 0) this.keyGlow[g] = Math.max(0, this.keyGlow[g] - dt * 2.2);
    }
    if (this.archFlash > 0) this.archFlash = Math.max(0, this.archFlash - dt * 0.7);
    this.archSpin += dt * (0.4 + 1.2 * this.power);
    if (this.songGlow > 0) this.songGlow = Math.max(0, this.songGlow - dt * 1.5);

    if (!active) return;

    /* keys currently under play-side contacts */
    var ptrs = app.playPointers ? app.playPointers() : [];
    for (var i = 0; i < ptrs.length; i++) {
      var p = ptrs[i];
      var key = this.powered ? this.keyAt(p.x, p.y) : null;
      if (key) {
        if (p._pianoKey !== key.index) {
          this.playKey(key);
          p._pianoKey = key.index;
        }
      } else {
        p._pianoKey = -1;
      }
    }

    /* automatic song, paused whenever the power is off */
    if (this.song && this.powered) {
      if (!this.songStarted) {
        this.songStarted = true;
        var first = this.song.notes[0];
        var firstKey = first ? this.keyForMidi(first[0]) : null;
        if (firstKey) this.playKey(firstKey, true);
        this.songIndex = 1;
      } else {
        this.songT += dt;
        var guard = 0;
        while (this.song && guard < 8) {
          var note = this.song.notes[this.songIndex];
          var beats = note ? note[1] * BEAT : 0;
          if (this.songT < beats) break;
          this.songT -= beats;
          var target = this.keyForMidi(note[0]);
          if (target) this.playKey(target, true);
          this.songIndex += 1;
          if (this.songIndex >= this.song.notes.length) {
            this.song = null;
            this.songId = null;
            this.songStarted = false;
            this.songKey = -1;
          }
          guard += 1;
        }
      }
    }
  };

  /* ----------------------------------------------------------------- draw */

  var INK = '#3b1f7a';

  function glossBall(ctx, cx, cy, r, hue, lit) {
    var g = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.1, cx, cy, r);
    g.addColorStop(0, U.hsl(hue, 95, 78));
    g.addColorStop(1, U.hsl(hue, 85, lit ? 52 : 46));
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, U.TAU);
    ctx.fill();
    ctx.strokeStyle = INK;
    ctx.lineWidth = Math.max(2, r * 0.12);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.55)';
    ctx.beginPath();
    ctx.ellipse(cx - r * 0.3, cy - r * 0.45, r * 0.38, r * 0.2, -0.5, 0, U.TAU);
    ctx.fill();
  }

  function noteGlyph(ctx, x, y, s, kind) {
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(2, s * 0.16);
    ctx.lineCap = 'round';
    var heads = kind % 2 === 0 ? [[-0.25, 0.25]] : [[-0.45, 0.3], [0.2, 0.15]];
    for (var i = 0; i < heads.length; i++) {
      var hx = x + heads[i][0] * s, hy = y + heads[i][1] * s;
      ctx.beginPath();
      ctx.ellipse(hx, hy, s * 0.2, s * 0.15, -0.4, 0, U.TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(hx + s * 0.17, hy);
      ctx.lineTo(hx + s * 0.17, hy - s * 0.65);
      ctx.stroke();
    }
    if (heads.length === 2) {
      ctx.beginPath();
      ctx.moveTo(x - 0.28 * s, y - 0.35 * s);
      ctx.lineTo(x + 0.37 * s, y - 0.5 * s);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.moveTo(x - 0.08 * s, y - 0.4 * s);
      ctx.quadraticCurveTo(x + 0.3 * s, y - 0.3 * s, x + 0.25 * s, y + 0.0);
      ctx.stroke();
    }
  }

  function instIcon(ctx, id, cx, cy, r) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.lineWidth = Math.max(1.5, r * 0.09);
    ctx.strokeStyle = INK;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    var k;
    if (id === 'piano') {
      ctx.fillStyle = '#fff';
      U.rr(ctx, -r * 0.55, -r * 0.35, r * 1.1, r * 0.7, r * 0.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      for (k = -1; k <= 1; k += 1) { if (k === 0) continue; ctx.fillRect(k * r * 0.18 - r * 0.07, -r * 0.35, r * 0.14, r * 0.38); }
      ctx.beginPath(); ctx.moveTo(0, -r * 0.35); ctx.lineTo(0, r * 0.35); ctx.stroke();
    } else if (id === 'xylophone') {
      var cols = ['#ff5c5c', '#ffb81c', '#34d6a0', '#4fb3ff'];
      for (k = 0; k < 4; k++) {
        ctx.fillStyle = cols[k];
        U.rr(ctx, -r * 0.55 + k * r * 0.28, -r * (0.4 - k * 0.07), r * 0.22, r * (0.8 - k * 0.14), r * 0.06);
        ctx.fill(); ctx.stroke();
      }
    } else if (id === 'flute') {
      ctx.save(); ctx.rotate(-0.6);
      ctx.fillStyle = '#d8d8f0';
      U.rr(ctx, -r * 0.7, -r * 0.12, r * 1.4, r * 0.24, r * 0.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      for (k = 0; k < 4; k++) { ctx.beginPath(); ctx.arc(-r * 0.25 + k * r * 0.22, 0, r * 0.05, 0, U.TAU); ctx.fill(); }
      ctx.restore();
    } else if (id === 'musicbox') {
      ctx.fillStyle = '#ffd34d';
      U.rr(ctx, -r * 0.5, -r * 0.25, r, r * 0.6, r * 0.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#ff6fa0';
      ctx.beginPath(); ctx.moveTo(-r * 0.55, -r * 0.25); ctx.lineTo(0, -r * 0.62); ctx.lineTo(r * 0.55, -r * 0.25); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r * 0.5, 0); ctx.lineTo(r * 0.72, 0); ctx.stroke();
    } else if (id === 'drum') {
      ctx.fillStyle = '#ff5c5c';
      U.rr(ctx, -r * 0.5, -r * 0.2, r, r * 0.55, r * 0.1); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff3c0';
      ctx.beginPath(); ctx.ellipse(0, -r * 0.2, r * 0.5, r * 0.2, 0, 0, U.TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.6); ctx.lineTo(-r * 0.05, -r * 0.25); ctx.moveTo(r * 0.4, -r * 0.6); ctx.lineTo(r * 0.05, -r * 0.25); ctx.stroke();
    } else {
      ctx.fillStyle = '#ffb347';
      ctx.beginPath(); ctx.arc(0, r * 0.05, r * 0.45, 0, U.TAU); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-r * 0.4, -r * 0.2); ctx.lineTo(-r * 0.3, -r * 0.65); ctx.lineTo(-r * 0.05, -r * 0.35); ctx.closePath();
      ctx.moveTo(r * 0.4, -r * 0.2); ctx.lineTo(r * 0.3, -r * 0.65); ctx.lineTo(r * 0.05, -r * 0.35); ctx.closePath();
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath(); ctx.arc(-r * 0.17, 0, r * 0.06, 0, U.TAU); ctx.arc(r * 0.17, 0, r * 0.06, 0, U.TAU); ctx.fill();
      ctx.beginPath(); ctx.arc(0, r * 0.12, r * 0.12, 0.2, Math.PI - 0.2); ctx.stroke();
    }
    ctx.restore();
  }

  Piano.prototype.draw = function (ctx) {
    var p = this.inset;
    var pw = this.power;
    var i;

    /* purple wallpaper with diagonal stripes */
    var bg = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
    bg.addColorStop(0, '#8a4cf0');
    bg.addColorStop(1, '#5a2fc4');
    ctx.fillStyle = bg;
    ctx.fillRect(p.x, p.y, p.w, p.h);
    ctx.save();
    ctx.beginPath();
    ctx.rect(p.x, p.y, p.w, p.h);
    ctx.clip();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = p.w * 0.035;
    for (i = -4; i < 16; i++) {
      var sx = p.x + i * p.w * 0.09 + ((this.archSpin * 6) % (p.w * 0.09));
      ctx.beginPath();
      ctx.moveTo(sx, p.y + p.h);
      ctx.lineTo(sx + p.h * 0.6, p.y);
      ctx.stroke();
    }
    ctx.restore();

    /* floating notes and shapes */
    for (i = 0; i < 12; i++) {
      var fx = p.x + ((i * 0.137 + Math.sin(this.archSpin * 0.35 + i) * 0.03) % 1) * p.w;
      var fy = p.y + p.h * (0.14 + ((i * 0.31) % 0.8)) + Math.sin(this.archSpin + i * 1.7) * p.h * 0.015;
      ctx.globalAlpha = 0.25 + 0.4 * pw;
      noteGlyph(ctx, fx, fy, p.h * 0.05, i);
      ctx.globalAlpha = 1;
    }

    /* instrument buttons */
    for (i = 0; i < this.chips.length; i++) {
      if (this.chips[i].type === 'instrument') this.drawChip(ctx, this.chips[i]);
    }

    /* the yellow toy body */
    var bd = this.body;
    var br = Math.min(bd.w, bd.h) * 0.09;
    ctx.save();
    ctx.shadowColor = 'rgba(30,10,80,0.45)';
    ctx.shadowBlur = br * 0.8;
    ctx.shadowOffsetY = br * 0.35;
    var body = ctx.createLinearGradient(0, bd.y, 0, bd.y + bd.h);
    body.addColorStop(0, '#ffe45a');
    body.addColorStop(1, '#ffb11a');
    ctx.fillStyle = body;
    U.rr(ctx, bd.x, bd.y, bd.w, bd.h, br);
    ctx.fill();
    ctx.restore();
    ctx.strokeStyle = '#c96a00';
    ctx.lineWidth = Math.max(3, br * 0.22);
    U.rr(ctx, bd.x, bd.y, bd.w, bd.h, br);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    U.rr(ctx, bd.x + bd.w * 0.03, bd.y + bd.h * 0.025, bd.w * 0.94, bd.h * 0.05, br * 0.3);
    ctx.fill();

    /* speaker grilles */
    ctx.strokeStyle = 'rgba(160,80,0,0.55)';
    ctx.lineWidth = Math.max(2, bd.h * 0.012);
    ctx.lineCap = 'round';
    for (i = 0; i < 6; i++) {
      var gy = bd.y + bd.h * (0.1 + i * 0.045);
      ctx.beginPath();
      ctx.moveTo(bd.x + bd.w * 0.035, gy); ctx.lineTo(bd.x + bd.w * 0.12, gy);
      ctx.moveTo(bd.x + bd.w * 0.88, gy); ctx.lineTo(bd.x + bd.w * 0.965, gy);
      ctx.stroke();
    }

    /* song panel (darker inset) with the rainbow arch in the middle */
    var pn = { x: bd.x + bd.w * 0.15, y: bd.y + bd.h * 0.065, w: bd.w * 0.7, h: bd.h * 0.24 };
    ctx.fillStyle = '#d97a00';
    U.rr(ctx, pn.x, pn.y, pn.w, pn.h, pn.h * 0.3);
    ctx.fill();
    ctx.fillStyle = '#7a3a00';
    U.rr(ctx, pn.x + 3, pn.y + 3, pn.w - 6, pn.h - 6, pn.h * 0.28);
    ctx.fill();
    this.drawArch(ctx, pn);
    for (i = 0; i < this.chips.length; i++) {
      if (this.chips[i].type === 'song') this.drawChip(ctx, this.chips[i]);
    }

    /* keyboard well */
    var kb = this.keyboard;
    ctx.fillStyle = '#7a3a00';
    U.rr(ctx, kb.x - 6, kb.y - 6, kb.w + 12, kb.h + 12, br * 0.5);
    ctx.fill();
    for (i = 0; i < this.keys.length; i++) {
      if (!this.keys[i].black) this.drawKey(ctx, this.keys[i]);
    }
    for (i = 0; i < this.keys.length; i++) {
      if (this.keys[i].black) this.drawKey(ctx, this.keys[i]);
    }

    /* sleepy veil when the plug is out: the colours stay, just softer */
    if (pw < 0.99) {
      ctx.fillStyle = 'rgba(60,20,120,' + (0.28 * (1 - pw)).toFixed(3) + ')';
      U.rr(ctx, bd.x, bd.y, bd.w, bd.h, br);
      ctx.fill();
    }

    /* caption banner */
    var bh = p.h * 0.065;
    var by = p.y + p.h - bh * 1.15;
    ctx.fillStyle = '#ff3d9a';
    U.rr(ctx, p.x + p.w * 0.1, by, p.w * 0.8, bh, bh * 0.4);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 3;
    ctx.stroke();
    U.text(ctx, MG.I18n.t(this.powered ? 'piano.banner.on' : 'piano.banner.off'),
      p.x + p.w / 2, by + bh / 2, bh * 0.55, '#ffffff', 800, 'center', 'middle');
  };

  Piano.prototype.drawArch = function (ctx, pn) {
    var cx = pn.x + pn.w / 2;
    var base = pn.y + pn.h * 0.82;
    var R = pn.h * 0.72;
    var band = R * 0.12;
    var bands = this.archFlash > 0.02 ? 7 : this.arch;
    var pulse = 1 + this.archFlash * 0.1;
    ctx.lineCap = 'round';
    for (var b = 0; b < 7; b++) {
      var lit = b < bands;
      ctx.strokeStyle = lit ? U.hsl(b * 50, 95, 60) : 'rgba(255,255,255,0.14)';
      ctx.lineWidth = band;
      ctx.beginPath();
      ctx.arc(cx, base, (R - b * band) * pulse, Math.PI, 0);
      ctx.stroke();
    }
  };

  Piano.prototype.drawChip = function (ctx, chip) {
    var selected = chip.type === 'instrument'
      ? this.instrument === chip.id
      : this.songId === chip.id;
    var cx = chip.x + chip.w / 2;
    var cy = chip.y + chip.h / 2;
    var r = chip.w / 2 * (selected ? 1.1 : 0.95);
    if (selected) {
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      ctx.beginPath();
      ctx.arc(cx, cy, r * 1.2, 0, U.TAU);
      ctx.fill();
    }
    glossBall(ctx, cx, cy, r, chip.hue, selected);
    if (chip.type === 'instrument') {
      /* a white badge so the little picture reads on any colour */
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.beginPath();
      ctx.arc(cx, cy + r * 0.03, r * 0.72, 0, U.TAU);
      ctx.fill();
      instIcon(ctx, chip.id, cx, cy + r * 0.03, r * 0.72);
    } else {
      noteGlyph(ctx, cx, cy + r * 0.12, r * 1.1, chip.note);
    }
  };

  Piano.prototype.drawKey = function (ctx, key) {
    var glow = this.keyGlow[key.index] || 0;
    var power = this.power;
    var hue = key.hue;
    var sat = key.black ? 35 : 92;
    var lum = key.black ? 24 : 56;
    var r = Math.max(5, Math.min(key.w, key.h) * 0.16);
    var press = glow * Math.min(6, key.h * 0.02);
    key = { x: key.x, y: key.y + press, w: key.w, h: key.h - press, index: key.index,
      black: key.black, hue: key.hue, kind: key.kind, label: key.label };

    if (glow > 0.01) {
      T.glow(ctx, key.x + key.w / 2, key.y + key.h * 0.4,
        Math.max(key.w, key.h) * (0.5 + glow * 0.2), '#ffd39b',
        0.12 + glow * 0.22, 0.35);
    }

    var grad = ctx.createLinearGradient(0, key.y, 0, key.y + key.h);
    grad.addColorStop(0, U.hsl(hue, sat, lum + 18));
    grad.addColorStop(0.5, U.hsl(hue, sat, lum + 8));
    grad.addColorStop(1, U.hsl(hue, sat, lum - 7));
    ctx.fillStyle = grad;
    U.rr(ctx, key.x, key.y, key.w, key.h, r);
    ctx.fill();
    ctx.strokeStyle = glow > 0.05 ? '#ffffff' : INK;
    ctx.lineWidth = glow > 0.05 ? 4 : 3;
    U.rr(ctx, key.x + 0.5, key.y + 0.5, key.w - 1, key.h - 1, r);
    ctx.stroke();

    if (!key.black) {
      /* gloss */
      ctx.fillStyle = 'rgba(255,255,255,' + (0.05 + 0.08 * power).toFixed(3) + ')';
      U.rr(ctx, key.x + key.w * 0.12, key.y + 4, key.w * 0.76, key.h * 0.16, r);
      ctx.fill();

      var faceR = Math.min(key.w * 0.3, key.h * 0.13) * (1 + glow * 0.18);
      this.drawFace(ctx, key.x + key.w / 2, key.y + key.h * 0.38,
        faceR, key.kind, key.hue, 0.6 + 0.4 * power);

      var fs = U.clamp(key.w * 0.22, 8, 14);
      U.text(ctx, key.label, key.x + key.w / 2, key.y + key.h * 0.88,
        fs, 'rgba(255,250,235,' + (0.25 + 0.6 * power).toFixed(3) + ')', 700, 'center', 'middle');
    } else {
      ctx.fillStyle = 'rgba(255,255,255,' + (0.04 + 0.06 * power).toFixed(3) + ')';
      U.rr(ctx, key.x + key.w * 0.2, key.y + 4, key.w * 0.6, key.h * 0.18, r);
      ctx.fill();
    }
  };

  /* One small, original face per white key. No image assets. */
  Piano.prototype.drawFace = function (ctx, x, y, r, kind, hue, alpha) {
    if (r < 2) return;
    ctx.save();
    ctx.globalAlpha = U.clamp(alpha, 0, 1);
    ctx.fillStyle = 'rgba(255,246,226,0.92)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, U.TAU);
    ctx.fill();

    /* ears */
    ctx.fillStyle = U.hsl(hue, 45, 42);
    if (kind === 'rabbit') {
      ctx.beginPath();
      ctx.ellipse(x - r * 0.45, y - r * 0.95, r * 0.22, r * 0.5, -0.2, 0, U.TAU);
      ctx.ellipse(x + r * 0.45, y - r * 0.95, r * 0.22, r * 0.5, 0.2, 0, U.TAU);
      ctx.fill();
    } else if (kind === 'cat' || kind === 'fox') {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.85, y - r * 0.35);
      ctx.lineTo(x - r * 0.7, y - r * 1.25);
      ctx.lineTo(x - r * 0.2, y - r * 0.72);
      ctx.closePath();
      ctx.moveTo(x + r * 0.85, y - r * 0.35);
      ctx.lineTo(x + r * 0.7, y - r * 1.25);
      ctx.lineTo(x + r * 0.2, y - r * 0.72);
      ctx.closePath();
      ctx.fill();
    } else if (kind === 'bear' || kind === 'mouse' || kind === 'sheep') {
      ctx.beginPath();
      ctx.arc(x - r * 0.78, y - r * 0.7, r * 0.32, 0, U.TAU);
      ctx.arc(x + r * 0.78, y - r * 0.7, r * 0.32, 0, U.TAU);
      ctx.fill();
    } else if (kind === 'bird' || kind === 'owl' || kind === 'duck') {
      ctx.beginPath();
      ctx.moveTo(x - r * 0.9, y + r * 0.35);
      ctx.lineTo(x - r * 0.5, y - r * 0.1);
      ctx.lineTo(x - r * 0.15, y + r * 0.35);
      ctx.closePath();
      ctx.fill();
    }

    /* rosy cheeks */
    ctx.fillStyle = 'rgba(255,120,140,0.45)';
    ctx.beginPath();
    ctx.arc(x - r * 0.58, y + r * 0.2, r * 0.17, 0, U.TAU);
    ctx.arc(x + r * 0.58, y + r * 0.2, r * 0.17, 0, U.TAU);
    ctx.fill();

    /* eyes and beak/smile */
    ctx.fillStyle = '#241a14';
    ctx.beginPath();
    ctx.arc(x - r * 0.34, y - r * 0.05, Math.max(0.8, r * 0.11), 0, U.TAU);
    ctx.arc(x + r * 0.34, y - r * 0.05, Math.max(0.8, r * 0.11), 0, U.TAU);
    ctx.fill();
    if (kind === 'bird' || kind === 'owl' || kind === 'duck') {
      ctx.fillStyle = 'rgba(230,150,60,0.9)';
      ctx.beginPath();
      ctx.moveTo(x - r * 0.16, y + r * 0.18);
      ctx.lineTo(x + r * 0.16, y + r * 0.18);
      ctx.lineTo(x, y + r * 0.45);
      ctx.closePath();
      ctx.fill();
    } else {
      ctx.strokeStyle = '#241a14';
      ctx.lineWidth = Math.max(0.8, r * 0.1);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(x, y + r * 0.22, r * 0.24, 0.15, Math.PI - 0.15);
      ctx.stroke();
    }
    ctx.restore();
  };

  MG.Games = MG.Games || {};
  MG.Games.piano = Piano;
})(window.MG);
