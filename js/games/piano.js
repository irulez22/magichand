/* Game - Magic Music (id `piano`).
   A stage of recorded instruments and a rainbow keyboard: hold the plug to
   wake it, then touch one or more keys. Six instruments (piano, guitar, harp,
   flute, cat voice, drums) and four Norwegian nursery rhymes are always
   available. The selected instrument is shown on the stage above the keyboard.
   Completing a tune glows the stage and returns to free play. No score, timer
   or failure. */
window.MG = window.MG || {};
(function (MG) {
  'use strict';
  var U = MG.U;
  var FX = MG.FX;
  var T = MG.Theme;

  var WHITE = [
    { midi: 60 }, { midi: 62 }, { midi: 64 }, { midi: 65 }, { midi: 67 },
    { midi: 69 }, { midi: 71 }, { midi: 72 }, { midi: 74 }, { midi: 76 }
  ];
  var BLACK = [
    { midi: 61, after: 0 }, { midi: 63, after: 1 }, { midi: 66, after: 3 },
    { midi: 68, after: 4 }, { midi: 70, after: 5 }
  ];
  var HUES = [8, 26, 44, 92, 132, 168, 196, 220, 248, 276];

  var INSTRUMENTS = [
    { id: 'piano', label: 'Piano', timbre: 'piano', bank: 'piano', icon: 'assets/music/btn-piano.png', accent: '#ffd39b' },
    { id: 'guitar', label: 'Guitar', timbre: 'guitar', bank: 'guitar', icon: 'assets/music/btn-guitar.png', accent: '#ffb066' },
    { id: 'harp', label: 'Harp', timbre: 'harp', bank: 'harp', icon: 'assets/music/btn-harp.png', accent: '#8fe3d2' },
    { id: 'flute', label: 'Flute', timbre: 'flute', bank: 'flute', icon: 'assets/music/btn-panflute.png', accent: '#9fd0ff' },
    { id: 'cat', label: 'Cat', timbre: 'animal', bank: 'cat', icon: 'assets/music/btn-cat.png', accent: '#ffa8cf', voice: 'cat' },
    { id: 'drums', label: 'Drums', timbre: 'drum', bank: 'drums', icon: 'assets/music/btn-drums.png', accent: '#ff9a8a' }
  ];

  /* Traditional Norwegian rhymes (public domain). [midi, beats]
     All four fit the ten white keys C4..E5. Petter is the Itsy-Bitsy melody
     transposed to C so the whole tune stays in the child's reach; Bjørnen is
     Frère Jacques in F, which keeps its falling "ding-dang-dong" ending. */
  var SONGS = {
    lam: {
      label: 'Bæ, bæ, lille lam',
      beat: 0.56,
      notes: [
        [60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2],
        [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]
      ]
    },
    petter: {
      label: 'Lille Petter Edderkopp',
      beat: 0.6,
      /* The Itsy-Bitsy tune in C, with the swung rhythm and rests from the
         traditional MIDI: [midi, wait before next, held length]. */
      notes: [
        [60, 0.5, 0.45], [65, 1, 0.9], [65, 0.5, 0.45], [65, 1, 0.9],
        [67, 0.5, 0.45], [69, 1.5, 1.35], [69, 1, 0.9],
        [69, 0.5, 0.45], [67, 1, 0.9], [65, 0.5, 0.45], [67, 1, 0.9],
        [69, 0.5, 0.45], [65, 3, 0.9],
        [69, 1.5, 1.35], [69, 1, 0.9], [70, 0.5, 0.45],
        [72, 1.5, 1.35], [72, 1.5, 1.35], [70, 1, 0.9], [69, 0.5, 0.45],
        [70, 1, 0.9], [72, 0.5, 0.45], [69, 3, 0.9],
        [65, 1.5, 1.35], [65, 1, 0.9], [67, 0.5, 0.45],
        [69, 1.5, 1.35], [69, 1.5, 1.35], [67, 1, 0.9], [65, 0.5, 0.45],
        [67, 1, 0.9], [69, 0.5, 0.45], [65, 1.5, 1.35],
        [60, 1, 0.9], [60, 0.5, 0.45], [65, 1, 0.9], [65, 0.5, 0.45],
        [65, 1, 0.9], [67, 0.5, 0.45], [69, 1.5, 1.35], [69, 1, 0.9],
        [69, 0.5, 0.45], [67, 1, 0.9], [65, 0.5, 0.45], [67, 1, 0.9],
        [69, 0.5, 0.45], [65, 2, 1.8]
      ]
    },
    bjornen: {
      label: 'Bjørnen sover',
      beat: 0.6,
      /* The traditional "Gubben Noak" melody in D, as used for Bjørnen sover
         (not Fader Jakob). */
      notes: [
        [62, 0.5], [62, 0.5], [62, 0.5], [66, 0.5],
        [64, 0.5], [64, 0.5], [64, 0.5], [67, 0.5],
        [66, 0.5], [66, 0.5], [64, 0.5], [64, 0.5], [62, 2, 1.35],
        [66, 0.5], [66, 0.5], [66, 0.5], [66, 0.5], [69, 1], [67, 1],
        [64, 0.5], [64, 0.5], [64, 0.5], [64, 0.5], [67, 1], [66, 1],
        [62, 0.5], [62, 0.5], [62, 0.5], [66, 0.5],
        [64, 0.5], [64, 0.5], [64, 0.5], [67, 0.5],
        [66, 0.5], [66, 0.5], [64, 0.5], [64, 0.5], [62, 2, 1.5]
      ]
    },
    bat: {
      label: 'Ro, ro, ro din båt',
      beat: 0.58,
      notes: [
        [60, 0.5], [60, 0.5], [60, 0.5], [62, 0.5], [64, 1],
        [64, 0.5], [62, 0.5], [64, 0.5], [65, 0.5], [67, 1.5],
        [72, 0.5], [72, 0.5], [72, 0.5], [67, 0.5], [67, 0.5], [67, 0.5],
        [64, 0.5], [64, 0.5], [64, 0.5], [60, 0.5], [60, 0.5], [60, 0.5],
        [67, 0.5], [65, 0.5], [64, 0.5], [62, 0.5], [60, 2]
      ]
    }
  };
  var BEAT = 0.6;

  /* Sprite cache: plain <img> tags against local files (works from file://). */
  var IMG = {};
  function image(src) {
    if (!IMG[src]) {
      var im = new Image();
      im.src = src;
      IMG[src] = im;
    }
    return IMG[src];
  }
  function ready(im) { return im && im.complete && im.naturalWidth > 0; }

  /* Draw an image inside a box, keeping its aspect ratio (contain). */
  function drawFit(ctx, im, x, y, w, h) {
    if (!ready(im)) return false;
    var r = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    var dw = im.naturalWidth * r;
    var dh = im.naturalHeight * r;
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    return true;
  }

  function wrapLabel(ctx, text, maxW, fs) {
    T.font(ctx, fs, 600, false);
    var words = text.split(' ');
    var lines = [];
    var line = '';
    for (var i = 0; i < words.length; i++) {
      var test = line ? line + ' ' + words[i] : words[i];
      if (line && ctx.measureText(test).width > maxW) {
        lines.push(line);
        line = words[i];
      } else {
        line = test;
      }
    }
    if (line) lines.push(line);
    return lines;
  }

  function Piano(app) {
    this.instrument = 'piano';
    this.songId = null;
    this.song = null;
    this.songIndex = 0;
    this.songT = 0;
    this.songWait = 0;
    this.songStarted = false;
    this.songKey = -1;
    this.songGlow = 0;
    this.stageGlow = 0;
    this.keys = [];
    this.chips = [];
    this.keyGlow = [];
    this.power = 0;
    this.powered = false;
    this.lastNote = null;
    this.holdStyle = 'plug';
    this.keepLit = true;
    MG.BaseGame.call(this, app);
    this.id = 'piano';
    this.title = 'Magic Music';
  }

  Piano.prototype = Object.create(MG.BaseGame.prototype);
  Piano.prototype.constructor = Piano;

  Piano.prototype.instrumentDef = function (id) {
    for (var i = 0; i < INSTRUMENTS.length; i++) {
      if (INSTRUMENTS[i].id === (id || this.instrument)) return INSTRUMENTS[i];
    }
    return INSTRUMENTS[0];
  };

  /* --------------------------------------------------------------- layout */

  Piano.prototype.layout = function () {
    var p = this.inset;
    var i;

    var railY = p.y + p.h * 0.015;
    var railH = Math.min(p.h * 0.155, p.w * 0.17);
    var railW = p.w * 0.14;
    this.instrumentRail = { x: p.x + p.w * 0.02, y: railY, w: p.w * 0.96, h: railH };

    this.chips = [];
    for (i = 0; i < INSTRUMENTS.length; i++) {
      this.chips.push({
        type: 'instrument', id: INSTRUMENTS[i].id, label: INSTRUMENTS[i].label,
        icon: INSTRUMENTS[i].icon,
        x: p.x + p.w * 0.02 + i * p.w * 0.16, y: railY, w: railW, h: railH
      });
    }

    var songY = railY + railH + p.h * 0.015;
    var songH = Math.min(p.h * 0.085, p.w * 0.10);
    this.songRailY = songY;
    var ids = Object.keys(SONGS);
    for (i = 0; i < ids.length; i++) {
      this.chips.push({
        type: 'song', id: ids[i], label: SONGS[ids[i]].label,
        x: p.x + p.w * 0.02 + i * p.w * 0.24, y: songY, w: p.w * 0.21, h: songH
      });
    }

    /* The stage replaces the old sticker shelf: a real, changing picture of
       the selected instrument, with the current song underneath. */
    var stageY = songY + songH + p.h * 0.015;
    var stageH = Math.min(p.h * 0.14, p.w * 0.17);
    this.stageBox = {
      x: p.x + p.w * 0.02,
      y: stageY,
      w: p.w * 0.96,
      h: stageH
    };

    var keyY = stageY + stageH + p.h * 0.012;
    var keyH = Math.max(p.h * 0.2, p.y + p.h - keyY - p.h * 0.01);
    var keyW = p.w / WHITE.length;

    this.keyboard = { x: p.x, y: keyY, w: p.w, h: keyH };
    this.keys = [];
    this.keyGlow = [];

    for (i = 0; i < WHITE.length; i++) {
      this.keys.push({
        index: this.keys.length,
        black: false,
        midi: WHITE[i].midi,
        sprite: 'assets/music/keys/key-' + ((i % 6) + 2) + '.png',
        hue: HUES[i],
        x: p.x + i * keyW + 1,
        y: keyY,
        w: Math.max(8, keyW - 2),
        h: keyH
      });
      this.keyGlow.push(0);
    }
    for (i = 0; i < BLACK.length; i++) {
      var b = BLACK[i];
      var bx = p.x + (b.after + 1) * keyW - keyW * 0.31;
      this.keys.push({
        index: this.keys.length,
        black: true,
        midi: b.midi,
        sprite: 'assets/music/keys/key-black.png',
        hue: HUES[b.after],
        x: bx,
        y: keyY,
        w: Math.max(5, keyW * 0.62),
        h: keyH * 0.56
      });
      this.keyGlow.push(0);
    }
  };

  Piano.prototype.enter = function () {
    var i;
    this.songId = null;
    this.song = null;
    this.songIndex = 0;
    this.songT = 0;
    this.songWait = 0;
    this.songStarted = false;
    this.songKey = -1;
    this.songGlow = 0;
    this.stageGlow = 0;
    this.lastNote = null;
    this.power = 0;

    /* Warm the sprite cache and the recorded banks (decoding is async; the
       synthesised voices cover the first touches). */
    for (i = 0; i < INSTRUMENTS.length; i++) {
      image(INSTRUMENTS[i].icon);
      MG.Audio.loadBank(INSTRUMENTS[i].bank);
    }
    for (i = 1; i <= 8; i++) image('assets/music/keys/key-' + i + '.png');
    image('assets/music/keys/key-black.png');
  };

  /* ---------------------------------------------------------------- input */

  Piano.prototype.keyAt = function (x, y) {
    var i;
    for (i = 0; i < this.keys.length; i++) {
      var k = this.keys[i];
      if (x >= k.x && x <= k.x + k.w && y >= k.y && y <= k.y + k.h) {
        if (k.black) return k;
      }
    }
    for (i = 0; i < this.keys.length; i++) {
      var w = this.keys[i];
      if (!w.black && x >= w.x && x <= w.x + w.w && y >= w.y && y <= w.y + w.h) return w;
    }
    return null;
  };

  Piano.prototype.nearestKey = function (x) {
    var best = null;
    var bd = Infinity;
    for (var i = 0; i < this.keys.length; i++) {
      var k = this.keys[i];
      if (k.black) continue;
      var d = Math.abs(x - (k.x + k.w / 2));
      if (d < bd) { bd = d; best = k; }
    }
    return best;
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

  Piano.prototype.playKey = function (key, soft, duration) {
    if (!key) return;
    var def = this.instrumentDef();
    var pan = U.clamp((key.x + key.w / 2 - this.play.x) / this.play.w * 2 - 1, -1, 1) * 0.45;
    var sustain = soft && duration ? Math.max(0.3, duration + 0.18) : 1.4;
    MG.Audio.loadBank(def.bank);
    MG.Audio.note(key.midi, def.timbre, soft ? 0.065 : 0.1, pan, def.voice || 'cat', def.bank, sustain);
    this.lastNote = { midi: key.midi, instrument: this.instrument, key: key.index, at: this.t };
    this.keyGlow[key.index] = 1;
    this.songKey = key.index;
    this.songGlow = 1;
    if (!this.calm) {
      FX.sparkle(key.x + key.w / 2, key.y + key.h * 0.42,
        key.black ? 2 : 4, key.hue);
      FX.ring(key.x + key.w / 2, key.y + key.h * 0.42, {
        r0: 3, r1: Math.min(key.w, key.h) * 0.4, hue: key.hue,
        width: 2, dur: 0.45, alpha: 0.35
      });
    }
  };

  Piano.prototype.selectInstrument = function (id) {
    this.instrument = id;
    this.stageGlow = 1;
    MG.Audio.loadBank(this.instrumentDef().bank);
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
    this.songWait = 0;
    this.songStarted = false;
    this.stageGlow = 1;
  };

  Piano.prototype.finishSong = function () {
    this.song = null;
    this.songId = null;
    this.songStarted = false;
    this.songIndex = 0;
    this.songT = 0;
    this.songWait = 0;
    this.songKey = -1;
    this.songGlow = 1;
    this.stageGlow = 1;
    MG.Audio.play('sparkle');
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
    if (!key && this.settings.anyTouch) key = this.nearestKey(x);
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
    if (this.songGlow > 0) this.songGlow = Math.max(0, this.songGlow - dt * 1.5);
    if (this.stageGlow > 0) this.stageGlow = Math.max(0, this.stageGlow - dt * 1.6);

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
        var beat = this.song.beat || BEAT;
        if (firstKey) this.playKey(firstKey, true, (first[2] !== undefined ? first[2] : first[1]) * beat);
        this.songIndex = 1;
        this.songT = 0;
        this.songWait = first ? first[1] * beat : 0;
      } else {
        this.songT += dt;
        var guard = 0;
        while (this.song && guard < 8) {
          if (this.songT < this.songWait) break;
          this.songT -= this.songWait;
          if (this.songIndex >= this.song.notes.length) {
            this.finishSong();
            break;
          }
          var note = this.song.notes[this.songIndex];
          var target = this.keyForMidi(note[0]);
          var beat = this.song.beat || BEAT;
          var hold = note[2] !== undefined ? note[2] : note[1];
          if (target) this.playKey(target, true, hold * beat);
          this.songWait = note[1] * beat;
          this.songIndex += 1;
          guard += 1;
        }
      }
    }
  };

  /* ----------------------------------------------------------------- draw */

  Piano.prototype.draw = function (ctx) {
    var p = this.inset;
    var i;

    var bg = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
    bg.addColorStop(0, 'rgba(46,26,74,1)');
    bg.addColorStop(0.42, 'rgba(24,14,40,1)');
    bg.addColorStop(1, 'rgba(10,7,18,1)');
    ctx.fillStyle = bg;
    ctx.fillRect(p.x, p.y, p.w, p.h);

    this.drawStage(ctx);

    if (this.power > 0.01) {
      T.glow(ctx, p.x + p.w / 2, this.keyboard.y + this.keyboard.h * 0.2,
        p.w * 0.55, T.C.amber, 0.05 + 0.07 * this.power, 0.5);
    }

    for (i = 0; i < this.chips.length; i++) this.drawChip(ctx, this.chips[i]);

    for (i = 0; i < this.keys.length; i++) {
      if (!this.keys[i].black) this.drawKey(ctx, this.keys[i]);
    }
    for (i = 0; i < this.keys.length; i++) {
      if (this.keys[i].black) this.drawKey(ctx, this.keys[i]);
    }
  };

  /* The stage: a large picture of the instrument that is actually selected,
     its name, the current song and a small equalizer that breathes with the
     power/notes. */
  Piano.prototype.drawStage = function (ctx) {
    var box = this.stageBox;
    if (!box) return;
    var def = this.instrumentDef();
    var accent = def.accent || T.C.amber;
    var iconSize = box.h * 0.76;
    var glow = 0.16 + 0.22 * this.power + 0.2 * this.stageGlow;

    var g = ctx.createLinearGradient(0, box.y, 0, box.y + box.h);
    g.addColorStop(0, 'rgba(18,12,30,0.72)');
    g.addColorStop(1, 'rgba(9,6,16,0.62)');
    ctx.fillStyle = g;
    U.rr(ctx, box.x, box.y, box.w, box.h, box.h * 0.24);
    ctx.fill();
    ctx.strokeStyle = T.rgba(T.C.brass, 0.2 + 0.25 * this.stageGlow);
    ctx.lineWidth = 1.2;
    U.rr(ctx, box.x + 0.5, box.y + 0.5, box.w - 1, box.h - 1, box.h * 0.24);
    ctx.stroke();

    T.glow(ctx, box.x + box.h * 0.62, box.y + box.h * 0.5, box.h * 1.05, accent, glow, 0.4);

    /* Later, a `stage` image per instrument can replace the drawn shape; until
       then each instrument gets a simple, recognisable silhouette. */
    var sx = box.x + box.h * 0.16;
    var sy = box.y + (box.h - iconSize) / 2;
    var drawnStage = false;
    if (def.stage && ready(image(def.stage))) {
      drawnStage = drawFit(ctx, image(def.stage), sx, sy, iconSize, iconSize);
    }
    if (!drawnStage) {
      this.drawInstrumentShape(ctx, def.id, sx, sy, iconSize, iconSize, accent);
    }

    var tx = box.x + box.h * 0.96;
    T.text(ctx, def.label, tx, box.y + box.h * 0.36,
      U.clamp(box.h * 0.26, 12, 26), T.C.ink, 600, true, 'left');

    var sub = this.song && this.songId
      ? SONGS[this.songId].label
      : (this.powered ? 'Tap a key' : 'Plug in to play');
    T.text(ctx, sub, tx, box.y + box.h * 0.7,
      U.clamp(box.h * 0.17, 9, 15), T.rgba(T.C.inkSoft, 0.85), 500, false, 'left');

    /* equalizer bars */
    var bars = 5;
    var bw = box.h * 0.055;
    var gap = box.h * 0.035;
    var bx = box.x + box.w - (bars * (bw + gap)) - box.h * 0.16;
    var baseY = box.y + box.h * 0.78;
    for (var i = 0; i < bars; i++) {
      var level = (0.18 + 0.58 * Math.abs(Math.sin(this.t * 2.6 + i * 0.9))) *
        (0.25 + 0.75 * this.power);
      if (this.songGlow > 0) level = Math.min(1, level + this.songGlow * 0.25);
      var hh = box.h * level;
      ctx.fillStyle = T.rgba(accent, 0.35 + 0.45 * this.power);
      U.rr(ctx, bx + i * (bw + gap), baseY - hh, bw, hh, bw * 0.4);
      ctx.fill();
    }
  };

  /* Simple stage silhouettes; the parent asked for basic shapes now and better
     sprites later. Everything is drawn in a 1x1 box so it scales with the
     stage. */
  Piano.prototype.drawInstrumentShape = function (ctx, id, x, y, w, h, accent) {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(w, h);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    if (id === 'guitar') {
      ctx.save();
      ctx.translate(0.5, 0.52);
      ctx.rotate(-0.38);
      ctx.fillStyle = '#7a4b2a';
      U.rr(ctx, -0.045, -0.5, 0.09, 0.62, 0.03);
      ctx.fill();
      ctx.fillStyle = '#5c3720';
      U.rr(ctx, -0.075, -0.6, 0.15, 0.13, 0.03);
      ctx.fill();
      ctx.fillStyle = '#c98a4b';
      ctx.beginPath();
      ctx.arc(0, 0.22, 0.2, 0, U.TAU);
      ctx.arc(0, 0.46, 0.27, 0, U.TAU);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.arc(0, 0.22, 0.2, 0, U.TAU);
      ctx.arc(0, 0.46, 0.27, 0, U.TAU);
      ctx.stroke();
      ctx.fillStyle = '#2e1b12';
      ctx.beginPath();
      ctx.arc(0, 0.28, 0.075, 0, U.TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,210,0.72)';
      ctx.lineWidth = 0.012;
      for (var g = -1; g <= 1; g++) {
        ctx.beginPath();
        ctx.moveTo(g * 0.035, -0.42);
        ctx.lineTo(g * 0.025, 0.46);
        ctx.stroke();
      }
      ctx.restore();
    } else if (id === 'harp') {
      ctx.strokeStyle = accent;
      ctx.lineWidth = 0.045;
      ctx.beginPath();
      ctx.moveTo(0.15, 0.88);
      ctx.quadraticCurveTo(0.08, 0.3, 0.36, 0.1);
      ctx.lineTo(0.82, 0.22);
      ctx.lineTo(0.72, 0.88);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,240,210,0.55)';
      ctx.lineWidth = 0.014;
      for (var s = 0; s < 7; s++) {
        var t = s / 6;
        ctx.beginPath();
        ctx.moveTo(0.38 + t * 0.38, 0.12 + t * 0.1);
        ctx.lineTo(0.28 + t * 0.4, 0.86);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.2)';
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(0.18, 0.86);
      ctx.lineTo(0.7, 0.86);
      ctx.stroke();
    } else if (id === 'flute') {
      var pipes = 5;
      for (var f = 0; f < pipes; f++) {
        var px = 0.16 + f * 0.14;
        var ph = 0.3 + f * 0.11;
        ctx.fillStyle = f % 2 ? '#e8c88f' : '#d6b276';
        U.rr(ctx, px, 0.86 - ph, 0.11, ph, 0.045);
        ctx.fill();
        ctx.fillStyle = '#5a3d25';
        U.rr(ctx, px, 0.86 - ph, 0.11, 0.045, 0.02);
        ctx.fill();
      }
      ctx.strokeStyle = accent;
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.moveTo(0.12, 0.58);
      ctx.lineTo(0.84, 0.58);
      ctx.stroke();
    } else if (id === 'cat') {
      ctx.fillStyle = accent;
      ctx.beginPath();
      ctx.moveTo(0.2, 0.4);
      ctx.lineTo(0.24, 0.08);
      ctx.lineTo(0.45, 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(0.8, 0.4);
      ctx.lineTo(0.76, 0.08);
      ctx.lineTo(0.55, 0.3);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#f2b25e';
      ctx.beginPath();
      ctx.ellipse(0.5, 0.56, 0.32, 0.3, 0, 0, U.TAU);
      ctx.fill();
      ctx.fillStyle = '#22160f';
      ctx.beginPath();
      ctx.ellipse(0.38, 0.52, 0.05, 0.07, 0, 0, U.TAU);
      ctx.ellipse(0.62, 0.52, 0.05, 0.07, 0, 0, U.TAU);
      ctx.fill();
      ctx.fillStyle = '#d66a7a';
      ctx.beginPath();
      ctx.moveTo(0.46, 0.62);
      ctx.lineTo(0.54, 0.62);
      ctx.lineTo(0.5, 0.67);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,240,220,0.65)';
      ctx.lineWidth = 0.012;
      for (var whisk = -1; whisk <= 1; whisk += 2) {
        ctx.beginPath();
        ctx.moveTo(0.42 + whisk * 0.02, 0.65);
        ctx.lineTo(0.42 + whisk * 0.22, 0.6);
        ctx.moveTo(0.42 + whisk * 0.02, 0.68);
        ctx.lineTo(0.42 + whisk * 0.22, 0.72);
        ctx.stroke();
      }
    } else if (id === 'drums') {
      ctx.fillStyle = '#7a2d2d';
      ctx.beginPath();
      ctx.ellipse(0.47, 0.56, 0.27, 0.23, 0, 0, U.TAU);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 0.03;
      ctx.beginPath();
      ctx.ellipse(0.47, 0.56, 0.27, 0.23, 0, 0, U.TAU);
      ctx.stroke();
      ctx.fillStyle = '#e8d7b2';
      ctx.beginPath();
      ctx.ellipse(0.47, 0.56, 0.2, 0.17, 0, 0, U.TAU);
      ctx.fill();
      ctx.fillStyle = '#8f3a3a';
      ctx.beginPath();
      ctx.ellipse(0.25, 0.28, 0.13, 0.11, 0, 0, U.TAU);
      ctx.ellipse(0.5, 0.24, 0.12, 0.1, 0, 0, U.TAU);
      ctx.fill();
      ctx.strokeStyle = accent;
      ctx.lineWidth = 0.022;
      ctx.beginPath();
      ctx.ellipse(0.25, 0.28, 0.13, 0.11, 0, 0, U.TAU);
      ctx.ellipse(0.5, 0.24, 0.12, 0.1, 0, 0, U.TAU);
      ctx.stroke();
      ctx.strokeStyle = '#e8c88f';
      ctx.lineWidth = 0.02;
      ctx.beginPath();
      ctx.moveTo(0.7, 0.16);
      ctx.lineTo(0.86, 0.08);
      ctx.moveTo(0.72, 0.22);
      ctx.lineTo(0.9, 0.18);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.5)';
      ctx.lineWidth = 0.012;
      ctx.beginPath();
      ctx.moveTo(0.7, 0.34);
      ctx.lineTo(0.9, 0.28);
      ctx.stroke();
    } else {
      /* piano / fallback */
      ctx.fillStyle = '#3a2330';
      U.rr(ctx, 0.08, 0.14, 0.84, 0.55, 0.07);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      U.rr(ctx, 0.12, 0.18, 0.76, 0.12, 0.03);
      ctx.fill();
      ctx.fillStyle = '#f4e8cf';
      U.rr(ctx, 0.12, 0.54, 0.76, 0.16, 0.02);
      ctx.fill();
      ctx.fillStyle = '#241a24';
      for (var k = 0; k < 5; k++) {
        U.rr(ctx, 0.17 + k * 0.14, 0.54, 0.055, 0.1, 0.012);
        ctx.fill();
      }
      ctx.strokeStyle = '#2a1b2e';
      ctx.lineWidth = 0.04;
      ctx.beginPath();
      ctx.moveTo(0.2, 0.69);
      ctx.lineTo(0.2, 0.88);
      ctx.moveTo(0.8, 0.69);
      ctx.lineTo(0.8, 0.88);
      ctx.stroke();
      ctx.fillStyle = accent;
      U.rr(ctx, 0.38, 0.04, 0.24, 0.1, 0.02);
      ctx.fill();
    }

    ctx.restore();
  };

  Piano.prototype.drawChip = function (ctx, chip) {
    var selected = chip.type === 'instrument'
      ? this.instrument === chip.id
      : this.songId === chip.id;
    var r = Math.min(chip.w, chip.h) * (chip.type === 'instrument' ? 0.24 : 0.3);

    if (selected && chip.type === 'instrument') {
      T.glow(ctx, chip.x + chip.w / 2, chip.y + chip.h / 2,
        Math.max(chip.w, chip.h) * 0.72, T.C.amber, 0.24, 0.45);
    }

    ctx.fillStyle = selected ? 'rgba(232,198,128,0.2)' : 'rgba(255,255,255,0.07)';
    U.rr(ctx, chip.x, chip.y, chip.w, chip.h, r);
    ctx.fill();
    ctx.strokeStyle = selected ? 'rgba(232,198,128,0.85)' : 'rgba(232,198,128,0.2)';
    ctx.lineWidth = selected ? 2 : 1;
    U.rr(ctx, chip.x + 0.5, chip.y + 0.5, chip.w - 1, chip.h - 1, r);
    ctx.stroke();

    if (chip.type === 'instrument') {
      var pad = chip.w * 0.03;
      var iconBoxH = chip.h * 0.74;
      if (!drawFit(ctx, image(chip.icon), chip.x + pad, chip.y + pad * 0.4,
        chip.w - pad * 2, iconBoxH - pad * 0.6)) {
        U.text(ctx, chip.label, chip.x + chip.w / 2, chip.y + iconBoxH / 2,
          U.clamp(chip.h * 0.24, 8, 14), selected ? T.C.gold : 'rgba(220,212,230,0.62)',
          600, 'center', 'middle');
      }
      U.text(ctx, chip.label, chip.x + chip.w / 2, chip.y + chip.h - chip.h * 0.16,
        U.clamp(chip.h * 0.15, 7, 12),
        selected ? 'rgba(255,226,170,0.95)' : 'rgba(225,218,235,0.6)',
        600, 'center', 'middle');
    } else {
      /* full song names, wrapped to at most two lines */
      var fs = U.clamp(chip.h * 0.34, 8, 13);
      var lines = wrapLabel(ctx, chip.label, chip.w * 0.88, fs);
      while (lines.length > 2 && fs > 7) {
        fs -= 1;
        lines = wrapLabel(ctx, chip.label, chip.w * 0.88, fs);
      }
      var lh = fs * 1.22;
      var startY = chip.y + chip.h / 2 - ((lines.length - 1) * lh) / 2;
      for (var i = 0; i < lines.length; i++) {
        U.text(ctx, lines[i], chip.x + chip.w / 2, startY + i * lh,
          fs, selected ? T.C.gold : 'rgba(220,212,230,0.68)', 600, 'center', 'middle');
      }
    }
  };

  /* Keys are the app's own rounded, colourful key images. */
  Piano.prototype.drawKey = function (ctx, key) {
    var glow = this.keyGlow[key.index] || 0;
    var power = this.power;
    var r = Math.max(3, Math.min(key.w, key.h) * 0.1);
    var shape = Math.max(5, Math.min(key.w, key.h) * 0.16);

    if (glow > 0.01) {
      T.glow(ctx, key.x + key.w / 2, key.y + key.h * 0.35,
        Math.max(key.w, key.h) * (0.55 + glow * 0.2), '#ffd39b',
        0.14 + glow * 0.22, 0.35);
    }

    var drawn = false;
    /* White keys are drawn as one continuous 10-colour keyboard. The old key
       sprites had special first/last caps, which made a seam mid-keyboard. */
    if (key.black && ready(image(key.sprite))) {
      ctx.drawImage(image(key.sprite), key.x, key.y, key.w, key.h);
      drawn = true;
    }

    if (!drawn) {
      var sat = key.black ? 12 : 88;
      var lum = key.black ? Math.round(8 + 7 * power) : Math.round(24 + 40 * power);
      var grad = ctx.createLinearGradient(0, key.y, 0, key.y + key.h);
      grad.addColorStop(0, U.hsl(key.hue, sat, lum + 24));
      grad.addColorStop(0.5, U.hsl(key.hue, sat, lum + 6));
      grad.addColorStop(1, U.hsl(key.hue, sat, lum - 14));
      ctx.fillStyle = grad;
      U.rr(ctx, key.x, key.y, key.w, key.h, r);
      ctx.fill();
      ctx.strokeStyle = 'rgba(28,16,12,0.7)';
      ctx.lineWidth = 1.4;
      U.rr(ctx, key.x + 0.5, key.y + 0.5, key.w - 1, key.h - 1, r);
      ctx.stroke();

      if (!key.black) {
        var cx = key.x + key.w / 2;
        ctx.fillStyle = U.hsl(key.hue, 100, 84, 0.32);
        ctx.beginPath();
        ctx.ellipse(cx, key.y + key.h * 0.64, key.w * 0.27, key.h * 0.135, 0, 0, U.TAU);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.beginPath();
        ctx.ellipse(cx - key.w * 0.08, key.y + key.h * 0.16, key.w * 0.24, key.h * 0.06, -0.12, 0, U.TAU);
        ctx.fill();
      }
    }

    /* held keys glow; dim when the plug is out so the picture reads */
    var shade = key.black
      ? 0.35 + 0.0 * power
      : 0.32 * (1 - power);
    if (shade > 0.01) {
      ctx.fillStyle = 'rgba(6,4,12,' + shade.toFixed(3) + ')';
      U.rr(ctx, key.x, key.y, key.w, key.h, shape);
      ctx.fill();
    }
    if (glow > 0.02) {
      ctx.fillStyle = 'rgba(255,240,200,' + (0.22 * glow).toFixed(3) + ')';
      U.rr(ctx, key.x, key.y, key.w, key.h, shape);
      ctx.fill();
    }
  };

  MG.Games = MG.Games || {};
  MG.Games.piano = Piano;
  MG.Games.piano.SONGS = SONGS;
})(window.MG);
