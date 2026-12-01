/* Game 4 - Magic Painting.
   A colouring book with supplied line-art templates: hold the lamp with the
   right hand, choose a picture and a colour with the left, then paint. The
   template stays as crisp black line art above the paint. No score or failure;
   a new picture or the clear button starts a fresh page. */
window.MG = window.MG || {};
(function (MG) {
  'use strict';
  var U = MG.U;
  var FX = MG.FX;
  var T = MG.Theme;

  var COLORS = [
    { h: 0, s: 82, l: 53 },
    { h: 28, s: 92, l: 55 },
    { h: 50, s: 95, l: 56 },
    { h: 120, s: 62, l: 44 },
    { h: 172, s: 66, l: 44 },
    { h: 208, s: 78, l: 53 },
    { h: 270, s: 62, l: 56 },
    { h: 330, s: 80, l: 62 },
    { h: 24, s: 48, l: 38 }
  ];
  var PER_PAGE = 6;

  var CAT_LABELS = {
    animales: 'Animals',
    capibaras: 'Capybaras',
    circus: 'Circus',
    dinos: 'Dinosaurs',
    espacio: 'Space',
    food: 'Food',
    halloween: 'Halloween',
    letras: 'Letters',
    musica: 'Music',
    navidad: 'Christmas',
    numbers: 'Numbers',
    princess: 'Princess',
    profesiones: 'Jobs',
    shapes: 'Shapes',
    toys: 'Toys',
    transports: 'Transport',
    unir: 'Puzzles',
    varios: 'Various'
  };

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
  function drawFit(ctx, im, x, y, w, h) {
    if (!ready(im)) return false;
    var r = Math.min(w / im.naturalWidth, h / im.naturalHeight);
    var dw = im.naturalWidth * r;
    var dh = im.naturalHeight * r;
    ctx.drawImage(im, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
    return true;
  }
  function hit(r, x, y) {
    return !!r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
  }

  /* ------------------------------------------------- stay-inside-the-lines

     "Aim assist" for colouring. Each template has a prebuilt line mask
     (js/art-masks/<category>.js, from tools/build-art-masks.mjs; a canvas
     cannot read pixels of an image loaded over file://). The mask is split
     into enclosed areas once per picture. A stroke keeps to the area it
     started in, so a wobble over a line is simply not painted. Background
     around the drawing and the page margin form one "outside" area. Tiny
     areas (hatching, dots) are painted freely, and a finger that stays in
     another area for a moment moves the stroke there, so nothing ever feels
     stuck. Paint goes slightly under the lines so no white seam shows. */

  var OUTSIDE = 1;
  var FREE = -1;
  var MASK_LOADING = {};
  var SWITCH_AFTER = 0.7;

  function loadMasks(cat, done) {
    if (MASK_LOADING[cat] === 'ready') { done(); return; }
    if (MASK_LOADING[cat]) { MASK_LOADING[cat].push(done); return; }
    MASK_LOADING[cat] = [done];
    var sc = document.createElement('script');
    sc.src = 'js/art-masks/' + cat + '.js';
    sc.async = true;
    sc.onload = sc.onerror = function () {
      var q = MASK_LOADING[cat];
      MASK_LOADING[cat] = 'ready';
      for (var i = 0; i < q.length; i++) q[i]();
    };
    document.head.appendChild(sc);
  }

  function decodeMask(m) {
    var n = m.w * m.h;
    var wall = new Uint8Array(n);
    var bin = atob(m.rle);
    var pos = 0;
    var val = 0;
    var cur = 0;
    var shift = 0;
    for (var i = 0; i < bin.length; i++) {
      var b = bin.charCodeAt(i);
      cur |= (b & 127) << shift;
      shift += 7;
      if (b < 128) {
        var end = Math.min(n, pos + cur);
        if (val) wall.fill(1, pos, end);
        pos = end;
        val ^= 1;
        cur = 0;
        shift = 0;
      }
    }
    return wall;
  }

  /* Label 0 = line, 1 = outside (touches the picture edge), 2.. = enclosed. */
  function RegionMap(m) {
    var w = m.w;
    var h = m.h;
    var wall = decodeMask(m);
    var lab = new Int32Array(w * h);
    var stack = new Int32Array(w * h);
    var areas = [0, 0];
    var next = 2;
    var i;
    for (var p = 0; p < w * h; p++) {
      if (wall[p] || lab[p]) continue;
      var id = next++;
      var sp = 0;
      var area = 0;
      var edge = false;
      stack[sp++] = p;
      lab[p] = id;
      while (sp) {
        var q = stack[--sp];
        area++;
        var x = q % w;
        var y = (q - x) / w;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge = true;
        if (x > 0 && !wall[q - 1] && !lab[q - 1]) { lab[q - 1] = id; stack[sp++] = q - 1; }
        if (x < w - 1 && !wall[q + 1] && !lab[q + 1]) { lab[q + 1] = id; stack[sp++] = q + 1; }
        if (y > 0 && !wall[q - w] && !lab[q - w]) { lab[q - w] = id; stack[sp++] = q - w; }
        if (y < h - 1 && !wall[q + w] && !lab[q + w]) { lab[q + w] = id; stack[sp++] = q + w; }
      }
      areas[id] = edge ? -area : area;
    }
    /* fold every edge-touching area into OUTSIDE */
    var remap = new Int32Array(next);
    var count = 2;
    for (i = 2; i < next; i++) {
      if (areas[i] < 0) { remap[i] = OUTSIDE; areas[OUTSIDE] += -areas[i]; }
      else { remap[i] = count; areas[count] = areas[i]; count++; }
    }
    areas.length = count;
    for (i = 0; i < w * h; i++) if (lab[i]) lab[i] = remap[lab[i]];
    this.w = w;
    this.h = h;
    this.lab = lab;
    this.areas = areas;
    this.cut = {};
    this.cutOrder = [];
  }

  RegionMap.prototype.at = function (mx, my) {
    var x = Math.floor(mx);
    var y = Math.floor(my);
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return OUTSIDE;
    return this.lab[y * this.w + x];
  };

  /* Nearest open area to a point that landed on a line. */
  RegionMap.prototype.near = function (mx, my, maxR) {
    var id = this.at(mx, my);
    if (id) return id;
    for (var r = 1; r <= maxR; r++) {
      var steps = Math.max(8, Math.round(r * 6.3));
      for (var k = 0; k < steps; k++) {
        var a = (k / steps) * Math.PI * 2;
        id = this.at(mx + Math.cos(a) * r, my + Math.sin(a) * r);
        if (id) return id;
      }
    }
    return 0;
  };

  /* A canvas that is opaque everywhere paint must NOT go for this area:
     the area itself grows 2px into the surrounding lines. Cached per area. */
  RegionMap.prototype.cutout = function (id) {
    if (this.cut[id]) return this.cut[id];
    var w = this.w;
    var h = this.h;
    var lab = this.lab;
    var keep = new Uint8Array(w * h);
    var i;
    for (i = 0; i < w * h; i++) if (lab[i] === id) keep[i] = 1;
    for (var pass = 0; pass < 2; pass++) {
      var grow = keep.slice();
      for (i = 0; i < w * h; i++) {
        if (keep[i] || lab[i]) continue;
        var x = i % w;
        if ((x > 0 && keep[i - 1]) || (x < w - 1 && keep[i + 1]) ||
            (i >= w && keep[i - w]) || (i < w * (h - 1) && keep[i + w])) grow[i] = 1;
      }
      keep = grow;
    }
    var cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    var cx = cv.getContext('2d');
    var img = cx.createImageData(w, h);
    var d = img.data;
    for (i = 0; i < w * h; i++) if (!keep[i]) d[i * 4 + 3] = 255;
    cx.putImageData(img, 0, 0);
    this.cut[id] = cv;
    this.cutOrder.push(id);
    if (this.cutOrder.length > 16) delete this.cut[this.cutOrder.shift()];
    return cv;
  };

  function Painting(app) {
    this.cv = document.createElement('canvas');
    this.pctx = this.cv.getContext('2d');
    this.hue = COLORS[0].h;
    this.paintIndex = 0;
    this.autoHue = false;
    this.stamps = 0;
    this.W = 1;
    this.H = 1;
    this.categories = (MG.ArtTemplates || []).slice();
    this.catIndex = 0;
    this.pageIndex = 0;
    this.pickerOpen = false;
    this.picker = null;
    this.template = null;
    this.templateImg = null;
    this.templateRect = null;
    this.page = null;
    this.bar = null;
    this.swatches = [];
    this.pictureBtn = null;
    this.clearBtn = null;
    this.regions = null;
    this.tmp = document.createElement('canvas');
    this.tctx = this.tmp.getContext('2d');
    this._pickerSwipe = null;
    MG.BaseGame.call(this, app);
    this.id = 'painting';
    this.title = 'Magic Painting';
  }

  Painting.prototype = Object.create(MG.BaseGame.prototype);
  Painting.prototype.constructor = Painting;

  /* --------------------------------------------------------------- layout */

  Painting.prototype.layout = function () {
    var p = this.inset;
    var barH = U.clamp(p.h * 0.12, 56, 96);

    this.bar = {
      x: p.x + p.w * 0.02,
      y: p.y + p.h - barH - p.h * 0.015,
      w: p.w * 0.96,
      h: barH
    };

    var pageTop = p.y + p.h * 0.02;
    var pageBottom = this.bar.y - p.h * 0.025;
    /* A wooden picture frame sits around the paper; the paper (and every
       paint/hit rect) is the area inside it. */
    this.frame = {
      x: p.x + p.w * 0.02,
      y: pageTop,
      w: p.w * 0.96,
      h: Math.max(90, pageBottom - pageTop)
    };
    var ft = U.clamp(Math.min(this.frame.w, this.frame.h) * 0.045, 7, 22);
    this.frameT = ft;
    this.page = {
      x: this.frame.x + ft,
      y: this.frame.y + ft,
      w: this.frame.w - ft * 2,
      h: Math.max(60, this.frame.h - ft * 2)
    };

    this.brush = Math.max(12, Math.min(p.w, p.h) * 0.048 * (0.85 + 0.15 * this.sizeFactor));
    this.layoutControls();
    this.layoutTemplate();
    if (this.pickerOpen) this.buildPicker();
  };

  Painting.prototype.layoutControls = function () {
    var b = this.bar;
    var pad = b.h * 0.12;
    var btn = b.h * 0.72;

    this.pictureBtn = { x: b.x + pad, y: b.y + (b.h - btn) / 2, w: btn, h: btn };
    this.clearBtn = { x: b.x + b.w - pad - btn, y: b.y + (b.h - btn) / 2, w: btn, h: btn };

    var n = COLORS.length + 1;
    var areaX = this.pictureBtn.x + btn + pad * 1.4;
    var areaW = this.clearBtn.x - pad * 1.4 - areaX;
    var step = Math.max(1, areaW / n);
    this.swatches = [];
    for (var i = 0; i < n; i++) {
      var cx = areaX + step * (i + 0.5);
      var cy = b.y + b.h * 0.5;
      var r = Math.min(b.h * 0.3, step * 0.37, 30);
      r = Math.max(12, r);
      this.swatches.push({
        x: cx - r, y: cy - r, w: r * 2, h: r * 2,
        cx: cx, cy: cy, r: r, index: i, rainbow: i === COLORS.length
      });
    }
  };

  Painting.prototype.layoutTemplate = function () {
    if (!this.template) { this.templateRect = null; return; }
    var im = this.templateImg || image(this.template.src);
    var iw = ready(im) ? im.naturalWidth : 4;
    var ih = ready(im) ? im.naturalHeight : 3;
    var m = this.page.w * 0.015;
    var mv = this.page.h * 0.015;
    var aw = Math.max(1, this.page.w - m * 2);
    var ah = Math.max(1, this.page.h - mv * 2);
    var sc = Math.min(aw / iw, ah / ih);
    var w = iw * sc;
    var h = ih * sc;
    this.templateRect = {
      x: this.page.x + (this.page.w - w) / 2,
      y: this.page.y + (this.page.h - h) / 2,
      w: w,
      h: h
    };
  };

  Painting.prototype.onResize = function (W, H, dpr) {
    this.W = W;
    this.H = H;
    this.dpr = dpr || 1;
    var cw = Math.max(1, Math.round(W * this.dpr));
    var ch = Math.max(1, Math.round(H * this.dpr));
    if (this.cv.width !== cw || this.cv.height !== ch) {
      this.cv.width = cw;
      this.cv.height = ch;
      this.pctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.pctx.clearRect(0, 0, W, H);
    }
  };

  Painting.prototype.enter = function () {
    this.pickerOpen = false;
    this.picker = null;
    this.clear();
    this.stamps = 0;
    if (!this.template && this.categories.length) {
      var cat = this.categories[this.catIndex] || this.categories[0];
      if (cat && cat.files.length) this.selectTemplate(cat.id, cat.files[0], true);
    } else if (this.template) {
      this.layoutTemplate();
    }
  };

  Painting.prototype.clear = function () {
    if (!this.pctx) return;
    this.pctx.save();
    this.pctx.setTransform(1, 0, 0, 1, 0, 0);
    this.pctx.clearRect(0, 0, this.cv.width, this.cv.height);
    this.pctx.restore();
    this.stamps = 0;
  };

  /* ------------------------------------------------------------ templates */

  Painting.prototype.findCategory = function (id) {
    for (var i = 0; i < this.categories.length; i++) {
      if (this.categories[i].id === id) return this.categories[i];
    }
    return null;
  };

  Painting.prototype.selectTemplate = function (catId, file, silent) {
    if (!catId) {
      this.template = null;
      this.regions = null;
      this.templateImg = null;
      this.templateRect = null;
      this.pickerOpen = false;
      this.picker = null;
      this._pickerSwipe = null;
      this.clear();
      if (!silent) MG.Audio.play('tap');
      return;
    }
    var cat = this.findCategory(catId);
    if (!cat) return;
    var idx = cat.files.indexOf(file);
    if (idx < 0) return;
    var key = cat.id + '/' + file;
    this.template = { cat: cat.id, file: file, key: key, src: 'assets/art/' + cat.id + '/' + file };
    this.templateImg = image(this.template.src);
    this.regions = null;
    var me = this;
    loadMasks(cat.id, function () {
      var m = MG.ArtMasks && MG.ArtMasks[key];
      if (!m || !me.template || me.template.key !== key) return;
      try { me.regions = new RegionMap(m); } catch (e) { me.regions = null; }
    });
    this.catIndex = this.categories.indexOf(cat);
    this.pageIndex = Math.floor(idx / PER_PAGE);
    this._pickerSwipe = null;
    var self = this;
    this.templateImg.onload = function () { self.layoutTemplate(); };
    this.clear();
    this.pickerOpen = false;
    this.picker = null;
    this.layoutTemplate();
    if (!silent) MG.Audio.play('chime', 3);
  };

  Painting.prototype.openPicker = function () {
    this.pickerOpen = true;
    this._pickerSwipe = null;
    if (this.template) {
      var cat = this.findCategory(this.template.cat);
      if (cat) {
        this.catIndex = this.categories.indexOf(cat);
        var idx = cat.files.indexOf(this.template.file);
        if (idx >= 0) this.pageIndex = Math.floor(idx / PER_PAGE);
      }
    }
    this.buildPicker();
    MG.Audio.play('tap');
  };

  Painting.prototype.buildPicker = function () {
    var page = this.page;
    var panel = {
      x: page.x + page.w * 0.03,
      y: page.y + page.h * 0.03,
      w: page.w * 0.94,
      h: page.h * 0.94
    };
    var gap = panel.h * 0.012;
    var headH = panel.h * 0.11;
    var cols = 6;
    var rows = 3;
    var tabH = panel.h * 0.07;
    var tabW = (panel.w - gap * (cols + 1)) / cols;
    var tabs = [];
    for (var i = 0; i < this.categories.length && i < cols * rows; i++) {
      var row = Math.floor(i / cols);
      var col = i % cols;
      tabs.push({
        x: panel.x + gap + col * (tabW + gap),
        y: panel.y + headH + gap + row * (tabH + gap),
        w: tabW,
        h: tabH,
        index: i,
        id: this.categories[i].id
      });
    }

    var gridTop = panel.y + headH + gap + rows * (tabH + gap) + gap;
    var footH = panel.h * 0.09;
    var gridH = panel.y + panel.h - footH - gridTop - gap;
    var gc = 3;
    var gr = 2;
    var tileW = (panel.w - gap * (gc + 1)) / gc;
    var tileH = (gridH - gap * (gr - 1)) / gr;
    var cat = this.categories[this.catIndex];
    var files = cat ? cat.files : [];
    var pageCount = Math.max(1, Math.ceil(files.length / PER_PAGE));
    this.pageIndex = U.clamp(this.pageIndex, 0, pageCount - 1);

    var tiles = [];
    for (var k = 0; k < PER_PAGE; k++) {
      var idx = this.pageIndex * PER_PAGE + k;
      if (idx >= files.length) break;
      var c = k % gc;
      var r = Math.floor(k / gc);
      tiles.push({
        x: panel.x + gap + c * (tileW + gap),
        y: gridTop + r * (tileH + gap),
        w: tileW,
        h: tileH,
        cat: cat.id,
        file: files[idx]
      });
    }

    var footY = panel.y + panel.h - footH;
    this.picker = {
      panel: panel,
      gap: gap,
      headH: headH,
      grid: { x: panel.x + gap, y: gridTop, w: panel.w - gap * 2, h: gridH },
      tabs: tabs,
      tiles: tiles,
      pageCount: pageCount,
      prev: { x: panel.x + panel.w * 0.32, y: footY + footH * 0.22, w: panel.h * 0.09, h: footH * 0.56 },
      next: { x: panel.x + panel.w * 0.62, y: footY + footH * 0.22, w: panel.h * 0.09, h: footH * 0.56 },
      close: {
        x: panel.x + panel.w - headH * 0.8,
        y: panel.y + headH * 0.15,
        w: headH * 0.7,
        h: headH * 0.7
      },
      free: {
        x: panel.x + panel.w * 0.5,
        y: panel.y + headH * 0.22,
        w: panel.w * 0.22,
        h: headH * 0.56
      }
    };
  };

  Painting.prototype.pickerTileAt = function (x, y) {
    var pk = this.picker;
    if (!pk) return null;
    for (var i = 0; i < pk.tiles.length; i++) {
      if (hit(pk.tiles[i], x, y)) return pk.tiles[i];
    }
    return null;
  };

  /* Swipe horizontally on the picture grid to turn the page; a short tap on
     a thumbnail still selects it (on release, so a swipe cannot select). */
  Painting.prototype.updatePickerSwipe = function () {
    var sw = this._pickerSwipe;
    if (!sw) return;
    var list = this.app.playPointers();
    var cur = null;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === sw.id) { cur = list[i]; break; }
    }
    if (cur) {
      sw.x = cur.x;
      sw.y = cur.y;
      var dx = cur.x - sw.x0;
      var dy = cur.y - sw.y0;
      if (!sw.consumed && Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.2) {
        var pk = this.picker;
        if (!pk) { this._pickerSwipe = null; return; }
        var next = U.clamp(this.pageIndex + (dx < 0 ? 1 : -1), 0, pk.pageCount - 1);
        if (next !== this.pageIndex) {
          this.pageIndex = next;
          this.buildPicker();
          MG.Audio.play('tap');
        }
        sw.consumed = true;
      }
    } else {
      if (!sw.consumed && sw.tile) {
        this.selectTemplate(sw.tile.cat, sw.tile.file);
      }
      this._pickerSwipe = null;
    }
  };

  Painting.prototype.pickerTap = function (x, y) {
    var pk = this.picker;
    if (!pk) return true;
    if (hit(pk.close, x, y)) {
      this.pickerOpen = false;
      this._pickerSwipe = null;
      MG.Audio.play('tap');
      return true;
    }
    if (hit(pk.free, x, y)) { this.selectTemplate(null); return true; }
    for (var i = 0; i < pk.tabs.length; i++) {
      if (hit(pk.tabs[i], x, y)) {
        if (this.catIndex !== pk.tabs[i].index) {
          this.catIndex = pk.tabs[i].index;
          this.pageIndex = 0;
          this.buildPicker();
          MG.Audio.play('tap');
        }
        return true;
      }
    }
    for (var t = 0; t < pk.tiles.length; t++) {
      if (hit(pk.tiles[t], x, y)) {
        this.selectTemplate(pk.tiles[t].cat, pk.tiles[t].file);
        return true;
      }
    }
    if (hit(pk.prev, x, y)) {
      this.pageIndex = Math.max(0, this.pageIndex - 1);
      this.buildPicker();
      MG.Audio.play('tap');
      return true;
    }
    if (hit(pk.next, x, y)) {
      this.pageIndex = Math.min(pk.pageCount - 1, this.pageIndex + 1);
      this.buildPicker();
      MG.Audio.play('tap');
      return true;
    }
    return true;
  };

  /* ----------------------------------------------------------------- paint */

  Painting.prototype.currentColor = function () {
    return COLORS[U.clamp(this.paintIndex, 0, COLORS.length - 1)] || COLORS[0];
  };

  Painting.prototype.nextHue = function () {
    this.hue = (this.hue + U.rand(18, 52)) % 360;
    return this.hue;
  };

  Painting.prototype.selectColor = function (index) {
    if (index >= COLORS.length) {
      this.autoHue = true;
      this.hue = U.rand(0, 360);
    } else {
      this.autoHue = false;
      this.paintIndex = U.clamp(index, 0, COLORS.length - 1);
      this.hue = this.currentColor().h;
    }
    MG.Audio.play('tap');
  };

  /* Where a stroke at (x, y) may paint: FREE (anywhere), OUTSIDE, an
     enclosed area id, or 0 (on a line; only when snap is false). */
  Painting.prototype.regionAt = function (x, y, snap) {
    var R = this.regions;
    var r = this.templateRect;
    if (!R || !r) return FREE;
    if (!hit(r, x, y)) return OUTSIDE;
    var k = R.w / r.w;
    var id = snap
      ? R.near((x - r.x) * k, (y - r.y) * k, Math.max(3, this.brush * 0.5 * k))
      : R.at((x - r.x) * k, (y - r.y) * k);
    if (!id) return snap ? FREE : 0;
    var small = this.brush * 0.3 * k;
    if (id !== OUTSIDE && R.areas[id] < small * small * 3) return FREE;
    return id;
  };

  /* Run a paint function on the paint layer, kept inside one area. The
     stroke is drawn on a small scratch canvas covering its bounding box, the
     rest of the picture is cut away with the area's cut-out, and the result
     is copied onto the paint layer. */
  Painting.prototype.paintIn = function (region, x0, y0, x1, y1, fn) {
    var pc = this.pctx;
    var R = this.regions;
    var r = this.templateRect;
    if (!pc) return;
    if (!R || !r || region === FREE || !region) { fn.call(this, pc); return; }
    var dpr = this.dpr || 1;
    var bx = Math.floor(Math.max(this.page.x, x0));
    var by = Math.floor(Math.max(this.page.y, y0));
    var bw = Math.ceil(Math.min(this.page.x + this.page.w, x1)) - bx;
    var bh = Math.ceil(Math.min(this.page.y + this.page.h, y1)) - by;
    if (bw <= 0 || bh <= 0) return;
    var pw = Math.ceil(bw * dpr);
    var ph = Math.ceil(bh * dpr);
    var t = this.tmp;
    var tc = this.tctx;
    if (t.width < pw || t.height < ph) {
      t.width = Math.max(t.width, pw);
      t.height = Math.max(t.height, ph);
    }
    tc.setTransform(1, 0, 0, 1, 0, 0);
    tc.globalCompositeOperation = 'source-over';
    tc.globalAlpha = 1;
    tc.clearRect(0, 0, pw, ph);
    tc.setTransform(dpr, 0, 0, dpr, -bx * dpr, -by * dpr);
    tc.save();
    if (region !== OUTSIDE) {
      tc.beginPath();
      tc.rect(r.x, r.y, r.w, r.h);
      tc.clip();
    }
    fn.call(this, tc);
    tc.restore();

    var k = R.w / r.w;
    var sx0 = Math.max(0, (bx - r.x) * k);
    var sy0 = Math.max(0, (by - r.y) * k);
    var sx1 = Math.min(R.w, (bx + bw - r.x) * k);
    var sy1 = Math.min(R.h, (by + bh - r.y) * k);
    if (sx1 > sx0 && sy1 > sy0) {
      tc.globalCompositeOperation = 'destination-out';
      tc.imageSmoothingEnabled = true;
      tc.drawImage(R.cutout(region), sx0, sy0, sx1 - sx0, sy1 - sy0,
        r.x + sx0 / k, r.y + sy0 / k, (sx1 - sx0) / k, (sy1 - sy0) / k);
      tc.globalCompositeOperation = 'source-over';
    }

    pc.save();
    pc.setTransform(1, 0, 0, 1, 0, 0);
    pc.drawImage(t, 0, 0, pw, ph, bx * dpr, by * dpr, pw, ph);
    pc.restore();
  };

  Painting.prototype.splash = function (x, y, power, region) {
    if (!this.pctx) return;
    power = power || 1;
    var R = this.brush * power;
    var pad = R + 6;
    if (region === undefined) region = this.regionAt(x, y, true);
    this.paintIn(region, x - pad, y - pad, x + pad, y + pad, function (pc) {
      this.splashOn(pc, x, y, R);
    });
  };

  Painting.prototype.splashOn = function (pc, x, y, R) {
    var c = this.currentColor();
    var hue = this.autoHue ? this.nextHue() : c.h;
    var sat = this.autoHue ? 88 : c.s;
    var lum = this.autoHue ? 58 : c.l;

    pc.save();
    pc.globalCompositeOperation = 'source-over';

    for (var i = 0; i < 8; i++) {
      var a = U.rand(0, U.TAU);
      var d = U.rand(0, R * 0.42);
      var rr = R * U.rand(0.26, 0.5);
      pc.fillStyle = U.hsl(hue + U.rand(-20, 20), sat, U.clamp(lum + U.rand(-8, 10), 30, 78), 0.2);
      pc.beginPath();
      pc.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, U.TAU);
      pc.fill();
    }

    pc.fillStyle = U.hsl(hue, sat, lum, 0.5);
    pc.beginPath();
    pc.arc(x, y, R * 0.34, 0, U.TAU);
    pc.fill();

    for (var s = 0; s < (this.calm ? 3 : 6); s++) {
      pc.fillStyle = 'rgba(255,250,235,0.34)';
      pc.beginPath();
      pc.arc(x + U.rand(-R * 0.55, R * 0.55), y + U.rand(-R * 0.55, R * 0.55), U.rand(1.5, 3.6), 0, U.TAU);
      pc.fill();
    }

    pc.restore();
    this.stamps += 1;
    if (this.stamps % 6 === 0) FX.sparkle(x, y, this.calm ? 3 : 6, hue);
  };

  Painting.prototype.trail = function (x1, y1, x2, y2, region) {
    if (!this.pctx) return;
    var d = U.dist(x1, y1, x2, y2);
    if (d < 0.6) return;
    var pad = this.brush * 0.3 + 14;
    if (region === undefined) region = FREE;
    this.paintIn(region, Math.min(x1, x2) - pad, Math.min(y1, y2) - pad,
      Math.max(x1, x2) + pad, Math.max(y1, y2) + pad, function (pc) {
        this.trailOn(pc, x1, y1, x2, y2, d);
      });
  };

  Painting.prototype.trailOn = function (pc, x1, y1, x2, y2, d) {
    var c = this.currentColor();
    var hue = this.autoHue ? this.nextHue() : c.h;
    var sat = this.autoHue ? 88 : c.s;
    var lum = this.autoHue ? 58 : c.l;

    pc.save();
    pc.globalCompositeOperation = 'source-over';
    pc.lineCap = 'round';
    pc.lineJoin = 'round';

    pc.strokeStyle = U.hsl(hue, sat, lum, 0.55);
    pc.lineWidth = this.brush * 0.5;
    pc.beginPath();
    pc.moveTo(x1, y1);
    pc.lineTo(x2, y2);
    pc.stroke();

    pc.strokeStyle = U.hsl(hue, sat, Math.min(88, lum + 18), 0.3);
    pc.lineWidth = this.brush * 0.22;
    pc.beginPath();
    pc.moveTo(x1, y1);
    pc.lineTo(x2, y2);
    pc.stroke();
    pc.restore();

    this.stamps += 0.12;
    if (d > 8 && U.chance(0.12)) {
      pc.save();
      pc.fillStyle = 'rgba(255,250,235,0.3)';
      pc.beginPath();
      pc.arc(x2 + U.rand(-8, 8), y2 + U.rand(-8, 8), U.rand(1.5, 4), 0, U.TAU);
      pc.fill();
      pc.restore();
    }
  };

  /* ---------------------------------------------------------------- input */

  Painting.prototype.activate = function (x, y, info) {
    var deliberate = !info || info.reason === 'touch' || info.reason === 'dwell';

    if (this.pickerOpen) {
      if (!deliberate) return true;
      var pick = this.pickerTileAt(x, y);
      var inGrid = this.picker.grid && U.inRect(x, y, this.picker.grid);
      if ((pick || inGrid) && info && info.pointer) {
        this._pickerSwipe = {
          id: info.pointer.id,
          x0: x, y0: y, x: x, y: y,
          tile: pick,
          consumed: false
        };
        return true;
      }
      return this.pickerTap(x, y);
    }

    if (hit(this.pictureBtn, x, y)) {
      if (deliberate) this.openPicker();
      return true;
    }

    if (hit(this.clearBtn, x, y)) {
      if (deliberate) {
        this.clear();
        MG.Audio.play('tap');
      }
      return true;
    }

    for (var i = 0; i < this.swatches.length; i++) {
      if (hit(this.swatches[i], x, y)) {
        if (deliberate) this.selectColor(this.swatches[i].index);
        return true;
      }
    }

    if (U.inRect(x, y, this.page)) {
      this.splash(x, y, 1.15);
      MG.Audio.play('bloom', U.randInt(0, 9));
      FX.ring(x, y, { r0: this.brush * 0.4, r1: this.brush * 3.2, hue: this.hue, width: this.brush * 0.22, dur: 0.6, alpha: 0.5 });
      return true;
    }
    return false;
  };

  /* A stroke keeps to its area. Brief wobbles over a line are clipped; a
     finger that stays in another (big enough) area for SWITCH_AFTER seconds
     carries the stroke there. A stroke that started in a tiny area or before
     the masks loaded locks on to the first big area it reaches. */
  Painting.prototype.followRegion = function (st, rec, dt) {
    if (!this.regions) return;
    var here = this.regionAt(rec.x, rec.y, false);
    if (!here || here === FREE || here === st.region) {
      if (here === st.region) { st.cand = 0; st.away = 0; }
      return;
    }
    if (st.region === FREE) {
      st.region = here;
      st.x = rec.x;
      st.y = rec.y;
      return;
    }
    if (here === st.cand) st.away += dt;
    else { st.cand = here; st.away = dt; }
    if (st.away >= SWITCH_AFTER) {
      st.region = here;
      st.cand = 0;
      st.away = 0;
      st.x = rec.x;
      st.y = rec.y;
    }
  };

  Painting.prototype.update = function (dt) {
    MG.BaseGame.prototype.update.call(this, dt);
    var app = this.app;
    var pc = this.pctx;
    if (!pc) return;

    if (this.pickerOpen) {
      this.updatePickerSwipe();
      var pl = app.playPointers();
      for (var q = 0; q < pl.length; q++) pl[q]._paint = null;
      return;
    }

    if (app.mode !== 'playing') {
      var rp = app.playPointers();
      for (var r = 0; r < rp.length; r++) rp[r]._paint = null;
      return;
    }

    var lit = !app.holdRequiredNow() || app.light > 0.25;
    var list = app.playPointers();
    for (var i = 0; i < list.length; i++) {
      var rec = list[i];
      if (rec.role !== 'play' || !lit) { rec._paint = null; continue; }
      if (!U.inRect(rec.x, rec.y, this.page)) { rec._paint = null; continue; }

      if (!rec._paint) {
        var reg = this.regionAt(rec.x, rec.y, true);
        rec._paint = { x: rec.x, y: rec.y, region: reg, cand: 0, away: 0 };
        this.splash(rec.x, rec.y, 1, reg);
        MG.Audio.play('paint');
      } else {
        var st = rec._paint;
        this.followRegion(st, rec, dt);
        if (U.dist(st.x, st.y, rec.x, rec.y) > 1.2) {
          this.trail(st.x, st.y, rec.x, rec.y, st.region);
          st.x = rec.x;
          st.y = rec.y;
          MG.Audio.play('paint');
        } else {
          rec.stampT = (rec.stampT || 0) + dt;
          if (rec.stampT > 0.5) {
            rec.stampT = 0;
            this.splash(rec.x, rec.y, 0.55, st.region);
            if (U.chance(0.3)) MG.Audio.play('chime', U.randInt(0, 8));
          }
        }
      }
    }
  };

  /* ----------------------------------------------------------------- draw */

  Painting.prototype.draw = function (ctx) {
    var p = this.inset;
    var bg = ctx.createLinearGradient(0, p.y, 0, p.y + p.h);
    bg.addColorStop(0, '#0a0c1e');
    bg.addColorStop(0.6, '#111029');
    bg.addColorStop(1, '#1c1330');
    ctx.fillStyle = bg;
    ctx.fillRect(p.x, p.y, p.w, p.h);

    this.drawPage(ctx);
    this.drawControls(ctx);
    if (this.pickerOpen) this.drawPicker(ctx);
  };

  Painting.prototype.drawPage = function (ctx) {
    var page = this.page;
    var i;
    var r = Math.min(page.w, page.h) * 0.018;

    this.drawFrame(ctx);

    /* warm, slightly dimmed paper: easier on the eyes than bright white */
    var paper = ctx.createLinearGradient(0, page.y, 0, page.y + page.h);
    paper.addColorStop(0, '#efe3c9');
    paper.addColorStop(0.55, '#ead9ba');
    paper.addColorStop(1, '#e2cea9');
    ctx.fillStyle = paper;
    U.rr(ctx, page.x, page.y, page.w, page.h, r);
    ctx.fill();

    ctx.fillStyle = 'rgba(150,118,80,0.10)';
    for (i = 0; i < 34; i++) {
      ctx.beginPath();
      ctx.arc(page.x + ((i * 97.3) % page.w), page.y + ((i * 53.7) % page.h), 1, 0, U.TAU);
      ctx.fill();
    }

    /* paint layer under the ink lines */
    if (this.cv && this.W > 1) {
      ctx.save();
      U.rr(ctx, page.x, page.y, page.w, page.h, r);
      ctx.clip();
      ctx.drawImage(this.cv, 0, 0, this.W, this.H);
      ctx.restore();
    }

    /* the line art stays crisp on top */
    if (this.template && this.templateRect && ready(this.templateImg)) {
      ctx.globalAlpha = 0.94;
      ctx.drawImage(this.templateImg, this.templateRect.x, this.templateRect.y,
        this.templateRect.w, this.templateRect.h);
      ctx.globalAlpha = 1;
    }

    /* soft shade where the paper meets the frame */
    this.drawPaperShade(ctx, page, r);

    if (this.settings.animation === 'stationary') {
      var list = this.app.playPointers();
      for (i = 0; i < list.length; i++) {
        var rec = list[i];
        if (rec.role !== 'play' || !U.inRect(rec.x, rec.y, page)) continue;
        this.drawMandala(ctx, rec);
      }
    }
  };

  Painting.prototype.drawFrame = function (ctx) {
    var f = this.frame;
    var t = this.frameT;
    if (!f) return;
    var fr = Math.min(f.w, f.h) * 0.035;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.5)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 7;
    var wood = ctx.createLinearGradient(0, f.y, 0, f.y + f.h);
    wood.addColorStop(0, '#8a5a34');
    wood.addColorStop(0.5, '#6b4226');
    wood.addColorStop(1, '#4e2e19');
    ctx.fillStyle = wood;
    U.rr(ctx, f.x, f.y, f.w, f.h, fr);
    ctx.fill();
    ctx.restore();

    /* gentle grain along the moulding */
    ctx.save();
    U.rr(ctx, f.x, f.y, f.w, f.h, fr);
    ctx.clip();
    ctx.lineWidth = 1;
    for (var i = 0; i < 9; i++) {
      var k = (i + 0.5) / 9;
      ctx.strokeStyle = i % 2 ? 'rgba(40,20,8,0.16)' : 'rgba(255,214,160,0.07)';
      ctx.beginPath();
      ctx.moveTo(f.x, f.y + t * k);
      ctx.lineTo(f.x + f.w, f.y + t * k + 0.5);
      ctx.moveTo(f.x, f.y + f.h - t * k);
      ctx.lineTo(f.x + f.w, f.y + f.h - t * k - 0.5);
      ctx.moveTo(f.x + t * k, f.y);
      ctx.lineTo(f.x + t * k + 0.5, f.y + f.h);
      ctx.moveTo(f.x + f.w - t * k, f.y);
      ctx.lineTo(f.x + f.w - t * k - 0.5, f.y + f.h);
      ctx.stroke();
    }
    ctx.restore();

    /* bevel: light on the top/left outer edge, dark lip inside */
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(255,220,170,0.32)';
    U.rr(ctx, f.x + 0.75, f.y + 0.75, f.w - 1.5, f.h - 1.5, fr);
    ctx.stroke();

    /* thin brass inlay between the moulding and the paper */
    var inl = Math.max(2, t * 0.2);
    ctx.lineWidth = inl;
    ctx.strokeStyle = 'rgba(226,180,120,0.75)';
    var pr = Math.min(this.page.w, this.page.h) * 0.018;
    U.rr(ctx, this.page.x - inl * 0.5, this.page.y - inl * 0.5,
      this.page.w + inl, this.page.h + inl, pr + inl * 0.5);
    ctx.stroke();
  };

  Painting.prototype.drawPaperShade = function (ctx, page, r) {
    var e = Math.min(page.w, page.h) * 0.06;
    ctx.save();
    U.rr(ctx, page.x, page.y, page.w, page.h, r);
    ctx.clip();
    var g = ctx.createLinearGradient(0, page.y, 0, page.y + e);
    g.addColorStop(0, 'rgba(60,36,16,0.22)');
    g.addColorStop(1, 'rgba(60,36,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(page.x, page.y, page.w, e);
    g = ctx.createLinearGradient(0, page.y + page.h - e, 0, page.y + page.h);
    g.addColorStop(0, 'rgba(60,36,16,0)');
    g.addColorStop(1, 'rgba(60,36,16,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(page.x, page.y + page.h - e, page.w, e);
    g = ctx.createLinearGradient(page.x, 0, page.x + e, 0);
    g.addColorStop(0, 'rgba(60,36,16,0.16)');
    g.addColorStop(1, 'rgba(60,36,16,0)');
    ctx.fillStyle = g;
    ctx.fillRect(page.x, page.y, e, page.h);
    g = ctx.createLinearGradient(page.x + page.w - e, 0, page.x + page.w, 0);
    g.addColorStop(0, 'rgba(60,36,16,0)');
    g.addColorStop(1, 'rgba(60,36,16,0.16)');
    ctx.fillStyle = g;
    ctx.fillRect(page.x + page.w - e, page.y, e, page.h);
    ctx.restore();
  };

  Painting.prototype.drawControls = function (ctx) {
    var b = this.bar;
    var r = Math.min(b.w, b.h) * 0.16;

    T.panel(ctx, b.x, b.y, b.w, b.h, r, { warm: true, shadow: false });

    /* current picture */
    var pb = this.pictureBtn;
    ctx.fillStyle = 'rgba(255,248,232,0.92)';
    U.rr(ctx, pb.x, pb.y, pb.w, pb.h, pb.w * 0.2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,198,128,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    var drawn = false;
    if (this.template && this.templateImg) {
      drawn = drawFit(ctx, this.templateImg, pb.x + pb.w * 0.08, pb.y + pb.h * 0.08,
        pb.w * 0.84, pb.h * 0.84);
    }
    if (!drawn) this.drawPictureIcon(ctx, pb.x + pb.w / 2, pb.y + pb.h / 2, pb.w * 0.36);

    /* fresh page: same cream tile as the picture button */
    var cb = this.clearBtn;
    ctx.fillStyle = 'rgba(255,248,232,0.92)';
    U.rr(ctx, cb.x, cb.y, cb.w, cb.h, cb.w * 0.2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(232,198,128,0.5)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    this.drawClearIcon(ctx, cb.x + cb.w / 2, cb.y + cb.h / 2, cb.w * 0.3);

    /* colours */
    for (var i = 0; i < this.swatches.length; i++) {
      var sw = this.swatches[i];
      var selected = sw.rainbow
        ? this.autoHue
        : (!this.autoHue && this.paintIndex === sw.index);

      if (selected) {
        T.glow(ctx, sw.cx, sw.cy, sw.r * 2.4, T.C.gold, 0.35, 0.35);
      }

      ctx.beginPath();
      ctx.arc(sw.cx, sw.cy, sw.r, 0, U.TAU);
      if (sw.rainbow) {
        this.drawRainbow(ctx, sw.cx, sw.cy, sw.r);
      } else {
        var c = COLORS[sw.index];
        ctx.fillStyle = U.hsl(c.h, c.s, c.l);
        ctx.fill();
      }

      ctx.strokeStyle = selected ? 'rgba(255,238,190,0.95)' : 'rgba(20,14,26,0.55)';
      ctx.lineWidth = selected ? Math.max(2.5, sw.r * 0.16) : Math.max(1.2, sw.r * 0.08);
      ctx.beginPath();
      ctx.arc(sw.cx, sw.cy, sw.r * 0.9, 0, U.TAU);
      ctx.stroke();
    }
  };

  Painting.prototype.drawRainbow = function (ctx, cx, cy, r) {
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

  Painting.prototype.drawPictureIcon = function (ctx, cx, cy, r) {
    ctx.strokeStyle = 'rgba(90,66,40,0.7)';
    ctx.lineWidth = Math.max(1.5, r * 0.12);
    ctx.lineJoin = 'round';
    U.rr(ctx, cx - r, cy - r * 0.75, r * 2, r * 1.5, r * 0.2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,206,110,0.9)';
    ctx.beginPath();
    ctx.arc(cx - r * 0.4, cy - r * 0.3, r * 0.18, 0, U.TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(90,66,40,0.65)';
    ctx.beginPath();
    ctx.moveTo(cx - r * 0.75, cy + r * 0.55);
    ctx.lineTo(cx - r * 0.1, cy - r * 0.1);
    ctx.lineTo(cx + r * 0.35, cy + r * 0.35);
    ctx.lineTo(cx + r * 0.65, cy + r * 0.05);
    ctx.lineTo(cx + r * 0.8, cy + r * 0.55);
    ctx.stroke();
  };

  /* A blank sheet with a folded corner and a round "start again" arrow:
     the arrow has a proper filled head that follows the curve. */
  Painting.prototype.drawClearIcon = function (ctx, cx, cy, r) {
    var sw = r * 1.25;
    var sh = r * 1.55;
    var sx = cx - sw / 2 - r * 0.18;
    var sy = cy - sh / 2;
    var fold = sw * 0.32;
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = 'rgba(90,66,40,0.7)';
    ctx.lineWidth = Math.max(1.4, r * 0.1);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(sx + sw - fold, sy);
    ctx.lineTo(sx + sw, sy + fold);
    ctx.lineTo(sx + sw, sy + sh);
    ctx.lineTo(sx, sy + sh);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(sx + sw - fold, sy);
    ctx.lineTo(sx + sw - fold, sy + fold);
    ctx.lineTo(sx + sw, sy + fold);
    ctx.stroke();

    /* curved arrow in the lower right */
    var ax = cx + r * 0.42;
    var ay = cy + r * 0.42;
    var ar = r * 0.5;
    ctx.fillStyle = '#e9a03b';
    ctx.beginPath();
    ctx.arc(ax, ay, ar * 1.45, 0, U.TAU);
    ctx.fill();
    var a0 = -Math.PI * 0.15;
    var a1 = a0 + Math.PI * 1.45;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = Math.max(1.8, ar * 0.32);
    ctx.beginPath();
    ctx.arc(ax, ay, ar * 0.78, a0, a1);
    ctx.stroke();
    var px = ax + Math.cos(a1) * ar * 0.78;
    var py = ay + Math.sin(a1) * ar * 0.78;
    var tx = -Math.sin(a1);
    var ty = Math.cos(a1);
    var nx = Math.cos(a1);
    var ny = Math.sin(a1);
    var hl = ar * 0.62;
    var hw = ar * 0.5;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(px + tx * hl, py + ty * hl);
    ctx.lineTo(px + nx * hw, py + ny * hw);
    ctx.lineTo(px - nx * hw, py - ny * hw);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  Painting.prototype.drawPicker = function (ctx) {
    var pk = this.picker;
    if (!pk) return;
    var page = this.page;
    var panel = pk.panel;
    var i;

    ctx.fillStyle = 'rgba(8,6,14,0.72)';
    ctx.fillRect(page.x, page.y, page.w, page.h);

    T.panel(ctx, panel.x, panel.y, panel.w, panel.h, panel.h * 0.04, { warm: true });

    T.text(ctx, 'Choose a picture', panel.x + panel.w * 0.04,
      panel.y + pk.headH * 0.5, U.clamp(pk.headH * 0.42, 14, 26), T.C.ink, 600, true, 'left');

    /* free paint chip */
    var freeSelected = !this.template;
    ctx.fillStyle = freeSelected ? 'rgba(232,198,128,0.24)' : 'rgba(255,255,255,0.07)';
    U.rr(ctx, pk.free.x, pk.free.y, pk.free.w, pk.free.h, pk.free.h * 0.3);
    ctx.fill();
    ctx.strokeStyle = freeSelected ? 'rgba(232,198,128,0.9)' : 'rgba(232,198,128,0.28)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
    U.text(ctx, 'Free paint', pk.free.x + pk.free.w / 2, pk.free.y + pk.free.h / 2,
      U.clamp(pk.free.h * 0.4, 8, 13), freeSelected ? T.C.gold : T.C.inkSoft, 600);

    /* close */
    ctx.strokeStyle = 'rgba(242,200,132,0.85)';
    ctx.lineWidth = Math.max(2, pk.close.w * 0.12);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pk.close.x + pk.close.w * 0.25, pk.close.y + pk.close.h * 0.25);
    ctx.lineTo(pk.close.x + pk.close.w * 0.75, pk.close.y + pk.close.h * 0.75);
    ctx.moveTo(pk.close.x + pk.close.w * 0.75, pk.close.y + pk.close.h * 0.25);
    ctx.lineTo(pk.close.x + pk.close.w * 0.25, pk.close.y + pk.close.h * 0.75);
    ctx.stroke();

    /* category tabs */
    for (i = 0; i < pk.tabs.length; i++) {
      var tab = pk.tabs[i];
      var on = i === this.catIndex;
      ctx.fillStyle = on ? 'rgba(232,198,128,0.28)' : 'rgba(255,255,255,0.06)';
      U.rr(ctx, tab.x, tab.y, tab.w, tab.h, tab.h * 0.3);
      ctx.fill();
      ctx.strokeStyle = on ? 'rgba(232,198,128,0.9)' : 'rgba(232,198,128,0.18)';
      ctx.lineWidth = on ? 1.6 : 1;
      ctx.stroke();
      var label = CAT_LABELS[tab.id] || U.cap(tab.id);
      U.text(ctx, label, tab.x + tab.w / 2, tab.y + tab.h / 2,
        U.clamp(tab.h * 0.42, 8, 12), on ? T.C.gold : 'rgba(225,218,235,0.7)', 600);
    }

    /* thumbnails */
    for (i = 0; i < pk.tiles.length; i++) {
      var tile = pk.tiles[i];
      var chosen = this.template && this.template.cat === tile.cat && this.template.file === tile.file;
      ctx.fillStyle = '#fffaf0';
      U.rr(ctx, tile.x, tile.y, tile.w, tile.h, Math.min(tile.w, tile.h) * 0.12);
      ctx.fill();

      var src = 'assets/art/' + tile.cat + '/' + tile.file;
      var im = image(src);
      if (!ready(im)) {
        U.text(ctx, '…', tile.x + tile.w / 2, tile.y + tile.h / 2,
          Math.min(tile.w, tile.h) * 0.3, 'rgba(120,90,60,0.5)', 600);
      } else {
        ctx.save();
        if ('filter' in ctx) ctx.filter = 'contrast(1.8) brightness(0.9)';
        drawFit(ctx, im, tile.x + tile.w * 0.06, tile.y + tile.h * 0.06,
          tile.w * 0.88, tile.h * 0.88);
        ctx.restore();
      }

      ctx.strokeStyle = chosen ? 'rgba(255,210,120,0.98)' : 'rgba(120,86,48,0.25)';
      ctx.lineWidth = chosen ? 3 : 1;
      U.rr(ctx, tile.x, tile.y, tile.w, tile.h, Math.min(tile.w, tile.h) * 0.12);
      ctx.stroke();
    }

    if (!pk.tiles.length) {
      U.text(ctx, 'No pictures here', panel.x + panel.w / 2,
        panel.y + panel.h * 0.55, U.clamp(panel.h * 0.035, 10, 16), T.C.inkSoft, 500);
    }

    /* paging */
    var arrowY = pk.prev.y + pk.prev.h / 2;
    ctx.strokeStyle = this.pageIndex > 0 ? 'rgba(242,200,132,0.9)' : 'rgba(242,200,132,0.2)';
    ctx.lineWidth = Math.max(2, pk.prev.w * 0.12);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(pk.prev.x + pk.prev.w * 0.65, arrowY - pk.prev.h * 0.25);
    ctx.lineTo(pk.prev.x + pk.prev.w * 0.35, arrowY);
    ctx.lineTo(pk.prev.x + pk.prev.w * 0.65, arrowY + pk.prev.h * 0.25);
    ctx.stroke();
    ctx.strokeStyle = this.pageIndex < pk.pageCount - 1 ? 'rgba(242,200,132,0.9)' : 'rgba(242,200,132,0.2)';
    ctx.beginPath();
    ctx.moveTo(pk.next.x + pk.next.w * 0.35, arrowY - pk.next.h * 0.25);
    ctx.lineTo(pk.next.x + pk.next.w * 0.65, arrowY);
    ctx.lineTo(pk.next.x + pk.next.w * 0.35, arrowY + pk.next.h * 0.25);
    ctx.stroke();

    U.text(ctx, (this.pageIndex + 1) + ' / ' + pk.pageCount,
      panel.x + panel.w / 2, arrowY, U.clamp(panel.h * 0.03, 9, 14), T.C.inkSoft, 500);
  };

  Painting.prototype.drawMandala = function (ctx, rec) {
    var age = (U.now() - rec.downAt) / 1000;
    var hue = (this.hue + age * 22) % 360;
    var base = this.brush * 0.9;
    ctx.save();
    ctx.translate(rec.x, rec.y);
    ctx.rotate(age * 0.5);
    for (var k = 0; k < 3; k++) {
      var t = ((age * 0.32 + k / 3) % 1);
      var r = base * (0.25 + t * 1.9);
      ctx.globalAlpha = (1 - t) * 0.55;
      ctx.strokeStyle = U.hsl(hue + k * 55, 92, 72);
      ctx.lineWidth = Math.max(1.5, this.brush * 0.14 * (1 - t));
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, U.TAU);
      ctx.stroke();
    }
    var petals = 8;
    for (var i = 0; i < petals; i++) {
      var a = (i / petals) * U.TAU;
      var rr = base * (0.5 + 0.35 * Math.sin(age * 1.6 + i));
      ctx.globalAlpha = 0.3;
      ctx.fillStyle = U.hsl(hue + i * 18, 90, 76);
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * rr, Math.sin(a) * rr, base * 0.2, base * 0.34, a, 0, U.TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  };

  MG.Games = MG.Games || {};
  MG.Games.painting = Painting;
})(window.MG);
