/* Magic Hand Play - shared visual language.
   The whole app is a warm, lamplit room at night: deep plum shadows, brass and
   amber light, soft grain. Every colour and surface helper lives here so the
   child surface, games and dashboard feel like one product. */
window.MG = window.MG || {};
(function (MG) {
  'use strict';
  var U = MG.U;

  var Theme = {};
  MG.Theme = Theme;

  var C = Theme.C = {
    night0: '#5a36c9',
    night1: '#6cc4ff',
    night2: '#bfe8ff',
    night3: '#ffe9f4',
    plum: '#7c4ee6',
    ink: '#33246b',
    inkSoft: '#6a5aa8',
    inkFaint: '#9a8cc9',
    gold: '#ffb81c',
    goldDeep: '#ff8a00',
    brass: '#ffc83d',
    amber: '#ffd34d',
    lamp: '#fff2a8',
    lampHot: '#fffbe0',
    moon: '#fff6c8',
    mint: '#34d6a0',
    rose: '#ff6fa0',
    sky: '#4fb3ff',
    coral: '#ff6b5e',
    grape: '#8a5cf6'
  };

  /* One rounded, friendly stack for everything. Fonts are not bundled (the
     kiosk is offline); these ship with Windows, macOS and Android. */
  Theme.serif = '"Baloo 2", "Fredoka", "Nunito", "Varela Round", "Arial Rounded MT Bold", "Trebuchet MS", "Comic Sans MS", system-ui, sans-serif';
  Theme.sans = Theme.serif;

  /* ------------------------------------------------------------ colour */

  var hexCache = {};

  /* hex (#rgb or #rrggbb) to rgba() string, with an opacity. */
  Theme.rgba = function (hex, a) {
    var rgb = hexCache[hex];
    if (!rgb) {
      var h = hex.replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      rgb = [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
      hexCache[hex] = rgb;
    }
    return 'rgba(' + rgb[0] + ',' + rgb[1] + ',' + rgb[2] + ',' + (a === undefined ? 1 : a) + ')';
  };

  /* Mix two hex colours, t = 0 gives a, t = 1 gives b. */
  Theme.mix = function (a, b, t) {
    function rgb(hex) {
      var h = hex.replace('#', '');
      if (h.length === 3) h = h[0] + h[0] + h[1] + h[1] + h[2] + h[2];
      return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)];
    }
    var ca = rgb(a);
    var cb = rgb(b);
    var out = '#';
    for (var i = 0; i < 3; i++) {
      var v = Math.round(U.lerp(ca[i], cb[i], U.clamp(t, 0, 1)));
      out += (v < 16 ? '0' : '') + v.toString(16);
    }
    return out;
  };

  /* ------------------------------------------------------------- text */

  Theme.font = function (ctx, size, weight, serif) {
    ctx.font = Math.max(700, weight || 700) + ' ' + Math.max(1, size) + 'px ' + (serif ? Theme.serif : Theme.sans);
  };

  Theme.text = function (ctx, str, x, y, size, color, weight, serif, align, baseline) {
    Theme.font(ctx, size, weight, serif);
    ctx.fillStyle = color || C.ink;
    ctx.textAlign = align || 'center';
    ctx.textBaseline = baseline || 'middle';
    ctx.fillText(str, x, y);
  };

  /* Chunky label, used above titles and under the hold button. */
  Theme.eyebrow = function (ctx, str, x, y, size, color, align) {
    ctx.save();
    if ('letterSpacing' in ctx) ctx.letterSpacing = (size * 0.06).toFixed(2) + 'px';
    Theme.text(ctx, str.toUpperCase(), x, y, size * 1.15, color || C.gold, 800, false, align || 'center');
    ctx.restore();
  };

  /* ----------------------------------------------------------- surfaces */

  var grainTile = null;

  Theme.grainTile = function () {
    if (grainTile) return grainTile;
    var s = 96;
    var c = document.createElement('canvas');
    c.width = s;
    c.height = s;
    var g = c.getContext('2d');
    var img = g.createImageData(s, s);
    for (var i = 0; i < img.data.length; i += 4) {
      var v = 128 + Math.round((Math.random() - 0.5) * 255);
      img.data[i] = v;
      img.data[i + 1] = v;
      img.data[i + 2] = v;
      img.data[i + 3] = 22;
    }
    g.putImageData(img, 0, 0);
    grainTile = c;
    return c;
  };

  /* Fixed film grain. The pattern origin sits at the canvas corner, so it
     never shimmers while the room is still. */
  Theme.grain = function (ctx, x, y, w, h, alpha) {
    var pat = ctx.__mgGrain;
    if (!pat) {
      pat = ctx.createPattern(Theme.grainTile(), 'repeat');
      if (!pat) return;
      ctx.__mgGrain = pat;
    }
    ctx.save();
    ctx.globalAlpha = alpha === undefined ? 0.5 : alpha;
    ctx.fillStyle = pat;
    ctx.fillRect(x, y, w, h);
    ctx.restore();
  };

  Theme.vignette = function (ctx, x, y, w, h, strength) {
    var cx = x + w / 2;
    var cy = y + h / 2;
    var g = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.24, cx, cy, Math.max(w, h) * 0.76);
    g.addColorStop(0, 'rgba(40,20,110,0)');
    g.addColorStop(1, 'rgba(40,20,110,' + (strength * 0.25).toFixed(3) + ')');
    ctx.fillStyle = g;
    ctx.fillRect(x, y, w, h);
  };

  /* Soft round light pool. */
  Theme.glow = function (ctx, x, y, r, hex, alpha, mid) {
    if (r <= 0 || alpha <= 0) return;
    var g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, Theme.rgba(hex, alpha));
    g.addColorStop(mid === undefined ? 0.42 : mid, Theme.rgba(hex, alpha * 0.26));
    g.addColorStop(1, Theme.rgba(hex, 0));
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  };

  /* The room behind everything: a sunny sky, soft clouds, rolling green hills
     and drifting bubbles. */
  Theme.room = function (ctx, W, H, opts) {
    opts = opts || {};
    var t = (typeof performance !== 'undefined' ? performance.now() : 0) / 1000;
    var g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, '#4cb4ff');
    g.addColorStop(0.55, '#9bdcff');
    g.addColorStop(1, '#d8f4ff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    /* sun */
    Theme.glow(ctx, W * 0.12, H * 0.08, Math.max(W, H) * 0.55, '#fff3a0', 0.75, 0.3);
    ctx.fillStyle = '#fff7b8';
    ctx.beginPath();
    ctx.arc(W * 0.12, H * 0.08, Math.min(W, H) * 0.055, 0, U.TAU);
    ctx.fill();

    /* clouds drifting very slowly */
    for (var i = 0; i < 4; i++) {
      var cx = ((i * 0.31 + t * 0.004 * (1 + i * 0.2)) % 1.3 - 0.15) * W;
      var cy = H * (0.1 + i * 0.07);
      var cr = Math.min(W, H) * (0.035 + (i % 2) * 0.012);
      ctx.fillStyle = 'rgba(255,255,255,0.8)';
      ctx.beginPath();
      ctx.arc(cx, cy, cr, 0, U.TAU);
      ctx.arc(cx + cr * 1.1, cy - cr * 0.3, cr * 1.2, 0, U.TAU);
      ctx.arc(cx + cr * 2.3, cy, cr * 0.95, 0, U.TAU);
      ctx.fill();
    }

    /* hills */
    var hy = H * 0.84;
    ctx.fillStyle = '#7fe08a';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, hy);
    ctx.quadraticCurveTo(W * 0.25, hy - H * 0.1, W * 0.5, hy - H * 0.02);
    ctx.quadraticCurveTo(W * 0.78, hy + H * 0.05, W, hy - H * 0.05);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#4fcf79';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, hy + H * 0.08);
    ctx.quadraticCurveTo(W * 0.3, hy - H * 0.01, W * 0.6, hy + H * 0.06);
    ctx.quadraticCurveTo(W * 0.85, hy + H * 0.1, W, hy + H * 0.03);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();

    /* bubbles */
    for (var b = 0; b < 9; b++) {
      var bx = ((b * 0.113 + 0.05) % 1) * W;
      var by = H - ((t * 0.02 * (0.6 + (b % 3) * 0.3) + b * 0.17) % 1.1) * H;
      var br = Math.min(W, H) * (0.01 + (b % 4) * 0.004);
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx + Math.sin(t + b) * 8, by, br, 0, U.TAU);
      ctx.stroke();
    }
  };

  /* A chunky toy-box panel: thick white rim, a darker lip underneath. `warm`
     is the grape hold console; otherwise a cream card. */
  Theme.panel = function (ctx, x, y, w, h, r, opts) {
    opts = opts || {};
    var top = opts.warm ? '#9b6cff' : '#ffffff';
    var bot = opts.warm ? '#6f3fe0' : '#eaf6ff';
    var lip = Math.max(4, r * 0.28);
    ctx.save();
    ctx.shadowColor = 'rgba(40,20,110,0.28)';
    ctx.shadowBlur = Math.min(30, r * 1.4);
    ctx.shadowOffsetY = lip;
    U.rr(ctx, x, y + lip, w, h, r);
    ctx.fillStyle = opts.warm ? '#4a24a8' : '#9ec9ea';
    ctx.fill();
    ctx.restore();

    var g = ctx.createLinearGradient(x, y, x, y + h);
    g.addColorStop(0, top);
    g.addColorStop(1, bot);
    U.rr(ctx, x, y, w, h, r);
    ctx.fillStyle = g;
    ctx.fill();

    ctx.save();
    U.rr(ctx, x, y, w, h, r);
    ctx.clip();
    var sheen = ctx.createLinearGradient(x, y, x, y + h * 0.4);
    sheen.addColorStop(0, 'rgba(255,255,255,0.4)');
    sheen.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(x, y, w, h * 0.4);
    ctx.restore();

    ctx.strokeStyle = 'rgba(255,255,255,0.95)';
    ctx.lineWidth = Math.max(3, r * 0.16);
    U.rr(ctx, x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth, Math.max(2, r - 1));
    ctx.stroke();
  };

  /* The window the game sits in: only a faint inner edge, so scenes stay bright. */
  Theme.inset = function (ctx, x, y, w, h, r, strength) {
    ctx.save();
    U.rr(ctx, x, y, w, h, r);
    ctx.clip();
    var edge = Math.min(w, h) * 0.04;
    var s = (strength === undefined ? 0.5 : strength) * 0.18;
    var top = ctx.createLinearGradient(0, y, 0, y + edge);
    top.addColorStop(0, 'rgba(40,20,110,' + s.toFixed(3) + ')');
    top.addColorStop(1, 'rgba(40,20,110,0)');
    ctx.fillStyle = top;
    ctx.fillRect(x, y, w, edge);
    ctx.restore();
  };

  /* A short chunky rule under titles. */
  Theme.rule = function (ctx, cx, y, w, alpha) {
    ctx.fillStyle = Theme.rgba(C.coral, 0.9);
    U.rr(ctx, cx - w / 2, y, w, 5, 2.5);
    ctx.fill();
  };

  /* Bright cream card with a thick accent rim, used for the ready / end cards. */
  Theme.cardPanel = function (ctx, x, y, w, h, r, accent) {
    var ac = accent || C.grape;
    var lip = Math.max(5, r * 0.3);
    ctx.save();
    ctx.shadowColor = 'rgba(40,20,110,0.35)';
    ctx.shadowBlur = Math.min(60, r * 2.4);
    ctx.shadowOffsetY = lip;
    U.rr(ctx, x, y + lip, w, h, r);
    ctx.fillStyle = Theme.mix(ac, '#2a1470', 0.35);
    ctx.fill();
    ctx.restore();

    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#fff0d8');
    U.rr(ctx, x, y, w, h, r);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.strokeStyle = ac;
    ctx.lineWidth = Math.max(4, r * 0.14);
    U.rr(ctx, x + ctx.lineWidth / 2, y + ctx.lineWidth / 2, w - ctx.lineWidth, h - ctx.lineWidth, Math.max(2, r - 1));
    ctx.stroke();
  };

  /* ------------------------------------------------------------ widgets */

  /* A small four-point sparkle, handy for night scenes. */
  Theme.sparklePath = function (ctx, x, y, r) {
    var k = r * 0.22;
    ctx.beginPath();
    ctx.moveTo(x, y - r);
    ctx.quadraticCurveTo(x + k, y - k, x + r, y);
    ctx.quadraticCurveTo(x + k, y + k, x, y + r);
    ctx.quadraticCurveTo(x - k, y + k, x - r, y);
    ctx.quadraticCurveTo(x - k, y - k, x, y - r);
    ctx.closePath();
  };

  /* Deterministic night sky for scenes that need a stable star field. */
  Theme.stars = function (count, seed) {
    var out = [];
    if (!Theme.showStars) return out;
    var s = seed || 1;
    function rnd() {
      s = (s * 16807) % 2147483647;
      return s / 2147483647;
    }
    for (var i = 0; i < count; i++) {
      out.push({
        nx: rnd(),
        ny: rnd() * 0.85,
        r: 0.5 + rnd() * 1.5,
        ph: rnd() * U.TAU,
        sp: 0.5 + rnd() * 1.4
      });
    }
    return out;
  };

  /* Run a draw pass with additive blending, restored afterwards. */
  Theme.lighten = function (ctx, fn) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    fn();
    ctx.restore();
  };
})(window.MG);
