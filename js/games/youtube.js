/* Game - YouTube (Magic TV).
   The play side is a picture window that shows a YouTube video chosen by the
   grown-up; the hold side is the normal lamp, and it is what shows the video:
   holding it plays the video and gently raises the sound, letting go fades the
   picture and pauses it. A row of large thumbnails under the window switches
   between the grown-up's videos.

   This is the one scene that uses the network (D44): the player is an
   embedded youtube-nocookie.com iframe and the thumbnails come from
   i.ytimg.com. Nothing is fetched until this scene is opened, and the iframe
   is removed again when another scene is chosen. The iframe ignores pointer
   input (`pointer-events: none`), so the child can never reach YouTube's own
   links, suggestions or ads; every touch goes to the canvas as usual. */
window.MG = window.MG || {};
(function (MG) {
  'use strict';
  var U = MG.U;
  var FX = MG.FX;
  var T = MG.Theme;

  var EMBED = 'https://www.youtube-nocookie.com/embed/';
  var THUMB = 'https://i.ytimg.com/vi/';
  var ID_RE = /^[A-Za-z0-9_-]{11}$/;
  /* How often the wanted play/pause state and volume are re-sent, so a
     command sent while the player was still loading is never lost. */
  var RESEND = 1.2;

  /* Turns a pasted link (YouTube Kids or YouTube: watch, youtu.be, shorts, embed, live) or a bare id
     into an 11-character video id, or null. Shared with the dashboard. */
  function parseVideoId(text) {
    var s = String(text || '').trim();
    if (!s) return null;
    if (ID_RE.test(s)) return s;
    var m = s.match(/(?:v=|\/embed\/|\/shorts\/|\/live\/|youtu\.be\/|\/v\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : null;
  }

  function YouTubeGame(app) {
    this.videos = [];
    this.thumbs = {};
    this.current = 0;
    this.tiles = [];
    this.screen = { x: 0, y: 0, w: 1, h: 1 };
    this.frame = null;
    this.frameId = null;
    this.frameOpacity = 0;
    this.playing = false;
    this.volume = -1;
    this.resendIn = 0;
    this.pulse = 0;
    this.switches = 0;
    this.sent = [];
    this.isFile = location.protocol === 'file:';
    this.level = 0;
    this.hint = null;
    this.hintOpacity = 0;
    /* The hold side is a play button, not a lamp (D46): letting go only
       pauses the video; the scene never dims or rests. */
    this.holdStyle = 'play';
    this.keepLit = true;
    MG.BaseGame.call(this, app);
    this.id = 'youtube';
    this.title = 'Magic TV';
  }

  YouTubeGame.prototype = Object.create(MG.BaseGame.prototype);
  YouTubeGame.prototype.constructor = YouTubeGame;

  YouTubeGame.prototype.readVideos = function () {
    var list = (this.settings.videos || []).filter(function (v) { return ID_RE.test(v); });
    var same = list.length === this.videos.length && list.every(function (v, i) { return v === this.videos[i]; }, this);
    if (same) return false;
    var keep = this.videos[this.current];
    this.videos = list;
    var at = list.indexOf(keep);
    this.current = at >= 0 ? at : 0;
    return true;
  };

  YouTubeGame.prototype.layout = function () {
    this.readVideos();
    var p = this.inset;
    var count = Math.max(1, this.videos.length);
    var rows = count > 5 ? 2 : 1;
    var n = Math.ceil(count / rows);
    var gap = Math.max(8, p.w * 0.014);

    /* Thumbnail strip along the bottom (two rows past five videos); the
       window takes everything above it. */
    var rowH = U.clamp(p.h * (rows > 1 ? 0.15 : 0.2) * this.sizeFactor, 56, p.h * 0.3 / rows);
    var tileW = Math.min(rowH * 16 / 9, (p.w - gap * (n + 1)) / n);
    var tileH = tileW * 9 / 16;
    var stripH = rows * tileH + (rows + 1) * gap;

    var avail = { x: p.x + gap, y: p.y + gap, w: p.w - gap * 2, h: p.h - stripH - gap };
    /* Keep the parent lock in the corner visible when the play side is on the right. */
    var pad = this.app.pad;
    if (pad && pad.x + pad.r > avail.x && pad.x - pad.r < avail.x + avail.w && pad.y - pad.r < avail.y + avail.h) {
      var below = pad.y + pad.r * 1.6;
      if (below > avail.y) { avail.h -= below - avail.y; avail.y = below; }
    }
    var w = avail.w;
    var h = w * 9 / 16;
    if (h > avail.h) { h = avail.h; w = h * 16 / 9; }
    this.screen = { x: avail.x + (avail.w - w) / 2, y: avail.y + (avail.h - h) / 2, w: w, h: h };

    var y0 = p.y + p.h - stripH + gap;
    this.tiles = [];
    for (var i = 0; i < this.videos.length; i++) {
      var row = Math.floor(i / n);
      var inRow = Math.min(n, this.videos.length - row * n);
      var total = inRow * tileW + (inRow - 1) * gap;
      var x0 = p.x + (p.w - total) / 2;
      var col = i - row * n;
      this.tiles.push({ x: x0 + col * (tileW + gap), y: y0 + row * (tileH + gap), w: tileW, h: tileH, i: i });
    }
    this.placeFrame();
  };

  YouTubeGame.prototype.enter = function () {
    this.readVideos();
    this.layout();
    this.loadThumbs();
    this.buildFrame();
  };

  YouTubeGame.prototype.exit = function () {
    this.removeFrame();
    if (this.hint && this.hint.parentNode) this.hint.parentNode.removeChild(this.hint);
    this.hint = null;
  };

  /* ------------------------------------------------------------ player */

  YouTubeGame.prototype.embedUrl = function (id) {
    var q = [
      'enablejsapi=1', 'controls=0', 'disablekb=1', 'fs=0', 'rel=0',
      'iv_load_policy=3', 'playsinline=1', 'modestbranding=1', 'cc_load_policy=0',
      /* loop through a one-item playlist so the end screen of suggestions never shows */
      'loop=1', 'playlist=' + id
    ];
    if (!this.isFile && location.origin && location.origin !== 'null') {
      q.push('origin=' + encodeURIComponent(location.origin));
    }
    return EMBED + id + '?' + q.join('&');
  };

  YouTubeGame.prototype.buildFrame = function () {
    var id = this.videos[this.current];
    /* From file:// YouTube only shows error 153, so the note is drawn instead. */
    if (!id || this.isFile) { this.removeFrame(); return; }
    if (this.frame && this.frameId === id) return;
    this.removeFrame();
    var host = document.getElementById('stage') || document.body;
    var f = document.createElement('iframe');
    f.className = 'yt-frame';
    f.title = 'Video';
    f.setAttribute('allow', 'autoplay; encrypted-media');
    f.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    f.setAttribute('tabindex', '-1');
    f.setAttribute('aria-hidden', 'true');
    f.style.opacity = '0';
    f.src = this.embedUrl(id);
    host.appendChild(f);
    if (!this.hint) {
      /* "Hold the play button" cue over the paused picture. A soft pulse, not
         a dimmer: the paused frame stays fully visible underneath. */
      var h = document.createElement('div');
      h.className = 'yt-hint';
      h.setAttribute('aria-hidden', 'true');
      h.innerHTML = '<span class="yt-hint-ring"></span>' +
        '<svg viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z" fill="rgba(255,248,236,0.95)"/></svg>';
      host.appendChild(h);
      this.hint = h;
    }
    this.frame = f;
    this.frameId = id;
    this.frameOpacity = 0;
    this.playing = false;
    this.volume = -1;
    this.resendIn = 0.6;
    this.placeFrame();
  };

  YouTubeGame.prototype.removeFrame = function () {
    if (this.hint) this.hint.style.opacity = '0';
    if (this.frame && this.frame.parentNode) this.frame.parentNode.removeChild(this.frame);
    this.frame = null;
    this.frameId = null;
    this.playing = false;
  };

  YouTubeGame.prototype.placeFrame = function () {
    var f = this.frame;
    if (!f) return;
    var s = this.screen;
    var r = Math.max(6, Math.min(s.w, s.h) * 0.03);
    f.style.left = Math.round(s.x) + 'px';
    f.style.top = Math.round(s.y) + 'px';
    f.style.width = Math.round(s.w) + 'px';
    f.style.height = Math.round(s.h) + 'px';
    f.style.borderRadius = r + 'px';
    if (this.hint) {
      var d = Math.round(Math.min(s.w, s.h) * 0.34);
      this.hint.style.width = d + 'px';
      this.hint.style.height = d + 'px';
      this.hint.style.left = Math.round(s.x + (s.w - d) / 2) + 'px';
      this.hint.style.top = Math.round(s.y + (s.h - d) / 2) + 'px';
    }
  };

  /* The embed's JS API accepts commands by postMessage; no API script needed. */
  YouTubeGame.prototype.command = function (func, args) {
    this.sent.push(func);
    if (this.sent.length > 40) this.sent.shift();
    if (!this.frame || !this.frame.contentWindow) return;
    try {
      this.frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), '*');
    } catch (e) { /* the player is not ready yet; the next resend covers it */ }
  };

  YouTubeGame.prototype.maxVolume = function () {
    var s = this.settings.sound;
    return s === 'off' ? 0 : (s === 'quiet' ? 45 : 85);
  };

  YouTubeGame.prototype.select = function (i) {
    if (i === this.current || !this.videos[i]) return false;
    this.current = i;
    this.switches++;
    this.buildFrame();
    return true;
  };

  /* ------------------------------------------------------------ thumbs */

  YouTubeGame.prototype.loadThumbs = function () {
    var self = this;
    this.videos.forEach(function (id) {
      if (self.thumbs[id]) return;
      var img = new Image();
      img.decoding = 'async';
      img.referrerPolicy = 'no-referrer';
      img.src = THUMB + id + '/mqdefault.jpg';
      self.thumbs[id] = img;
    });
  };

  /* ------------------------------------------------------------ frame loop */

  YouTubeGame.prototype.update = function (dt) {
    MG.BaseGame.prototype.update.call(this, dt);
    var app = this.app;

    /* Settings can change while the scene is open (dashboard edits). */
    if (this.readVideos()) {
      this.layout();
      this.loadThumbs();
      this.buildFrame();
    }

    if (this.pulse > 0) this.pulse = Math.max(0, this.pulse - dt * 1.6);
  };

  /* Runs from draw(), which the app calls every frame in every mode (update()
     is skipped while the grown-up menu is open and slowed while resting), so
     the player always follows the real lamp and real time. */
  YouTubeGame.prototype.syncPlayer = function () {
    var app = this.app;
    var now = app.clock || 0;
    var dt = this._clock === undefined ? 0 : U.clamp(now - this._clock, 0, 0.1);
    this._clock = now;

    /* Holding the play button plays; letting go pauses. The picture stays
       up while the session runs, and only the sound eases in and out. */
    var live = app.mode === 'playing';
    var held = app.holdCount > 0 || !app.holdRequiredNow();
    var want = live && held;
    this.level = U.approach(this.level, want ? 1 : 0, want ? 2.5 : 8, dt);
    this.frameOpacity = U.approach(this.frameOpacity, live ? 1 : 0, 4, dt);
    if (this.frame) this.frame.style.opacity = this.frameOpacity.toFixed(3);
    this.hintOpacity = U.approach(this.hintOpacity, live && !held ? 1 : 0, live && !held ? 2 : 6, dt);
    if (this.hint) this.hint.style.opacity = (this.hintOpacity * this.frameOpacity).toFixed(3);

    var vol = Math.round(this.maxVolume() * this.level);
    this.resendIn -= dt;
    var resend = this.resendIn <= 0;
    if (resend) this.resendIn = RESEND;

    if (want !== this.playing || resend) {
      this.command(want ? 'playVideo' : 'pauseVideo');
      this.playing = want;
    }
    if (Math.abs(vol - this.volume) >= 4 || (resend && vol !== this.volume) || (vol === 0 && this.volume !== 0)) {
      this.command(vol === 0 ? 'mute' : 'unMute');
      if (vol > 0) this.command('setVolume', [vol]);
      this.volume = vol;
    }
  };

  YouTubeGame.prototype.activate = function (x, y) {
    /* A thumbnail switches the video. */
    var best = null;
    var bd = Infinity;
    for (var i = 0; i < this.tiles.length; i++) {
      var t = this.tiles[i];
      var cx = t.x + t.w / 2;
      var cy = t.y + t.h / 2;
      var d = U.dist(x, y, cx, cy);
      if (U.inRect(x, y, t)) d = 0;
      if (d < bd) { bd = d; best = t; }
    }
    var s = this.screen;
    var onScreen = U.inRect(x, y, s);

    if (best && !onScreen) {
      var reach = Math.max(best.w, best.h) * (0.6 + this.rewardFactor * 0.15);
      if (bd <= reach || this.settings.anyTouch) {
        var changed = this.select(best.i);
        FX.sparkle(best.x + best.w / 2, best.y + best.h / 2, this.calm ? 6 : 12, 48);
        MG.Audio.play(changed ? 'chime' : 'tap', changed ? 3 : 0);
        this.pulse = 1;
        return true;
      }
    }

    /* A touch on the picture: the window glows and sparkles along its edge.
       Sparkles drawn under the video would be hidden, so they go on the rim. */
    if (onScreen || this.settings.anyTouch) {
      this.pulse = 1;
      var ex = U.clamp(x, s.x, s.x + s.w);
      var edgeY = (y - s.y) < s.h / 2 ? s.y : s.y + s.h;
      FX.sparkle(ex, edgeY, this.calm ? 4 : 8, 48);
      MG.Audio.play('tap', 0);
      return true;
    }
    return false;
  };

  /* ------------------------------------------------------------ drawing */

  YouTubeGame.prototype.draw = function (ctx) {
    this.syncPlayer();
    var p = this.play;
    ctx.fillStyle = T.C.night1;
    ctx.fillRect(p.x, p.y, p.w, p.h);

    var s = this.screen;
    var r = Math.max(6, Math.min(s.w, s.h) * 0.03);
    var lit = this.app.light;

    /* glow around the window: warmer when the lamp is held, brighter on a touch */
    T.glow(ctx, s.x + s.w / 2, s.y + s.h / 2, Math.max(s.w, s.h) * 0.62,
      T.C.lamp, 0.05 + 0.08 * lit + 0.12 * this.pulse, 0.55);

    /* the screen itself; shows through while the video is faded out */
    ctx.save();
    U.rr(ctx, s.x, s.y, s.w, s.h, r);
    ctx.fillStyle = '#05030a';
    ctx.fill();
    ctx.clip();
    var id = this.videos[this.current];
    var img = id && this.thumbs[id];
    if (img && img.complete && img.naturalWidth) {
      ctx.globalAlpha = 0.35 + 0.25 * lit;
      ctx.drawImage(img, s.x, s.y, s.w, s.h);
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    var fs = U.clamp(s.h * 0.06, 12, 26);
    if (!this.videos.length) {
      T.text(ctx, 'No videos yet', s.x + s.w / 2, s.y + s.h * 0.45, fs * 1.3, T.C.ink, 600, true);
      T.text(ctx, 'A grown-up can add them in the menu', s.x + s.w / 2, s.y + s.h * 0.58, fs * 0.8, T.C.inkSoft, 500, false);
    } else if (this.isFile) {
      /* YouTube refuses to play inside a page opened as a file (error 153). */
      T.text(ctx, 'Videos play from the launcher', s.x + s.w / 2, s.y + s.h * 0.45, fs, T.C.ink, 600, true);
      T.text(ctx, 'Start Magic Hand with Start-MagicHand', s.x + s.w / 2, s.y + s.h * 0.58, fs * 0.75, T.C.inkSoft, 500, false);
    } else {
      this.drawPlayMark(ctx, s.x + s.w / 2, s.y + s.h / 2, Math.min(s.w, s.h) * 0.12, 1 - this.frameOpacity);
    }

    /* rim */
    ctx.save();
    U.rr(ctx, s.x, s.y, s.w, s.h, r);
    ctx.lineWidth = 3;
    ctx.strokeStyle = T.rgba(T.C.brass, 0.35 + 0.35 * this.pulse);
    ctx.stroke();
    ctx.restore();

    for (var i = 0; i < this.tiles.length; i++) this.drawTile(ctx, this.tiles[i]);
  };

  YouTubeGame.prototype.drawPlayMark = function (ctx, cx, cy, size, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = T.rgba(T.C.lamp, 0.85);
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.4, cy - size * 0.55);
    ctx.lineTo(cx + size * 0.6, cy);
    ctx.lineTo(cx - size * 0.4, cy + size * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  YouTubeGame.prototype.drawTile = function (ctx, t) {
    var on = t.i === this.current;
    var r = Math.max(6, t.h * 0.12);
    if (on) T.glow(ctx, t.x + t.w / 2, t.y + t.h / 2, t.w * 0.75, T.C.gold, 0.22 + 0.1 * this.pulse, 0.45);
    ctx.save();
    U.rr(ctx, t.x, t.y, t.w, t.h, r);
    ctx.fillStyle = T.C.night3;
    ctx.fill();
    ctx.clip();
    var img = this.thumbs[this.videos[t.i]];
    if (img && img.complete && img.naturalWidth) {
      ctx.globalAlpha = on ? 1 : 0.72;
      ctx.drawImage(img, t.x, t.y, t.w, t.h);
      ctx.globalAlpha = 1;
    } else {
      this.drawPlayMark(ctx, t.x + t.w / 2, t.y + t.h / 2, t.h * 0.3, 0.6);
    }
    ctx.restore();
    ctx.save();
    U.rr(ctx, t.x, t.y, t.w, t.h, r);
    ctx.lineWidth = on ? 4 : 2;
    ctx.strokeStyle = on ? T.C.gold : T.rgba(T.C.brass, 0.3);
    ctx.stroke();
    ctx.restore();
  };

  MG.YouTube = { parseVideoId: parseVideoId };
  MG.Games = MG.Games || {};
  MG.Games.youtube = YouTubeGame;
})(window.MG);
