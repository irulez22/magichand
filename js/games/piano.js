/* Game - Magic Music (id `piano`).
   A stage of recorded instruments and a rainbow keyboard: hold the plug to
   wake it, then touch one or more keys. Six instruments (piano, guitar, harp,
   flute, cat voice, drums) and four Norwegian nursery rhymes are always
   available. Completing a tune or ten free notes earns a sticker; ten stickers
   fill the shelf and it gently clears for a new one. No score, timer or
   failure. */
window.MG = window.MG || {};
(function (MG) {
  'use strict';
  var U = MG.U;
  var FX = MG.FX;
  var T = MG.Theme;

  var WHITE = [
    { midi: 60 }, { midi: 62 }, { midi: 64 }, { midi: 65 }, { midi: 67 }, { midi: 69 },
    { midi: 71 }, { midi: 72 }, { midi: 74 }, { midi: 76 }, { midi: 77 }, { midi: 79 }
  ];
  var BLACK = [
    { midi: 61, after: 0 }, { midi: 63, after: 1 }, { midi: 66, after: 3 },
    { midi: 68, after: 4 }, { midi: 70, after: 5 }
  ];
  var HUES = [8, 26, 44, 92, 132, 168, 196, 220, 248, 276, 300, 330];

  var INSTRUMENTS = [
    { id: 'piano', label: 'Piano', timbre: 'piano', bank: 'piano', icon: 'assets/music/btn-piano.png', accent: '#ffd39b' },
    { id: 'guitar', label: 'Guitar', timbre: 'guitar', bank: 'guitar', icon: 'assets/music/btn-guitar.png', accent: '#ffb066' },
    { id: 'harp', label: 'Harp', timbre: 'harp', bank: 'harp', icon: 'assets/music/btn-harp.png', accent: '#8fe3d2' },
    { id: 'flute', label: 'Flute', timbre: 'flute', bank: 'flute', icon: 'assets/music/btn-panflute.png', accent: '#9fd0ff' },
    { id: 'cat', label: 'Cat', timbre: 'animal', bank: 'cat', icon: 'assets/music/btn-cat.png', accent: '#ffa8cf', voice: 'cat' },
    { id: 'drums', label: 'Drums', timbre: 'drum', bank: 'drums', icon: 'assets/music/btn-drums.png', accent: '#ff9a8a' }
  ];

  /* Traditional Norwegian rhymes (public domain). [midi, beats] */
  var SONGS = {
    lam: {
      label: 'Bæ, bæ',
      notes: [
        [60, 1], [60, 1], [67, 1], [67, 1], [69, 1], [69, 1], [67, 2],
        [65, 1], [65, 1], [64, 1], [64, 1], [62, 1], [62, 1], [60, 2]
      ]
    },
    petter: {
      label: 'Petter',
      notes: [
        [60, 0.5], [60, 0.5], [60, 0.5], [62, 0.5], [64, 1],
        [64, 0.5], [64, 0.5], [62, 0.5], [64, 0.5], [65, 0.5], [67, 1],
        [64, 0.5], [64, 0.5], [65, 0.5], [67, 0.5], [67, 0.5], [65, 0.5],
        [64, 0.5], [62, 0.5], [60, 1],
        [60, 0.5], [60, 0.5], [60, 0.5], [62, 0.5], [64, 1],
        [64, 0.5], [64, 0.5], [62, 0.5], [64, 0.5], [65, 0.5], [67, 1],
        [64, 0.5], [64, 0.5], [65, 0.5], [67, 0.5], [67, 0.5], [65, 0.5],
        [64, 0.5], [62, 0.5], [60, 1]
      ]
    },
    bjornen: {
      label: 'Bjørnen',
      notes: [
        [60, 1], [62, 1], [64, 1], [60, 1],
        [60, 1], [62, 1], [64, 1], [60, 1],
        [64, 1], [65, 1], [67, 1],
        [64, 1], [65, 1], [67, 1],
        [67, 0.5], [69, 0.5], [67, 0.5], [65, 0.5], [64, 1], [60, 1],
        [67, 0.5], [69, 0.5], [67, 0.5], [65, 0.5], [64, 1], [60, 1],
        [60, 1], [67, 1], [60, 2],
        [60, 1], [67, 1], [60, 2]
      ]
    },
    bat: {
      label: 'Ro, ro',
      notes: [
        [60, 0.75], [60, 0.75], [60, 0.75], [62, 0.5], [64, 1],
        [64, 0.5], [62, 0.5], [64, 0.5], [65, 0.5], [67, 1.5],
        [72, 0.5], [72, 0.5], [72, 0.5], [67, 0.5], [67, 0.5], [67, 0.5],
        [64, 0.5], [64, 0.5], [64, 0.5], [60, 0.5], [60, 0.5], [60, 0.5],
        [67, 0.5], [65, 0.5], [64, 0.5], [62, 0.5], [60, 2]
      ]
    }
  };
  var BEAT = 0.44;
  var STICKERS = 10;
  var NOTES_PER_STICKER = 10;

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
    this.stickers = [];
    this.stickerGlow = 0;
    this.notesPlayed = 0;
    this.cycle = 0;
    this.boardClearAt = 0;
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
    var railH = Math.min(p.h * 0.16, p.w * 0.17);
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
    var songH = Math.min(p.h * 0.075, p.w * 0.085);
    this.songRailY = songY;
    var ids = Object.keys(SONGS);
    for (i = 0; i < ids.length; i++) {
      this.chips.push({
        type: 'song', id: ids[i], label: SONGS[ids[i]].label,
        x: p.x + p.w * 0.02 + i * p.w * 0.24, y: songY, w: p.w * 0.21, h: songH
      });
    }

    var shelfY = songY + songH + p.h * 0.015;
    var shelfH = Math.min(p.h * 0.055, p.w * 0.06);
    this.shelf = { x: p.x + p.w * 0.03, y: shelfY, w: p.w * 0.94, h: shelfH };

    var keyY = shelfY + shelfH + p.h * 0.012;
    var keyH = Math.max(p.h * 0.26, p.y + p.h - keyY - p.h * 0.01);
    var keyW = p.w / WHITE.length;

    this.keyboard = { x: p.x, y: keyY, w: p.w, h: keyH };
    this.keys = [];
    this.keyGlow = [];

    for (i = 0; i < WHITE.length; i++) {
      this.keys.push({
        index: this.keys.length,
        black: false,
        midi: WHITE[i].midi,
        sprite: 'assets/music/keys/key-' + (i % 8 + 1) + '.png',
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
    this.songStarted = false;
    this.songKey = -1;
    this.songGlow = 0;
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
    for (i = 1; i <= STICKERS; i++) image('assets/music/ficha' + i + '.png');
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

  Piano.prototype.playKey = function (key, soft) {
    if (!key) return;
    var def = this.instrumentDef();
    var pan = U.clamp((key.x + key.w / 2 - this.play.x) / this.play.w * 2 - 1, -1, 1) * 0.45;
    MG.Audio.loadBank(def.bank);
    MG.Audio.note(key.midi, def.timbre, soft ? 0.065 : 0.1, pan, def.voice || 'cat', def.bank);
    this.lastNote = { midi: key.midi, instrument: this.instrument, key: key.index, at: this.t };
    this.keyGlow[key.index] = 1;
    this.songKey = key.index;
    this.songGlow = 1;
    this.notesPlayed += 1;
    if (this.notesPlayed >= NOTES_PER_STICKER) {
      this.notesPlayed = 0;
      this.awardSticker();
    }
    if (!this.calm) {
      FX.sparkle(key.x + key.w / 2, key.y + key.h * 0.42,
        key.black ? 2 : 4, key.hue);
      FX.ring(key.x + key.w / 2, key.y + key.h * 0.42, {
        r0: 3, r1: Math.min(key.w, key.h) * 0.4, hue: key.hue,
        width: 2, dur: 0.45, alpha: 0.35
      });
    }
  };

  Piano.prototype.awardSticker = function () {
    if (this.boardClearAt) return;
    if (this.stickers.length >= STICKERS) return;
    this.stickers.push({ index: (this.stickers.length + this.cycle * 3) % STICKERS, at: this.t });
    this.stickerGlow = 1;
    MG.Audio.play('chime', this.stickers.length);
    if (this.stickers.length >= STICKERS) this.boardClearAt = this.t + 1.4;
  };

  Piano.prototype.selectInstrument = function (id) {
    this.instrument = id;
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
    if (this.stickerGlow > 0) this.stickerGlow = Math.max(0, this.stickerGlow - dt * 1.2);

    /* ten stickers: the shelf glows, then clears for a new one */
    if (this.boardClearAt && this.t >= this.boardClearAt) {
      this.stickers = [];
      this.boardClearAt = 0;
      this.cycle += 1;
    }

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
            this.awardSticker();
          }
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
    this.drawShelf(ctx);

    for (i = 0; i < this.keys.length; i++) {
      if (!this.keys[i].black) this.drawKey(ctx, this.keys[i]);
    }
    for (i = 0; i < this.keys.length; i++) {
      if (this.keys[i].black) this.drawKey(ctx, this.keys[i]);
    }
  };

  /* Scene tint: each instrument lights the stage in its own colour, which is
     the immediate visual answer to picking a chip. */
  Piano.prototype.drawStage = function (ctx) {
    var p = this.inset;
    var def = this.instrumentDef();
    var colour = def.accent || T.C.amber;
    T.glow(ctx, p.x + p.w / 2, this.keyboard.y - p.h * 0.06,
      p.w * 0.62, colour, 0.16 + 0.2 * this.power, 0.6);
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
      var fs = U.clamp(chip.h * 0.42, 9, 15);
      U.text(ctx, chip.label, chip.x + chip.w / 2, chip.y + chip.h / 2,
        fs, selected ? T.C.gold : 'rgba(220,212,230,0.62)', 600, 'center', 'middle');
    }
  };

  /* The sticker shelf: earned stickers accumulate, then clear together. */
  Piano.prototype.drawShelf = function (ctx) {
    var s = this.shelf;
    if (!s) return;
    ctx.fillStyle = 'rgba(12,8,20,0.35)';
    U.rr(ctx, s.x, s.y, s.w, s.h, s.h * 0.45);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,198,128,' + (0.22 + 0.3 * this.stickerGlow).toFixed(3) + ')';
    ctx.lineWidth = 1;
    U.rr(ctx, s.x + 0.5, s.y + 0.5, s.w - 1, s.h - 1, s.h * 0.45);
    ctx.stroke();

    var slot = s.w / STICKERS;
    ctx.strokeStyle = 'rgba(232,198,128,0.28)';
    for (var e = 0; e < STICKERS; e++) {
      var ex = s.x + slot * e + slot / 2;
      ctx.beginPath();
      ctx.arc(ex, s.y + s.h / 2, s.h * 0.28, 0, U.TAU);
      ctx.stroke();
    }
    for (var i = 0; i < this.stickers.length; i++) {
      var st = this.stickers[i];
      var age = Math.min(1, (this.t - st.at) * 3);
      var grow = U.easeOutBack ? U.easeOutBack(age) : age;
      var h = s.h * 0.7 * grow;
      var w = h * 2.27;
      var cx = s.x + slot * i + slot / 2;
      var cy = s.y + s.h / 2;
      drawFit(ctx, image('assets/music/ficha' + (st.index + 1) + '.png'),
        cx - w / 2, cy - h / 2, w, h);
    }
  };

  /* Keys are the app's own rounded, colourful key images. */
  Piano.prototype.drawKey = function (ctx, key) {
    var glow = this.keyGlow[key.index] || 0;
    var power = this.power;
    var r = Math.max(3, Math.min(key.w, key.h) * 0.1);

    if (glow > 0.01) {
      T.glow(ctx, key.x + key.w / 2, key.y + key.h * 0.35,
        Math.max(key.w, key.h) * (0.55 + glow * 0.2), '#ffd39b',
        0.14 + glow * 0.22, 0.35);
    }

    var drawn = false;
    if (ready(image(key.sprite))) {
      ctx.drawImage(image(key.sprite), key.x, key.y, key.w, key.h);
      drawn = true;
    }

    if (!drawn) {
      /* fallback: the old glossy gradient keys */
      var sat = key.black ? 12 : Math.round(18 + 40 * power);
      var lum = key.black ? Math.round(8 + 7 * power) : Math.round(24 + 38 * power);
      var grad = ctx.createLinearGradient(0, key.y, 0, key.y + key.h);
      grad.addColorStop(0, U.hsl(key.hue, sat, lum + 18));
      grad.addColorStop(0.5, U.hsl(key.hue, sat, lum + 8));
      grad.addColorStop(1, U.hsl(key.hue, sat, lum - 7));
      ctx.fillStyle = grad;
      U.rr(ctx, key.x, key.y, key.w, key.h, r);
      ctx.fill();
      ctx.strokeStyle = 'rgba(8,6,14,0.7)';
      ctx.lineWidth = 1;
      U.rr(ctx, key.x + 0.5, key.y + 0.5, key.w - 1, key.h - 1, r);
      ctx.stroke();
    }

    /* held keys glow; dim when the plug is out so the picture reads */
    var shade = key.black
      ? 0.35 + 0.0 * power
      : 0.32 * (1 - power);
    if (shade > 0.01) {
      ctx.fillStyle = 'rgba(6,4,12,' + shade.toFixed(3) + ')';
      U.rr(ctx, key.x, key.y, key.w, key.h, r);
      ctx.fill();
    }
    if (glow > 0.02) {
      ctx.fillStyle = 'rgba(255,240,200,' + (0.22 * glow).toFixed(3) + ')';
      U.rr(ctx, key.x, key.y, key.w, key.h, r);
      ctx.fill();
    }
  };

  MG.Games = MG.Games || {};
  MG.Games.piano = Piano;
})(window.MG);
