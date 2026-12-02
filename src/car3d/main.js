/* Magic Hand Play - Magic Car, 3D scene.
 *
 * The app shell is Canvas 2D. This game renders a real WebGL scene into an
 * offscreen canvas and blits it into the play window, so the lamp, cards,
 * tray and parenting rules stay exactly as they are.
 *
 * Built by `npm run build:car3d` into js/car3d.bundle.js (classic IIFE).
 * Models are CC0 Kenney Car Kit assets, embedded by the build (data URLs).
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import vwUpUrl from '../../assets/models/vw-up.glb';
import vanUrl from '../../assets/models/van.glb';
import sedanUrl from '../../assets/models/sedan.glb';
import suvUrl from '../../assets/models/suv.glb';

(function (MG) {
  'use strict';

  if (!MG || !MG.Games) return;

  /* Do not replace the 2D scene on a machine without WebGL. */
  function hasWebGL() {
    try {
      var c = document.createElement('canvas');
      var gl = c.getContext('webgl2') || c.getContext('webgl');
      if (!gl) return false;
      var lose = gl.getExtension('WEBGL_lose_context');
      if (lose) lose.loseContext();
      return true;
    } catch (e) {
      return false;
    }
  }
  if (!hasWebGL()) return;

  var U = MG.U;
  var THREE_VERSION = THREE.REVISION;
  var LANES = [-3, 0, 3];
  var SPAWN_Z = -150;

  /* Steering and crash feel live in js/games/car.js (MG.CarTune) so they can
     be tuned without rebuilding this bundle; that file always loads first. */
  var TUNE = MG.CarTune;
  var SKY_PATTERNS = [
    [[-13, 58], [-9, 64], [-4.5, 61], [-6, 53], [-11.5, 50], [-15, 54]],
    [[7, 62], [11, 68], [16, 64], [14, 56], [9, 55], [5, 59]],
    [[-2, 70], [2, 71], [5.5, 65], [2, 69], [0, 61], [-4.5, 65]]
  ];

  var loader = new GLTFLoader();
  var models = { player: null, van: null, sedan: null, suv: null };
  var failed = {};

  /* Materials for the VW up! GLB. The file stores its palette through the
     KHR_materials_pbrSpecularGlossiness extension, which current three.js
     does not read, so every mesh arrives white. Rebuild the shared materials
     by name and make the body paint the red this scene wants. */
  var VW_MATERIAL_SPECS = {
    BodyPaint: { color: 0xd01b1b, metalness: 0.42, roughness: 0.27, clearcoat: 0.95, clearcoatRoughness: 0.14, envMapIntensity: 1.6 },
    GrayMetal: { color: 0x8f969c, metalness: 0.86, roughness: 0.38 },
    wheel: { color: 0x141414, metalness: 0.05, roughness: 0.92 },
    Color_004: { color: 0xf1eee4, metalness: 0.1, roughness: 0.42 },
    material: { color: 0x0b0b0b, metalness: 0.1, roughness: 0.86 },
    Color_008: { color: 0x24211e, metalness: 0.05, roughness: 0.82 },
    mat_plastic: { color: 0x161616, metalness: 0.05, roughness: 0.76 },
    Color_001: { color: 0x7d848a, metalness: 0.9, roughness: 0.3 },
    Black: { color: 0x060606, metalness: 0.2, roughness: 0.46 },
    Color_C01: { color: 0x2b1508, emissive: 0xff6a12, emissiveIntensity: 1.5, roughness: 0.5 },
    material_10: { color: 0x580302, emissive: 0xff2a12, emissiveIntensity: 2.2, roughness: 0.4 },
    Solid_Glass: { color: 0xa9b8c4, metalness: 0.05, roughness: 0.07, transparent: true, opacity: 0.16, depthWrite: false },
    GlossBlack: { color: 0x060606, metalness: 0.45, roughness: 0.16 },
    Window: { color: 0x142430, metalness: 0.08, roughness: 0.06, transparent: true, opacity: 0.34, depthWrite: false },
    Mirror: { color: 0xdbe4ec, metalness: 1, roughness: 0.07, envMapIntensity: 1.5 },
    '13___Brushed_Metal__2': { color: 0xbcc3c9, metalness: 1, roughness: 0.3 },
    plate: { color: 0xe9e8e2, metalness: 0.05, roughness: 0.58 },
    white: { color: 0xf2f2ee, metalness: 0.05, roughness: 0.55 },
    interior_light: { color: 0x6a6862, metalness: 0.05, roughness: 0.78 },
    Color_A01_1: { color: 0x7d0705, emissive: 0xb00600, emissiveIntensity: 1.3, transparent: true, opacity: 0.82, roughness: 0.35 },
    auto: { color: 0xf3f3ef, metalness: 0.05, roughness: 0.5 },
    Color_A01_2: { color: 0xa50b08, emissive: 0xd20b05, emissiveIntensity: 1.7, transparent: true, opacity: 0.86, roughness: 0.35 }
  };

  function vwUpMaterial(name) {
    var spec = VW_MATERIAL_SPECS[name] || { color: 0x8a8a8a, metalness: 0.2, roughness: 0.6 };
    /* Only the paint needs the (costlier) physical clearcoat shader; every
       other part looks the same with the standard PBR shader. */
    var opts = {
      color: spec.color,
      metalness: spec.metalness === undefined ? 0.1 : spec.metalness,
      roughness: spec.roughness === undefined ? 0.6 : spec.roughness,
      envMapIntensity: spec.envMapIntensity === undefined ? 0.9 : spec.envMapIntensity,
      emissive: spec.emissive === undefined ? 0x000000 : spec.emissive,
      emissiveIntensity: spec.emissiveIntensity === undefined ? 1 : spec.emissiveIntensity,
      transparent: !!spec.transparent,
      opacity: spec.opacity === undefined ? 1 : spec.opacity,
      depthWrite: spec.depthWrite === undefined ? true : spec.depthWrite,
      /* Only the see-through parts need both faces; front faces alone give
         the same picture for the closed body and cost far less fill. */
      side: spec.transparent ? THREE.DoubleSide : THREE.FrontSide
    };
    var mat;
    if (spec.clearcoat) {
      opts.clearcoat = spec.clearcoat;
      opts.clearcoatRoughness = spec.clearcoatRoughness || 0;
      mat = new THREE.MeshPhysicalMaterial(opts);
    } else {
      mat = new THREE.MeshStandardMaterial(opts);
    }
    mat.name = name;
    return mat;
  }

  function styleVwUp(root) {
    var cache = new Map();
    root.traverse(function (o) {
      if (!o.isMesh || !o.material) return;
      var made = cache.get(o.material);
      if (!made) {
        made = vwUpMaterial(o.material.name);
        cache.set(o.material, made);
      }
      o.material = made;
    });
  }

  /* Collapse the model's many small parts into one mesh per material. The
     supplied up! arrives as 276 separate meshes; merging cuts the player's
     draw calls (and its shadow pass) by roughly 90% with identical pixels.
     Wheel groups stay separate so they can still spin. */
  function mergeModelByMaterial(root, skipWheels, keepTransparent) {
    root.updateMatrixWorld(true);
    var toRoot = new THREE.Matrix4().copy(root.matrixWorld).invert();
    var local = new THREE.Matrix4();
    var groups = new Map();
    var originals = [];

    root.traverse(function (o) {
      if (!o.isMesh) return;
      if (keepTransparent && o.material && o.material.transparent) return;
      if (skipWheels) {
        var p = o;
        while (p && p !== root) {
          if (p.children && p.children.length && /^Wheel_/i.test(p.name || '')) return;
          p = p.parent;
        }
      }
      var key = o.material && o.material.uuid;
      if (!key) return;
      var entry = groups.get(key);
      if (!entry) {
        entry = { material: o.material, geometries: [] };
        groups.set(key, entry);
      }
      var g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      local.multiplyMatrices(toRoot, o.matrixWorld);
      g.applyMatrix4(local);
      entry.geometries.push(g);
      originals.push(o);
    });

    if (!originals.length) return;
    for (var i = 0; i < originals.length; i++) {
      var mesh = originals[i];
      if (mesh.parent) mesh.parent.remove(mesh);
      mesh.geometry.dispose();
    }

    groups.forEach(function (entry) {
      var merged = mergeGeometries(entry.geometries, false);
      for (var j = 0; j < entry.geometries.length; j++) entry.geometries[j].dispose();
      if (!merged) return;
      var out = new THREE.Mesh(merged, entry.material);
      out.castShadow = true;
      out.receiveShadow = true;
      root.add(out);
    });
  }

  function prepareModel(gltf, player) {
    var root = gltf.scene;
    if (player) {
      /* The up! is authored in metres and faces +Z, like the old player. */
      root.scale.setScalar(1);
      root.rotation.y = Math.PI;
      styleVwUp(root);
    } else {
      root.scale.set(1.3, 1.4, 1.2);
      root.rotation.y = Math.PI;
    }
    root.traverse(function (o) {
      if (o.isMesh) {
        o.castShadow = true;
        o.receiveShadow = true;
        if (!player && o.material) {
          o.material.roughness = 0.72;
          o.material.metalness = 0.06;
          o.material.envMapIntensity = 0.22;
        }
      }
    });
    mergeModelByMaterial(root, player, player);
    if (!player) root.userData.paint = findPaintCell(root);
    root.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(root);
    /* Centre the model over the car group and sit it on the road. */
    root.position.x -= (box.min.x + box.max.x) / 2;
    root.position.z -= (box.min.z + box.max.z) / 2;
    root.position.y -= box.min.y;
    if (player) root.updateMatrixWorld(true);
    return root;
  }

  function loadModel(key, url, player) {
    loader.load(url, function (gltf) {
      models[key] = prepareModel(gltf, player);
      if (key === 'player') {
        var host = activePlayerHost;
        if (host && host.attachPlayer) host.attachPlayer(models.player);
      }
    }, undefined, function (err) {
      failed[key] = String(err && err.message || err || 'load failed');
      if (window.console && console.warn) console.warn('car3d: could not load ' + key);
    });
  }
  loadModel('player', vwUpUrl, true);
  loadModel('van', vanUrl, false);
  loadModel('sedan', sedanUrl, false);
  loadModel('suv', suvUrl, false);

  var activePlayerHost = null;

  /* -------------------------------------------------------------- textures */

  function canvasTexture(w, h, draw, repeatX, repeatY) {
    var c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    draw(c.getContext('2d'), w, h);
    var t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repeatX || 1, repeatY || 1);
    t.anisotropy = 8;
    return t;
  }



  function glowTexture(inner, outer) {
    return canvasTexture(128, 128, function (g) {
      var rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, inner);
      rg.addColorStop(0.4, outer);
      rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, 128, 128);
    }, 1, 1);
  }

  function friendTexture(kind) {
    return canvasTexture(128, 160, function (g, w, h) {
      var body = '#c2652f', belly = '#f4e3cd', face = body, limb = '#7a3a18';
      if (kind === 'rabbit') { body = '#ded2c2'; belly = '#fbf6ee'; face = body; limb = body; }
      else if (kind === 'owl') { body = '#7a8a9c'; belly = '#cfd8e0'; face = body; limb = body; }
      else if (kind === 'sheep') { body = '#ece6da'; belly = '#fbf8f0'; face = '#4a4038'; limb = body; }
      var cx = w * 0.5;
      g.fillStyle = body;
      g.beginPath();
      g.ellipse(cx, h * 0.68, w * 0.25, h * 0.24, 0, 0, Math.PI * 2);
      g.fill();
      /* head */
      g.fillStyle = face;
      g.beginPath();
      g.arc(cx, h * 0.42, w * 0.25, 0, Math.PI * 2);
      g.fill();
      /* ears */
      if (kind === 'rabbit') {
        g.fillStyle = body;
        g.beginPath();
        g.ellipse(cx - w * 0.12, h * 0.18, w * 0.08, h * 0.16, -0.18, 0, Math.PI * 2);
        g.ellipse(cx + w * 0.12, h * 0.18, w * 0.08, h * 0.16, 0.18, 0, Math.PI * 2);
        g.fill();
      } else if (kind === 'fox') {
        g.fillStyle = body;
        g.beginPath();
        g.moveTo(cx - w * 0.24, h * 0.36);
        g.lineTo(cx - w * 0.3, h * 0.12);
        g.lineTo(cx - w * 0.08, h * 0.28);
        g.closePath();
        g.moveTo(cx + w * 0.24, h * 0.36);
        g.lineTo(cx + w * 0.3, h * 0.12);
        g.lineTo(cx + w * 0.08, h * 0.28);
        g.closePath();
        g.fill();
      } else if (kind === 'owl') {
        g.fillStyle = body;
        g.beginPath();
        g.moveTo(cx - w * 0.24, h * 0.34);
        g.lineTo(cx - w * 0.3, h * 0.14);
        g.lineTo(cx - w * 0.1, h * 0.26);
        g.closePath();
        g.moveTo(cx + w * 0.24, h * 0.34);
        g.lineTo(cx + w * 0.3, h * 0.14);
        g.lineTo(cx + w * 0.1, h * 0.26);
        g.closePath();
        g.fill();
      } else if (kind === 'sheep') {
        g.fillStyle = '#f4f0e8';
        for (var s = 0; s < 5; s++) {
          var a = -Math.PI * 0.85 + (s / 4) * Math.PI * 0.7;
          g.beginPath();
          g.arc(cx + Math.cos(a) * w * 0.22, h * 0.42 + Math.sin(a) * w * 0.22, w * 0.1, 0, Math.PI * 2);
          g.fill();
        }
      }
      /* muzzle, eyes, nose */
      g.fillStyle = belly;
      g.beginPath();
      g.ellipse(cx, h * 0.49, w * 0.14, h * 0.09, 0, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = kind === 'sheep' ? '#f8f4ea' : '#241a14';
      g.beginPath();
      g.arc(cx - w * 0.1, h * 0.39, w * 0.045, 0, Math.PI * 2);
      g.arc(cx + w * 0.1, h * 0.39, w * 0.045, 0, Math.PI * 2);
      g.fill();
      if (kind === 'sheep') {
        g.fillStyle = '#241a14';
        g.beginPath();
        g.arc(cx - w * 0.1, h * 0.39, w * 0.02, 0, Math.PI * 2);
        g.arc(cx + w * 0.1, h * 0.39, w * 0.02, 0, Math.PI * 2);
        g.fill();
      }
      g.fillStyle = '#241a14';
      g.beginPath();
      g.arc(cx, h * 0.49, w * 0.035, 0, Math.PI * 2);
      g.fill();
      g.strokeStyle = '#241a14';
      g.lineWidth = 3;
      g.beginPath();
      g.arc(cx, h * 0.52, w * 0.06, 0.15, Math.PI - 0.15);
      g.stroke();
      /* waving arm */
      g.strokeStyle = limb;
      g.lineWidth = w * 0.08;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(cx + w * 0.22, h * 0.66);
      g.lineTo(cx + w * 0.38, h * 0.48);
      g.stroke();
    }, 1, 1);
  }

  function blobTexture() {
    return canvasTexture(128, 128, function (g) {
      var rg = g.createRadialGradient(64, 64, 0, 64, 64, 62);
      rg.addColorStop(0, 'rgba(0,0,0,0.7)');
      rg.addColorStop(0.55, 'rgba(0,0,0,0.35)');
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg;
      g.fillRect(0, 0, 128, 128);
    }, 1, 1);
  }

  function streakTexture() {    return canvasTexture(64, 256, function (g, w, h) {
      var grd = g.createLinearGradient(0, 0, 0, h);
      grd.addColorStop(0, 'rgba(255,70,55,0.55)');
      grd.addColorStop(0.5, 'rgba(255,45,35,0.18)');
      grd.addColorStop(1, 'rgba(255,45,35,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-in';
      var edge = g.createLinearGradient(0, 0, w, 0);
      edge.addColorStop(0, 'rgba(0,0,0,0)');
      edge.addColorStop(0.5, 'rgba(0,0,0,1)');
      edge.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = edge;
      g.fillRect(0, 0, w, h);
    }, 1, 1);
  }

  function moonTexture() {    return canvasTexture(256, 256, function (g) {
      var halo = g.createRadialGradient(128, 128, 34, 128, 128, 126);
      halo.addColorStop(0, 'rgba(255,242,208,0.55)');
      halo.addColorStop(0.35, 'rgba(255,228,170,0.16)');
      halo.addColorStop(1, 'rgba(255,228,170,0)');
      g.fillStyle = halo;
      g.fillRect(0, 0, 256, 256);
      var disc = g.createRadialGradient(116, 114, 4, 128, 128, 44);
      disc.addColorStop(0, '#fffdf2');
      disc.addColorStop(0.62, '#f4ecd4');
      disc.addColorStop(1, '#d8cfb4');
      g.fillStyle = disc;
      g.beginPath();
      g.arc(128, 128, 42, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(176,168,146,0.32)';
      g.beginPath();
      g.arc(112, 116, 7, 0, Math.PI * 2);
      g.arc(142, 134, 5, 0, Math.PI * 2);
      g.arc(126, 146, 3.5, 0, Math.PI * 2);
      g.fill();
    }, 1, 1);
  }

  function milkyWayTexture() {
    return canvasTexture(512, 256, function (g, w, h) {
      var band = g.createLinearGradient(0, h * 0.2, 0, h * 0.8);
      band.addColorStop(0, 'rgba(120,150,220,0)');
      band.addColorStop(0.42, 'rgba(150,175,235,0.10)');
      band.addColorStop(0.5, 'rgba(196,190,235,0.16)');
      band.addColorStop(0.58, 'rgba(150,175,235,0.10)');
      band.addColorStop(1, 'rgba(120,150,220,0)');
      g.fillStyle = band;
      g.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) {
        var y = h * 0.5 + (Math.random() - 0.5) * (Math.random() * h * 0.5);
        var a = 0.05 + Math.random() * 0.25;
        g.fillStyle = (i % 5 ? 'rgba(210,220,250,' : 'rgba(255,240,210,') + a.toFixed(3) + ')';
        g.fillRect(Math.random() * w, y, Math.random() < 0.8 ? 1 : 2, 1);
      }
      /* fade the left and right edges so the band has no box */
      g.globalCompositeOperation = 'destination-in';
      var edge = g.createLinearGradient(0, 0, w, 0);
      edge.addColorStop(0, 'rgba(0,0,0,0)');
      edge.addColorStop(0.18, 'rgba(0,0,0,1)');
      edge.addColorStop(0.82, 'rgba(0,0,0,1)');
      edge.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = edge;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }, 1, 1);
  }

  function mountainTexture() {
    return canvasTexture(1024, 256, function (g, w, h) {
      function ridge(base, color, amp, seed) {
        g.fillStyle = color;
        g.beginPath();
        g.moveTo(0, h);
        var x = 0;
        while (x <= w) {
          var peak = h * base - Math.abs(Math.sin((x + seed) * 0.013)) * h * amp - Math.random() * h * amp * 0.4;
          g.lineTo(x, peak);
          x += 18 + Math.random() * 34;
        }
        g.lineTo(w, h);
        g.closePath();
        g.fill();
      }
      ridge(0.62, '#0d1a26', 0.18, 20);
      ridge(0.74, '#091420', 0.14, 160);
      ridge(0.86, '#060e18', 0.1, 320);
    }, 1, 1);
  }

  /* --------------------------------------------------------------- traffic
     The Kenney cars come in one colour each, so each one is repainted from
     its own palette texture (only the 64 px swatch the body uses). The bigger
     friendly vehicles (bus, fire engine, ice-cream van, tractor, delivery
     truck, camper) are built here from rounded boxes and cylinders: no new
     binary assets, one shared vertex-coloured material, three meshes each. */

  var TRAFFIC_PAINT = [0x4f9fe0, 0xf4c542, 0x6fcf8f, 0xf1efe8, 0xff8a4c, 0xa98be8, 0x45c4b8, 0xe76f86, 0x3b5f9a];

  /* The swatch (8 x 8 grid) that covers the most surface is the body paint. */
  function findPaintCell(root) {
    var mesh = null;
    root.traverse(function (o) { if (o.isMesh && !mesh && o.material && o.material.map) mesh = o; });
    if (!mesh) return null;
    var g = mesh.geometry;
    var uv = g.attributes.uv;
    var pos = g.attributes.position;
    if (!uv || !pos || g.index) return null;
    var a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
    var weights = {};
    var best = null;
    for (var i = 0; i + 2 < uv.count; i += 3) {
      a.fromBufferAttribute(pos, i);
      b.fromBufferAttribute(pos, i + 1);
      c.fromBufferAttribute(pos, i + 2);
      var area = b.sub(a).cross(c.sub(a)).length();
      var u = (uv.getX(i) + uv.getX(i + 1) + uv.getX(i + 2)) / 3;
      var v = (uv.getY(i) + uv.getY(i + 1) + uv.getY(i + 2)) / 3;
      u -= Math.floor(u);
      v -= Math.floor(v);
      var key = Math.floor(u * 8) + ',' + Math.floor(v * 8);
      weights[key] = (weights[key] || 0) + area;
      if (!best || weights[key] > weights[best]) best = key;
    }
    if (!best) return null;
    var parts = best.split(',');
    return { cx: +parts[0], cy: +parts[1], material: mesh.material };
  }

  var variantCache = {};
  function kenneyVariant(kind, hex) {
    var base = models[kind];
    if (!base) return null;
    var info = base.userData.paint;
    if (!info || hex === null) return base;
    var key = kind + ':' + hex;
    if (variantCache[key]) return variantCache[key];
    var map = info.material.map;
    var img = map && map.image;
    if (!img || !img.width) return base;
    try {
      /* The palette is 8 x 8 flat swatches, so a 128 px copy looks the same
         and keeps each colour variant at 64 KB of video memory. */
      var cv = document.createElement('canvas');
      cv.width = 128;
      cv.height = 128;
      var g = cv.getContext('2d');
      g.drawImage(img, 0, 0, 128, 128);
      var cs = 128 / 8;
      /* glTF textures are not flipped: v grows down the image */
      var x0 = Math.round(info.cx * cs), y0 = Math.round(info.cy * cs), n = Math.round(cs);
      var data = g.getImageData(x0, y0, n, n);
      var d = data.data;
      var mid = ((n >> 1) * n + (n >> 1)) * 4;
      var br = d[mid], bg = d[mid + 1], bb = d[mid + 2];
      var col = new THREE.Color(hex);
      col.convertLinearToSRGB();
      var tr = Math.round(col.r * 255), tg = Math.round(col.g * 255), tb = Math.round(col.b * 255);
      var baseL = Math.max(1, (br + bg + bb) / 3);
      for (var p = 0; p < d.length; p += 4) {
        var dr = d[p] - br, dg = d[p + 1] - bg, db = d[p + 2] - bb;
        if (dr * dr + dg * dg + db * db > 2600) continue;
        var k = ((d[p] + d[p + 1] + d[p + 2]) / 3) / baseL;
        d[p] = Math.min(255, tr * k);
        d[p + 1] = Math.min(255, tg * k);
        d[p + 2] = Math.min(255, tb * k);
      }
      g.putImageData(data, x0, y0);
      var tex = new THREE.CanvasTexture(cv);
      tex.flipY = false;
      tex.colorSpace = THREE.SRGBColorSpace;
      tex.magFilter = map.magFilter;
      tex.minFilter = map.minFilter;
      tex.wrapS = map.wrapS;
      tex.wrapT = map.wrapT;
      var mat = info.material.clone();
      mat.map = tex;
      var clone = base.clone(true);
      clone.traverse(function (o) { if (o.isMesh) o.material = mat; });
      clone.userData = base.userData;
      variantCache[key] = clone;
      return clone;
    } catch (e) {
      return base;
    }
  }

  var vehicleMats = null;
  function sharedVehicleMats() {
    if (!vehicleMats) {
      vehicleMats = {
        body: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.48, metalness: 0.12, envMapIntensity: 0.6 }),
        glass: new THREE.MeshStandardMaterial({ color: 0x16222e, roughness: 0.1, metalness: 0.35, envMapIntensity: 1.2 }),
        lamp: new THREE.MeshBasicMaterial({ vertexColors: true })
      };
    }
    return vehicleMats;
  }

  function VehicleKit() {
    this.body = [];
    this.glass = [];
    this.lamps = [];
    this.tails = [];
  }

  VehicleKit.prototype.push = function (list, geo, color, x, y, z) {
    var g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (g.attributes.uv1) g.deleteAttribute('uv1');
    g.translate(x, y, z);
    var n = g.attributes.position.count;
    var c = new THREE.Color(color);
    var arr = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) {
      arr[i * 3] = c.r;
      arr[i * 3 + 1] = c.g;
      arr[i * 3 + 2] = c.b;
    }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    list.push(g);
    return g;
  };

  VehicleKit.prototype.box = function (w, h, l, x, y, z, color, r) {
    var geo = r
      ? new RoundedBoxGeometry(w, h, l, 2, Math.min(r, w * 0.49, h * 0.49, l * 0.49))
      : new THREE.BoxGeometry(w, h, l);
    return this.push(this.body, geo, color, x, y, z);
  };

  VehicleKit.prototype.glassBox = function (w, h, l, x, y, z, r) {
    var geo = r
      ? new RoundedBoxGeometry(w, h, l, 2, Math.min(r, w * 0.49, h * 0.49, l * 0.49))
      : new THREE.BoxGeometry(w, h, l);
    return this.push(this.glass, geo, 0xffffff, x, y, z);
  };

  VehicleKit.prototype.lamp = function (w, h, l, x, y, z, color, tail) {
    this.push(this.lamps, new THREE.BoxGeometry(w, h, l), color, x, y, z);
    if (tail) this.tails.push([x, y, z + l / 2 + 0.03]);
  };

  VehicleKit.prototype.cyl = function (rt, rb, h, seg, x, y, z, color, axis) {
    var geo = new THREE.CylinderGeometry(rt, rb, h, seg);
    if (axis === 'x') geo.rotateZ(Math.PI / 2);
    else if (axis === 'z') geo.rotateX(Math.PI / 2);
    return this.push(this.body, geo, color, x, y, z);
  };

  VehicleKit.prototype.ball = function (r, x, y, z, color, sy) {
    var geo = new THREE.SphereGeometry(r, 14, 10);
    if (sy) geo.scale(1, sy, 1);
    return this.push(this.body, geo, color, x, y, z);
  };

  VehicleKit.prototype.wheel = function (x, z, r, w, hub) {
    var side = x < 0 ? -1 : 1;
    this.cyl(r, r, w, 18, x, r, z, 0x1b1b1f, 'x');
    this.cyl(r * 0.56, r * 0.56, 0.04, 14, x + side * (w / 2), r, z, hub || 0xc9ced3, 'x');
    this.cyl(r * 0.18, r * 0.18, 0.06, 8, x + side * (w / 2 + 0.02), r, z, 0x6d7278, 'x');
  };

  VehicleKit.prototype.build = function (opts) {
    var mats = sharedVehicleMats();
    var root = new THREE.Group();
    var lists = [[this.body, mats.body], [this.glass, mats.glass], [this.lamps, mats.lamp]];
    for (var i = 0; i < lists.length; i++) {
      if (!lists[i][0].length) continue;
      var merged = mergeGeometries(lists[i][0], false);
      for (var j = 0; j < lists[i][0].length; j++) lists[i][0][j].dispose();
      if (!merged) continue;
      merged.computeBoundingSphere();
      root.add(new THREE.Mesh(merged, lists[i][1]));
    }
    root.userData = { tails: this.tails, speed: opts.speed, shadow: opts.shadow };
    return root;
  };

  var VEHICLE_BUILDERS = {
    bus: function () {
      var k = new VehicleKit();
      var yellow = 0xf5b72c;
      k.wheel(-1.06, 2.4, 0.52, 0.38);
      k.wheel(1.06, 2.4, 0.52, 0.38);
      k.wheel(-1.06, -2.5, 0.52, 0.38);
      k.wheel(1.06, -2.5, 0.52, 0.38);
      k.box(2.3, 2.2, 7.6, 0, 1.62, 0, yellow, 0.2);
      k.box(2.12, 0.14, 7.3, 0, 2.76, 0, 0xe9a722, 0.06);
      k.box(2.34, 0.09, 7.42, 0, 1.24, 0, 0x26262a);
      k.box(2.34, 0.09, 7.42, 0, 1.02, 0, 0x26262a);
      k.box(2.36, 0.3, 0.16, 0, 0.72, 3.78, 0x2a2a2e, 0.05);
      k.box(2.36, 0.3, 0.16, 0, 0.72, -3.78, 0x2a2a2e, 0.05);
      k.glassBox(2.34, 0.72, 6.3, 0, 2.16, -0.35, 0.05);
      k.glassBox(1.9, 0.62, 0.08, 0, 2.12, 3.78, 0.04);
      k.glassBox(2.0, 0.9, 0.08, 0, 2.05, -3.79, 0.04);
      k.lamp(0.24, 0.32, 0.06, -0.86, 1.05, 3.79, 0xff3424, true);
      k.lamp(0.24, 0.32, 0.06, 0.86, 1.05, 3.79, 0xff3424, true);
      k.lamp(0.18, 0.13, 0.06, -0.78, 2.62, 3.78, 0xffb43a);
      k.lamp(0.18, 0.13, 0.06, 0.78, 2.62, 3.78, 0xffb43a);
      return k.build({ speed: 11, shadow: [2.8, 8.4] });
    },
    firetruck: function () {
      var k = new VehicleKit();
      var red = 0xd6262c;
      k.wheel(-1.0, -2.6, 0.5, 0.36);
      k.wheel(1.0, -2.6, 0.5, 0.36);
      k.wheel(-1.0, 1.4, 0.5, 0.36);
      k.wheel(1.0, 1.4, 0.5, 0.36);
      k.wheel(-1.0, 2.5, 0.5, 0.36);
      k.wheel(1.0, 2.5, 0.5, 0.36);
      k.box(2.0, 0.5, 7.0, 0, 0.75, -0.1, 0x2a2a2e);
      k.box(2.2, 1.75, 2.1, 0, 1.85, -2.6, red, 0.18);
      k.glassBox(1.9, 0.72, 0.08, 0, 2.25, -3.66, 0.04);
      k.glassBox(2.24, 0.62, 1.2, 0, 2.28, -2.75, 0.04);
      k.box(2.2, 1.62, 4.8, 0, 1.82, 0.95, red, 0.1);
      k.box(2.24, 0.75, 3.7, 0, 1.92, 1.0, 0xc4c9ce, 0.04);
      k.box(2.25, 0.12, 6.9, 0, 1.32, -0.2, 0xf4f1ea);
      k.box(2.26, 0.26, 0.2, 0, 0.75, 3.4, 0xb9bec4, 0.05);
      for (var s = -1; s <= 1; s += 2) k.box(0.08, 0.08, 5.6, s * 0.45, 2.78, 0.35, 0xd5d9de);
      for (var r = 0; r < 10; r++) k.box(0.9, 0.05, 0.06, 0, 2.78, -2.3 + r * 0.58, 0xd5d9de);
      k.lamp(1.2, 0.16, 0.34, 0, 2.8, -2.6, 0x4a86ff);
      k.lamp(0.22, 0.26, 0.06, -0.86, 1.15, 3.37, 0xff3424, true);
      k.lamp(0.22, 0.26, 0.06, 0.86, 1.15, 3.37, 0xff3424, true);
      return k.build({ speed: 12, shadow: [2.7, 7.8] });
    },
    icecream: function () {
      var k = new VehicleKit();
      k.wheel(-0.92, -1.6, 0.42, 0.3);
      k.wheel(0.92, -1.6, 0.42, 0.3);
      k.wheel(-0.92, 1.7, 0.42, 0.3);
      k.wheel(0.92, 1.7, 0.42, 0.3);
      k.box(2.0, 0.95, 4.6, 0, 0.88, 0, 0x8fdcc8, 0.18);
      k.box(2.0, 1.25, 4.6, 0, 1.92, 0, 0xfff3f5, 0.24);
      k.box(1.9, 0.12, 4.4, 0, 2.58, 0, 0xf49ac1, 0.05);
      k.cyl(0.34, 0.03, 0.85, 14, 0, 3.07, 0.6, 0xe0a95f);
      k.ball(0.36, 0, 3.55, 0.6, 0xf7a1c4);
      k.ball(0.28, 0, 3.92, 0.6, 0xfff1d0);
      k.ball(0.09, 0, 4.2, 0.6, 0xe0283a);
      k.glassBox(2.04, 0.62, 1.8, 0, 2.0, 0.4, 0.05);
      for (var a = 0; a < 5; a++) k.box(2.3, 0.06, 0.4, 0, 2.4, -0.4 + a * 0.4, a % 2 ? 0xfff6f0 : 0xf27fb0);
      k.glassBox(1.7, 0.62, 0.08, 0, 2.0, -2.31, 0.04);
      k.glassBox(1.5, 0.5, 0.08, 0, 2.02, 2.31, 0.04);
      k.lamp(0.2, 0.24, 0.06, -0.8, 0.95, 2.31, 0xff3424, true);
      k.lamp(0.2, 0.24, 0.06, 0.8, 0.95, 2.31, 0xff3424, true);
      return k.build({ speed: 9, shadow: [2.4, 5.2] });
    },
    tractor: function () {
      var k = new VehicleKit();
      var green = 0x3e9a4b;
      var hub = 0xf2c14e;
      k.wheel(-0.98, 0.8, 0.82, 0.48, hub);
      k.wheel(0.98, 0.8, 0.82, 0.48, hub);
      k.wheel(-0.8, -1.5, 0.46, 0.3, hub);
      k.wheel(0.8, -1.5, 0.46, 0.3, hub);
      k.box(0.8, 0.4, 3.2, 0, 0.62, -0.4, 0x2b2b2e);
      k.box(0.95, 0.85, 2.0, 0, 1.08, -1.05, green, 0.14);
      k.box(0.98, 0.1, 0.06, 0, 1.0, -2.06, 0x26262a);
      k.box(1.35, 0.6, 1.35, 0, 1.3, 0.75, green, 0.1);
      k.glassBox(1.18, 1.12, 1.18, 0, 2.18, 0.75, 0.04);
      for (var px = -1; px <= 1; px += 2) {
        for (var pz = -1; pz <= 1; pz += 2) k.box(0.08, 1.32, 0.08, px * 0.62, 2.22, 0.75 + pz * 0.62, 0x2b2b2e);
        k.box(0.52, 0.1, 1.7, px * 0.98, 1.72, 0.8, green, 0.04);
      }
      k.box(1.55, 0.12, 1.55, 0, 2.92, 0.75, 0xf2f2ee, 0.05);
      k.cyl(0.06, 0.06, 1.0, 8, 0.3, 1.95, -1.55, 0x2b2b2e);
      k.lamp(0.14, 0.14, 0.06, -0.6, 1.45, 1.43, 0xff3424, true);
      k.lamp(0.14, 0.14, 0.06, 0.6, 1.45, 1.43, 0xff3424, true);
      return k.build({ speed: 6, shadow: [2.4, 4.0] });
    },
    truck: function (paint) {
      var k = new VehicleKit();
      var cab = paint || 0xf08a3c;
      k.wheel(-1.0, -2.05, 0.48, 0.34);
      k.wheel(1.0, -2.05, 0.48, 0.34);
      k.wheel(-1.0, 1.75, 0.48, 0.34);
      k.wheel(1.0, 1.75, 0.48, 0.34);
      k.box(1.9, 0.45, 5.6, 0, 0.7, 0.2, 0x2a2a2e);
      k.box(2.1, 1.6, 1.7, 0, 1.45, -2.15, cab, 0.2);
      k.glassBox(1.84, 0.62, 0.08, 0, 1.78, -3.0, 0.04);
      k.glassBox(2.14, 0.55, 0.9, 0, 1.8, -2.25, 0.04);
      k.box(2.3, 2.4, 4.4, 0, 2.05, 0.75, 0xf4f1ea, 0.07);
      k.box(2.34, 0.36, 4.2, 0, 1.62, 0.75, cab, 0.03);
      k.box(0.04, 2.2, 0.03, 0, 2.05, 2.96, 0x9a9da2);
      k.box(2.2, 0.32, 0.03, 0, 1.62, 2.965, cab);
      k.box(0.06, 0.5, 0.05, -0.18, 1.95, 2.98, 0x9a9da2);
      k.box(0.06, 0.5, 0.05, 0.18, 1.95, 2.98, 0x9a9da2);
      k.box(2.32, 0.24, 0.18, 0, 0.72, 2.98, 0x2a2a2e, 0.05);
      k.lamp(0.22, 0.24, 0.06, -0.92, 0.74, 3.07, 0xff3424, true);
      k.lamp(0.22, 0.24, 0.06, 0.92, 0.74, 3.07, 0xff3424, true);
      return k.build({ speed: 12, shadow: [2.7, 6.4] });
    },
    camper: function (paint) {
      var k = new VehicleKit();
      var low = paint || 0x3cb6b0;
      k.wheel(-0.9, -1.4, 0.42, 0.3);
      k.wheel(0.9, -1.4, 0.42, 0.3);
      k.wheel(-0.9, 1.5, 0.42, 0.3);
      k.wheel(0.9, 1.5, 0.42, 0.3);
      k.box(1.95, 1.05, 4.3, 0, 0.95, 0, low, 0.32);
      k.box(1.95, 0.95, 4.3, 0, 1.9, 0, 0xf6efdc, 0.34);
      k.box(1.5, 0.14, 2.3, 0, 2.42, 0.3, low, 0.06);
      k.glassBox(1.99, 0.5, 3.0, 0, 1.95, 0.25, 0.08);
      k.glassBox(1.62, 0.6, 0.08, 0, 1.86, -2.16, 0.06);
      k.glassBox(1.5, 0.45, 0.08, 0, 2.0, 2.16, 0.06);
      k.cyl(0.36, 0.36, 0.22, 16, 0, 1.18, 2.24, 0x1b1b1f, 'z');
      k.cyl(0.2, 0.2, 0.24, 12, 0, 1.18, 2.25, 0xf6efdc, 'z');
      k.lamp(0.18, 0.26, 0.06, -0.78, 1.0, 2.17, 0xff3424, true);
      k.lamp(0.18, 0.26, 0.06, 0.78, 1.0, 2.17, 0xff3424, true);
      return k.build({ speed: 10, shadow: [2.4, 4.9] });
    }
  };

  var CAMPER_PAINT = [0x3cb6b0, 0xf08a3c, 0x5a8fd6, 0xe76f86];
  var TRUCK_PAINT = [0xf08a3c, 0x45a5e0, 0x6fbf5e, 0xd94a4a];
  var builtVehicles = {};
  function vehicleTemplate(kind) {
    if (models[kind] !== undefined) {
      /* a Kenney car in a random colour (sometimes its own) */
      var hex = Math.random() < 0.2 ? null : TRAFFIC_PAINT[Math.floor(Math.random() * TRAFFIC_PAINT.length)];
      return kenneyVariant(kind, hex);
    }
    var builder = VEHICLE_BUILDERS[kind];
    if (!builder) return null;
    var paints = kind === 'camper' ? CAMPER_PAINT : (kind === 'truck' ? TRUCK_PAINT : [0]);
    var pi = Math.floor(Math.random() * paints.length);
    var key = kind + ':' + pi;
    if (!builtVehicles[key]) builtVehicles[key] = builder(paints[pi] || undefined);
    return builtVehicles[key];
  }

  var TRAFFIC_KINDS = ['sedan', 'suv', 'van', 'bus', 'firetruck', 'icecream', 'tractor', 'truck', 'camper'];
  var TRAFFIC_WEIGHTS = [3, 3, 2, 1.2, 1, 1.2, 0.8, 1.2, 1.4];
  function pickTrafficKind() {
    var sum = 0, i;
    for (i = 0; i < TRAFFIC_WEIGHTS.length; i++) sum += TRAFFIC_WEIGHTS[i];
    var r = Math.random() * sum;
    for (i = 0; i < TRAFFIC_KINDS.length; i++) {
      r -= TRAFFIC_WEIGHTS[i];
      if (r <= 0) return TRAFFIC_KINDS[i];
    }
    return 'sedan';
  }

  /* ------------------------------------------------------- player vehicles
     The child drives the red up! or the ice-cream van from the traffic.
     Now and then a floating bubble on the road shows the other vehicle;
     driving through it transforms the car (missing it is fine, another one
     comes along). A round button in the top corner switches directly. The
     current vehicle is remembered on this machine. `tails` and `heads` place the
     taillight glows and headlight spots for each body (before `size`). The
     van is tall, so it is drawn a little smaller and the chase camera rises
     by `camLift` to keep the road ahead in view. */
  var VEHICLE_KEY = 'magichand.carVehicle';
  var PLAYER_VEHICLES = {
    car: { model: 'vw-up', color: 'red', size: 1, camLift: 0, tails: [0.57, 0.63, 1.82], heads: [0.55, 0.75, -1.5] },
    icecream: { model: 'icecream', color: 'pink', size: 0.84, camLift: 0.6, tails: [0.8, 0.95, 2.38], heads: [0.7, 0.95, -2.35] }
  };
  var PLAYER_ORDER = ['car', 'icecream'];
  function storedVehicle() {
    var v = U.storage.get(VEHICLE_KEY, 'car');
    return PLAYER_VEHICLES[v] ? v : 'car';
  }
  var playerIcecream = null;
  function playerIcecreamModel() {
    if (!playerIcecream) playerIcecream = VEHICLE_BUILDERS.icecream();
    return playerIcecream;
  }

  /* Road distance (world units) before the first bubble and between bubbles. */
  var TUNE_BUBBLE = { first: 90, gap: [200, 300], calmGap: [260, 360] };
  /* Big and high enough to show over the ice-cream van's cone. */
  var BUBBLE_SIZE = 3.4;
  var BUBBLE_Y = 2.3;

  var bubbleTextures = {};
  function bubbleTexture(id) {
    if (bubbleTextures[id]) return bubbleTextures[id];
    bubbleTextures[id] = canvasTexture(256, 256, function (g) {
      var c = 128, r = 116;
      var fill = g.createRadialGradient(c - 30, c - 34, 10, c, c, r);
      fill.addColorStop(0, 'rgba(255,255,255,0.55)');
      fill.addColorStop(0.55, id === 'icecream' ? 'rgba(255,190,220,0.28)' : 'rgba(255,170,150,0.26)');
      fill.addColorStop(1, 'rgba(170,220,255,0.42)');
      g.fillStyle = fill;
      g.beginPath(); g.arc(c, c, r, 0, Math.PI * 2); g.fill();
      g.lineWidth = 6;
      g.strokeStyle = 'rgba(255,255,255,0.8)';
      g.beginPath(); g.arc(c, c, r - 3, 0, Math.PI * 2); g.stroke();
      g.save();
      g.translate(c, c + (id === 'icecream' ? 22 : 8));
      if (id === 'icecream') drawIcecreamIcon(g, 150);
      else drawCarIcon(g, 150);
      g.restore();
      /* shine */
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.beginPath(); g.ellipse(c - 52, c - 60, 24, 12, -0.7, 0, Math.PI * 2); g.fill();
    }, 1, 1);
    return bubbleTextures[id];
  }

  /* ------------------------------------------------------------------ game */
  function Car3D(app) {
    this.app = app;
    this.calm3d = !!(app && app.settings && app.settings.visual === 'calm');
    this.holdStyle = 'pedal';
    this.keepLit = true;
    this.is3D = true;
    this.vehicle = storedVehicle();
    this.model = PLAYER_VEHICLES[this.vehicle].model;
    this.color = PLAYER_VEHICLES[this.vehicle].color;
    this.swapT = 0;
    this.bubble = null;
    this.bubbleIn = TUNE_BUBBLE.first;
    this.carU = 0.5;
    this.throttle = 0;
    this.speed = 0;
    this.speedBase = 40;
    this.dist = 0;
    this.starsLit = 0;
    this.skyGlow = 0;
    this.cycle = 0;
    this.cycleT = 0;
    this.combo = 0;
    this.comboT = 0;
    this.honk = 0; this.lastHonk = -9;
    this.bump = 0;
    this.slow = 0;
    this.grace = 0;
    this.spin = 0;
    this.engine = 0;
    this.obstacles = [];
    this.spawnIn = 45;
    this.glowT = 0;
    this.friends = [{ kind: 'fox' }, { kind: 'owl' }, { kind: 'sheep' }];
    this.cheer = 0;
    this.starFly = null;
    this.completedPat = 0;
    this.completed = false;

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, stencil: false, powerPreference: 'high-performance' });
    } catch (e) {
      renderer = null;
    }
    if (!renderer) return;
    this.renderer = renderer;
    /* The scene is blitted into the 2D play window, so render below CSS size
       and let drawImage do the upscale. Fill rate is the main cost. */
    this.renderScale = 1;
    this.minRenderScale = 0.55;
    this.maxRenderScale = 1;
    this._lastDrawAt = 0;
    this._fpsSum = 0;
    this._fpsCount = 0;
    renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = false;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 0.82;
    renderer.outputColorSpace = THREE.SRGBColorSpace;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x02030a);
    this.scene.fog = new THREE.FogExp2(0x04070d, 0.016);
    this.camera = new THREE.PerspectiveCamera(58, 1.6, 0.1, 520);
    this.camera.position.set(0, 2.8, 8);
    this.camera.lookAt(0, 1.05, -10);

    this.carGroup = new THREE.Group();
    this.carGroup.position.set(0, 0, 0);
    this.scene.add(this.carGroup);
    this.playerHolder = new THREE.Group();
    this.carGroup.add(this.playerHolder);

    this.buildStatic();
    activePlayerHost = this;
    this.showVehicle();
    window.MG.Car3DInfo = { three: THREE_VERSION, models: models, failed: failed };

    MG.BaseGame.call(this, app);
    this.id = 'car';
    this.title = 'Magic Car';
  }

  Car3D.prototype = Object.create(MG.BaseGame.prototype);
  Car3D.prototype.constructor = Car3D;

  /* --------------------------------------------------------------- scenery
     Every roadside prop is an InstancedMesh "treadmill": one draw call per
     part however many copies are on screen. Items slide toward the camera
     and are re-rolled (side, distance, size, colour) when they pass it. */

  var ROAD_TILE = 320 / 22;

  function roadTextureHQ(maxAniso) {
    var t = canvasTexture(512, 2048, function (g, w, h) {
      g.fillStyle = '#15181f';
      g.fillRect(0, 0, w, h);
      var i;
      /* coarse aggregate in two sizes */
      for (i = 0; i < 14000; i++) {
        var a = Math.random() * 0.14;
        g.fillStyle = (i % 3 ? 'rgba(255,245,228,' : 'rgba(0,0,0,') + a.toFixed(3) + ')';
        var s = Math.random() < 0.85 ? 1 : 2;
        g.fillRect(Math.random() * w, Math.random() * h, s, s);
      }
      /* soft darker patches of newer tarmac */
      for (i = 0; i < 7; i++) {
        var px = Math.random() * w, py = Math.random() * h, pr = 40 + Math.random() * 90;
        var rg = g.createRadialGradient(px, py, 0, px, py, pr);
        rg.addColorStop(0, 'rgba(6,8,12,0.22)');
        rg.addColorStop(1, 'rgba(6,8,12,0)');
        g.fillStyle = rg;
        g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
      }
      /* tyre-polished bands in each lane */
      var lanes = [w / 6, w / 2, (w * 5) / 6];
      for (i = 0; i < lanes.length; i++) {
        for (var side = -1; side <= 1; side += 2) {
          var cx = lanes[i] + side * w * 0.055;
          var band = g.createLinearGradient(cx - 14, 0, cx + 14, 0);
          band.addColorStop(0, 'rgba(150,170,200,0)');
          band.addColorStop(0.5, 'rgba(150,170,200,0.05)');
          band.addColorStop(1, 'rgba(150,170,200,0)');
          g.fillStyle = band;
          g.fillRect(cx - 14, 0, 28, h);
        }
      }
      /* a sealed crack or two */
      g.strokeStyle = 'rgba(4,5,8,0.5)';
      g.lineWidth = 1.5;
      for (i = 0; i < 3; i++) {
        var x = Math.random() * w, y = Math.random() * h;
        g.beginPath();
        g.moveTo(x, y);
        for (var c = 0; c < 6; c++) {
          x += (Math.random() - 0.5) * 30;
          y += 12 + Math.random() * 18;
          g.lineTo(x, y);
        }
        g.stroke();
      }
      /* edge lines, slightly worn */
      g.fillStyle = 'rgba(226,212,182,0.62)';
      g.fillRect(12, 0, 6, h);
      g.fillRect(w - 18, 0, 6, h);
      g.fillStyle = 'rgba(21,24,31,0.35)';
      for (i = 0; i < 160; i++) {
        g.fillRect(12 + Math.random() * 6, Math.random() * h, 2, 2);
        g.fillRect(w - 18 + Math.random() * 6, Math.random() * h, 2, 2);
      }
      /* dashed lane boundaries */
      g.fillStyle = 'rgba(236,229,210,0.6)';
      for (var y2 = 0; y2 < h; y2 += 600) {
        g.fillRect(w / 3 - 4, y2, 8, 360);
        g.fillRect((w * 2) / 3 - 4, y2, 8, 360);
      }
    }, 1, 22);
    t.anisotropy = maxAniso || 8;
    return t;
  }

  function groundTextureHQ() {
    return canvasTexture(512, 512, function (g, w, h) {
      g.fillStyle = '#08120c';
      g.fillRect(0, 0, w, h);
      var i;
      for (i = 0; i < 26; i++) {
        var px = Math.random() * w, py = Math.random() * h, pr = 30 + Math.random() * 80;
        var rg = g.createRadialGradient(px, py, 0, px, py, pr);
        var tone = i % 3 ? 'rgba(18,40,24,' : 'rgba(30,34,18,';
        rg.addColorStop(0, tone + '0.5)');
        rg.addColorStop(1, tone + '0)');
        g.fillStyle = rg;
        /* wrap so the tile has no seams */
        for (var ox = -w; ox <= w; ox += w) {
          for (var oy = -h; oy <= h; oy += h) g.fillRect(px - pr + ox, py - pr + oy, pr * 2, pr * 2);
        }
      }
      g.lineWidth = 1;
      for (i = 0; i < 5200; i++) {
        var a = 0.04 + Math.random() * 0.14;
        g.strokeStyle = (i % 4 ? 'rgba(12,30,18,' : 'rgba(82,124,88,') + a.toFixed(3) + ')';
        var x = Math.random() * w;
        var y = Math.random() * h;
        g.beginPath();
        g.moveTo(x, y);
        g.lineTo(x + (Math.random() - 0.5) * 3, y - 2 - Math.random() * 6);
        g.stroke();
      }
    }, 60, 60);
  }

  /* long, thin wisps lit from above by the moon */
  function cloudTexture() {
    return canvasTexture(512, 128, function (g, w, h) {
      for (var i = 0; i < 26; i++) {
        var x = w * (0.12 + Math.random() * 0.76);
        var y = h * (0.5 + (Math.random() - 0.5) * 0.28);
        var r = h * (0.16 + Math.random() * 0.2);
        var edge = 1 - Math.abs(x / w - 0.5) * 1.6;
        g.save();
        g.translate(x, y);
        g.scale(2.6, 0.55);
        var rg = g.createRadialGradient(0, -r * 0.25, 0, 0, 0, r);
        rg.addColorStop(0, 'rgba(176,190,222,' + (0.2 * edge).toFixed(3) + ')');
        rg.addColorStop(0.55, 'rgba(120,136,176,' + (0.1 * edge).toFixed(3) + ')');
        rg.addColorStop(1, 'rgba(120,136,176,0)');
        g.fillStyle = rg;
        g.fillRect(-r, -r, r * 2, r * 2);
        g.restore();
      }
    }, 1, 1);
  }

  /* A row of instanced parts that share one transform per item. */
  function Prop(scene, parts, count, span, roll) {
    this.meshes = [];
    for (var i = 0; i < parts.length; i++) {
      var m = new THREE.InstancedMesh(parts[i].geo, parts[i].mat, count);
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      m.frustumCulled = false;
      m.userData.tint = parts[i].tint || null;
      scene.add(m);
      this.meshes.push(m);
    }
    this.span = span;
    this.roll = roll;
    this.items = [];
    for (var k = 0; k < count; k++) {
      var item = { x: 0, y: 0, z: -(k / count) * span + 22 - Math.random() * (span / count), s: 1, sy: 1, ry: 0 };
      roll(item, k);
      this.items.push(item);
      this.tint(k);
    }
    this.place();
  }

  Prop.prototype.tint = function (k) {
    var item = this.items[k];
    for (var i = 0; i < this.meshes.length; i++) {
      var m = this.meshes[i];
      var fn = m.userData.tint;
      if (!fn) continue;
      m.setColorAt(k, fn(item, Prop.tmpColor));
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  };

  Prop.tmpColor = new THREE.Color();
  Prop.dummy = new THREE.Object3D();

  Prop.prototype.place = function () {
    var d = Prop.dummy;
    for (var k = 0; k < this.items.length; k++) {
      var it = this.items[k];
      d.position.set(it.x, it.y, it.z);
      d.rotation.set(0, it.ry, 0);
      d.scale.set(it.s, it.s * it.sy, it.s);
      d.updateMatrix();
      for (var i = 0; i < this.meshes.length; i++) this.meshes[i].setMatrixAt(k, d.matrix);
    }
    for (var j = 0; j < this.meshes.length; j++) this.meshes[j].instanceMatrix.needsUpdate = true;
  };

  Prop.prototype.advance = function (step) {
    for (var k = 0; k < this.items.length; k++) {
      var it = this.items[k];
      it.z += step;
      if (it.z > 22) {
        it.z -= this.span;
        this.roll(it, k);
        this.tint(k);
      }
    }
    this.place();
  };

  function side() { return Math.random() < 0.5 ? -1 : 1; }

  Car3D.prototype.buildProps = function (maxAniso) {
    var scene = this.scene;
    var props = this.props = [];
    var calm = this.calm3d;

    /* leafy trees: a flat-shaded canopy of three blobs */
    var lTrunk = new THREE.CylinderGeometry(0.13, 0.22, 2.3, 6);
    lTrunk.translate(0, 1.15, 0);
    var blobs = [[0, 3.0, 0, 1.35], [0.75, 2.55, 0.3, 0.95], [-0.62, 2.65, -0.25, 1.0], [0.1, 3.7, 0.15, 0.85]];
    var canopyParts = blobs.map(function (b) {
      var g = new THREE.IcosahedronGeometry(b[3], 1);
      g.translate(b[0], b[1], b[2]);
      return g;
    });
    var canopy = mergeGeometries(canopyParts, false);
    canopyParts.forEach(function (g) { g.dispose(); });
    var leafy = ['#16391f', '#1d4426', '#24401c', '#2f4a1f', '#17352a', '#3a4a1c'];
    props.push(new Prop(scene, [
      { geo: lTrunk, mat: new THREE.MeshLambertMaterial({ color: 0x33261a }) },
      {
        geo: canopy,
        mat: new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
        tint: function (it, c) { return c.set(leafy[it.c % leafy.length]); }
      }
    ], 26, 320, function (it) {
      it.x = side() * (9 + Math.random() * 13);
      it.s = 0.75 + Math.random() * 0.6;
      it.ry = Math.random() * Math.PI * 2;
      it.c = Math.floor(Math.random() * 6);
    }));

    /* bushes along the verge, just outside the guardrail */
    var bush = new THREE.IcosahedronGeometry(0.7, 1);
    bush.scale(1.25, 0.72, 1);
    bush.translate(0, 0.32, 0);
    var bushTones = ['#143220', '#1a3a1e', '#22401f', '#183427'];
    props.push(new Prop(scene, [{
      geo: bush,
      mat: new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
      tint: function (it, c) { return c.set(bushTones[it.c]); }
    }], 40, 320, function (it) {
      it.x = side() * (7.3 + Math.random() * 2.6);
      it.s = 0.6 + Math.random() * 0.75;
      it.sy = 0.8 + Math.random() * 0.5;
      it.ry = Math.random() * Math.PI * 2;
      it.c = Math.floor(Math.random() * 4);
    }));

    /* rocks */
    var rock = new THREE.DodecahedronGeometry(0.5, 0);
    rock.scale(1.3, 0.7, 1);
    rock.translate(0, 0.18, 0);
    props.push(new Prop(scene, [{
      geo: rock,
      mat: new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
      tint: function (it, c) { return c.setRGB(0.16 + it.c * 0.05, 0.17 + it.c * 0.05, 0.18 + it.c * 0.05, THREE.SRGBColorSpace); }
    }], 18, 320, function (it) {
      it.x = side() * (7.6 + Math.random() * 9);
      it.s = 0.5 + Math.random() * 0.9;
      it.ry = Math.random() * Math.PI * 2;
      it.c = Math.floor(Math.random() * 4);
    }));

    /* cottages with warm lit windows, set back from the road */
    var walls = new THREE.BoxGeometry(4, 2.8, 5);
    walls.translate(0, 1.4, 0);
    var roofShape = new THREE.Shape();
    roofShape.moveTo(-2.45, 0);
    roofShape.lineTo(2.45, 0);
    roofShape.lineTo(0, 1.9);
    roofShape.closePath();
    var roof = new THREE.ExtrudeGeometry(roofShape, { depth: 5.5, bevelEnabled: false });
    roof.translate(0, 2.8, -2.75);
    var chimney = new THREE.BoxGeometry(0.5, 1.4, 0.5);
    chimney.translate(1.1, 4.0, -1.2);
    var roofAll = mergeGeometries([roof.index ? roof.toNonIndexed() : roof, chimney.toNonIndexed()], false);
    var winParts = [];
    [[2.01, 1.5, -1.2], [2.01, 1.5, 1.2], [-2.01, 1.5, -1.2], [-2.01, 1.5, 1.2]].forEach(function (p) {
      var g = new THREE.BoxGeometry(0.06, 0.8, 0.9);
      g.translate(p[0], p[1], p[2]);
      winParts.push(g);
    });
    [[-1.0, 1.55, 2.51], [1.0, 1.55, 2.51], [-1.0, 1.55, -2.51], [1.0, 1.55, -2.51]].forEach(function (p) {
      var g = new THREE.BoxGeometry(0.8, 0.75, 0.06);
      g.translate(p[0], p[1], p[2]);
      winParts.push(g);
    });
    var windows = mergeGeometries(winParts, false);
    winParts.forEach(function (g) { g.dispose(); });
    var wallTones = ['#e8dcc4', '#d8c3a0', '#b85c3c', '#e9e4d8', '#c9a46a', '#8fa3b8'];
    var roofTones = ['#5a2a22', '#3a3f4a', '#4a3226', '#2f3a33'];
    props.push(new Prop(scene, [
      {
        geo: walls,
        mat: new THREE.MeshLambertMaterial({ color: 0xffffff }),
        tint: function (it, c) { return c.set(wallTones[it.c % wallTones.length]); }
      },
      {
        geo: roofAll,
        mat: new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
        tint: function (it, c) { return c.set(roofTones[it.c % roofTones.length]); }
      },
      {
        geo: windows,
        mat: new THREE.MeshBasicMaterial({ color: 0xffffff }),
        tint: function (it, c) { return c.setRGB(1, 0.72 + it.w * 0.12, 0.38 + it.w * 0.12, THREE.SRGBColorSpace).multiplyScalar(0.7 + it.w * 0.3); }
      }
    ], calm ? 6 : 10, 320, function (it) {
      it.x = side() * (24 + Math.random() * 20);
      it.s = 0.9 + Math.random() * 0.35;
      it.ry = (Math.random() - 0.5) * 0.8 + (Math.random() < 0.5 ? 0 : Math.PI / 2);
      it.c = Math.floor(Math.random() * 12);
      it.w = Math.random();
    }));

    /* cat's-eye studs on the lane lines */
    var stud = new THREE.BoxGeometry(0.1, 0.03, 0.07);
    stud.translate(0, 0.025, 0);
    var studProp = new Prop(scene, [{ geo: stud, mat: new THREE.MeshBasicMaterial({ color: 0xe8d6a6 }) }], 64, 320, function (it, k) {
      it.x = (k % 2 ? 1 : -1) * 1.567;
    });
    /* evenly spaced in pairs */
    for (var si = 0; si < studProp.items.length; si++) studProp.items[si].z = 22 - Math.floor(si / 2) * 10;
    studProp.place();
    props.push(studProp);

    /* fireflies drifting over the verges (slow, gentle glow) */
    var ffCount = calm ? 24 : 48;
    var ffPos = new Float32Array(ffCount * 3);
    this.fireflies = [];
    for (var f = 0; f < ffCount; f++) {
      this.fireflies.push({
        x: side() * (7.5 + Math.random() * 8), y: 0.5 + Math.random() * 1.8,
        z: 10 - Math.random() * 120, ph: Math.random() * Math.PI * 2
      });
    }
    var ffGeo = new THREE.BufferGeometry();
    ffGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
    this.ffPoints = new THREE.Points(ffGeo, new THREE.PointsMaterial({
      color: 0xd9ff8f, size: 0.22, map: glowTexture('rgba(255,255,220,1)', 'rgba(210,255,140,0.4)'),
      transparent: true, opacity: 0.8, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    this.ffPoints.frustumCulled = false;
    scene.add(this.ffPoints);

    /* moonlit clouds, drifting very slowly */
    var cTex = cloudTexture();
    this.clouds = [];
    for (var cl = 0; cl < 3; cl++) {
      var cs = new THREE.Sprite(new THREE.SpriteMaterial({ map: cTex, transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
      cs.position.set(-130 + cl * 110 + Math.random() * 30, 52 + Math.random() * 24, -250 - Math.random() * 40);
      cs.scale.set(130 + Math.random() * 60, 24 + Math.random() * 10, 1);
      scene.add(cs);
      this.clouds.push(cs);
    }

    /* a far village: warm window lights along the horizon */
    var vCount = 90;
    var vPos = [];
    for (var v = 0; v < vCount; v++) {
      var cluster = Math.floor(v / 15);
      vPos.push(-170 + cluster * 62 + (Math.random() - 0.5) * 26, 1.5 + Math.random() * 4.5, -205 - Math.random() * 10);
    }
    var vGeo = new THREE.BufferGeometry();
    vGeo.setAttribute('position', new THREE.Float32BufferAttribute(vPos, 3));
    scene.add(new THREE.Points(vGeo, new THREE.PointsMaterial({
      color: 0xffc777, size: 2.2, sizeAttenuation: false, transparent: true, opacity: 0.75,
      depthWrite: false, fog: false
    })));

    /* a nearer, bluer ridge in front of the far mountains */
    var ridge = new THREE.Mesh(
      new THREE.PlaneGeometry(620, 90),
      new THREE.MeshBasicMaterial({ map: ridgeTexture(), transparent: true, depthWrite: false, fog: false })
    );
    ridge.position.set(30, 14, -240);
    scene.add(ridge);
  };

  function ridgeTexture() {
    return canvasTexture(1024, 160, function (g, w, h) {
      g.fillStyle = '#081420';
      g.beginPath();
      g.moveTo(0, h);
      var x = 0;
      while (x <= w) {
        var y = h * 0.62 - Math.abs(Math.sin((x + 90) * 0.009)) * h * 0.28 - Math.sin(x * 0.031) * h * 0.05;
        g.lineTo(x, y);
        x += 8;
      }
      g.lineTo(w, h);
      g.closePath();
      g.fill();
      /* moonlit rim */
      g.globalCompositeOperation = 'source-atop';
      var rim = g.createLinearGradient(0, h * 0.25, 0, h * 0.7);
      rim.addColorStop(0, 'rgba(90,120,170,0.35)');
      rim.addColorStop(1, 'rgba(90,120,170,0)');
      g.fillStyle = rim;
      g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }, 1, 1);
  }

  Car3D.prototype.updateProps = function (dt, step) {
    if (!this.props) return;
    for (var i = 0; i < this.props.length; i++) this.props[i].advance(step);
    if (this.lampGlows && this.lampProp) {
      var ga = this.lampGlows.geometry.attributes.position.array;
      var li = this.lampProp.items;
      for (var l = 0; l < li.length; l++) {
        ga[l * 3] = li[l].x + (li[l].x < 0 ? 0.3 : -0.3);
        ga[l * 3 + 1] = 5.35;
        ga[l * 3 + 2] = li[l].z;
      }
      this.lampGlows.geometry.attributes.position.needsUpdate = true;
    }
    if (this.ffPoints) {
      var arr = this.ffPoints.geometry.attributes.position.array;
      for (var f = 0; f < this.fireflies.length; f++) {
        var ff = this.fireflies[f];
        ff.z += step;
        if (ff.z > 12) {
          ff.z -= 130;
          ff.x = side() * (7.5 + Math.random() * 8);
        }
        arr[f * 3] = ff.x + Math.sin(this.t * 0.6 + ff.ph) * 0.4;
        arr[f * 3 + 1] = ff.y + Math.sin(this.t * 0.9 + ff.ph * 1.7) * 0.25;
        arr[f * 3 + 2] = ff.z;
      }
      this.ffPoints.geometry.attributes.position.needsUpdate = true;
      this.ffPoints.material.opacity = 0.62 + 0.18 * Math.sin(this.t * 0.8);
    }
    if (this.clouds) {
      for (var c = 0; c < this.clouds.length; c++) {
        var cs = this.clouds[c];
        cs.position.x += dt * 0.6;
        if (cs.position.x > 200) cs.position.x -= 400;
      }
    }
  };


  /* The up! GLB arrived (it loads after the scene is built). */
  Car3D.prototype.attachPlayer = function () {
    if (!this.renderer) return;
    if (this.vehicle === 'car') this.showVehicle();
  };

  Car3D.prototype.mountPlayer = function (root) {
    while (this.playerHolder.children.length) this.playerHolder.remove(this.playerHolder.children[0]);
    this.playerHolder.add(root);
    this.playerModel = root;

    /* The up! model already carries its own VW roundel and up! nameplate.
       The ice-cream van is one merged mesh, so its wheels do not turn. */
    this.wheels = [];
    root.traverse(function (o) {
      if (o.children && o.children.length && /^Wheel_/i.test(o.name || '')) this.wheels.push(o);
    }.bind(this));
  };

  /* Put the chosen body in the player slot and move the lamps to fit it.
     Until the up! GLB has loaded, the red placeholder box stands in. */
  Car3D.prototype.showVehicle = function () {
    if (!this.renderer) return;
    var def = PLAYER_VEHICLES[this.vehicle] || PLAYER_VEHICLES.car;
    var root = this.vehicle === 'icecream' ? playerIcecreamModel() : (models.player || this.placeholder);
    if (root) this.mountPlayer(root);
    var i, side, k = def.size;
    this.playerHolder.scale.setScalar(k);
    for (i = 0; i < this.taillights.length; i++) {
      side = i === 0 ? -1 : 1;
      this.taillights[i].position.set(side * def.tails[0] * k, def.tails[1] * k, def.tails[2] * k);
    }
    for (i = 0; i < this.headlights.length; i++) {
      side = i === 0 ? -1 : 1;
      this.headlights[i].position.set(side * def.heads[0] * k, def.heads[1] * k, def.heads[2] * k);
    }
  };

  /* Transform the player's vehicle: it twirls once while growing in from
     70%, with a ring of soft sparkles. No flash. */
  Car3D.prototype.setVehicle = function (id) {
    if (!PLAYER_VEHICLES[id] || id === this.vehicle) return false;
    this.vehicle = id;
    this.model = PLAYER_VEHICLES[id].model;
    this.color = PLAYER_VEHICLES[id].color;
    U.storage.set(VEHICLE_KEY, id);
    this.showVehicle();
    this.swapT = 1;
    if (this.carGroup) {
      this.burst(this.carGroup.position.x, 1.6, 0, id === 'icecream' ? 0xffc2dc : 0xffd98a,
        this.calm3d ? 16 : 34, { spread: 3.5, up: [2, 6] });
    }
    MG.Audio.play('sparkle');
    MG.Audio.play('chime');
    return true;
  };

  /* The switch button: one round picture button in the outer top corner of
     the play window (away from the gas pedal), showing the vehicle a tap
     changes into. Touch-sized: at least 72 CSS px across. */
  Car3D.prototype.switchButton = function () {
    var p = this.inset;
    if (!p || p.w < 2) return null;
    var d = U.clamp(Math.min(p.w, p.h) * 0.16, 72, 124);
    var gap = d * 0.22;
    var right = !!(this.settings && this.settings.holdRequired && this.settings.swapSides);
    return {
      id: this.vehicle === 'icecream' ? 'car' : 'icecream',
      x: right ? p.x + p.w - gap - d / 2 : p.x + gap + d / 2,
      y: p.y + gap + d / 2,
      r: d / 2
    };
  };

  Car3D.prototype.onSwitchButton = function (x, y) {
    var b = this.switchButton();
    /* a little extra reach around the button */
    return !!b && U.dist(x, y, b.x, b.y) < b.r * 1.2;
  };

  Car3D.prototype.drawSwitchButton = function (ctx) {
    var b = this.switchButton();
    if (!b) return;
    /* fully clear when stopped, a little quieter while driving */
    var moving = this.speedBase ? U.clamp(this.speed / this.speedBase, 0, 1) : 0;
    var pulse = this.swapT > 0 ? 1 + 0.08 * Math.sin(this.swapT * Math.PI) : 1;
    var r = b.r * pulse;
    ctx.save();
    ctx.globalAlpha = 1 - 0.3 * moving;
    var fill = ctx.createRadialGradient(b.x - r * 0.3, b.y - r * 0.35, r * 0.1, b.x, b.y, r);
    fill.addColorStop(0, 'rgba(255,255,255,0.95)');
    fill.addColorStop(1, b.id === 'icecream' ? 'rgba(255,214,232,0.92)' : 'rgba(255,222,210,0.92)');
    ctx.fillStyle = fill;
    ctx.beginPath(); ctx.arc(b.x, b.y, r, 0, Math.PI * 2); ctx.fill();
    ctx.lineWidth = Math.max(3, r * 0.08);
    ctx.strokeStyle = '#ffc94a';
    ctx.beginPath(); ctx.arc(b.x, b.y, r - ctx.lineWidth / 2, 0, Math.PI * 2); ctx.stroke();
    ctx.translate(b.x, b.y + r * (b.id === 'icecream' ? 0.16 : 0.05));
    if (b.id === 'icecream') drawIcecreamIcon(ctx, r * 1.25);
    else drawCarIcon(ctx, r * 1.25);
    ctx.restore();
  };

  Car3D.prototype.exit = function () {
    if (this.playerModel && this.playerModel.parent) this.playerModel.parent.remove(this.playerModel);
    if (this.renderer) {
      try { this.renderer.dispose(); } catch (e) { /* ignore */ }
      try { if (this.renderer.forceContextLoss) this.renderer.forceContextLoss(); } catch (e) { /* ignore */ }
    }
    this.renderer = null;
    this.scene = null;
    if (activePlayerHost === this) activePlayerHost = null;
  };

  Car3D.prototype.buildStatic = function () {
    var self = this;
    var scene = this.scene;

    /* environment for car paint reflections */
    try {
      var pmrem = new THREE.PMREMGenerator(this.renderer);
      scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environmentIntensity = 0.45;
    } catch (e) { /* optional */ }

    var maxAniso = 8;
    try { maxAniso = Math.min(16, this.renderer.capabilities.getMaxAnisotropy() || 8); } catch (e) { /* default */ }

    var hemi = new THREE.HemisphereLight(0x8fa8d8, 0x0a120c, 0.34);
    scene.add(hemi);

    /* soft camera-side fill, so the car's rear panels keep their shape */
    var fill = new THREE.DirectionalLight(0x9fb6e8, 0.32);
    fill.position.set(-10, 12, 20);
    fill.target.position.set(0, 0.8, 0);
    scene.add(fill);
    scene.add(fill.target);
    this.fillLight = fill;

    var moon = new THREE.DirectionalLight(0x9fb8e8, 1.1);
    moon.position.set(25, 45, 25);
    moon.castShadow = false;
    scene.add(moon);
    scene.add(moon.target);
    moon.target.position.set(0, 0, -5);
    this.moonLight = moon;

    /* sky dome */
    var skyMat = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      uniforms: {
        top: { value: new THREE.Color(0x01020a) },
        bottom: { value: new THREE.Color(0x0d1828) },
        warm: { value: new THREE.Color(0x3a2018) }
      },
      vertexShader: [
        'varying vec3 vDir;',
        'void main(){ vDir = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vDir;',
        'uniform vec3 top; uniform vec3 bottom; uniform vec3 warm;',
        'void main(){',
        '  float h = clamp(vDir.y, -0.2, 1.0);',
        '  vec3 c = mix(bottom, top, smoothstep(-0.02, 0.72, h));',
        '  float horizon = exp(-abs(h) * 14.0);',
        '  c += warm * horizon * 0.55;',
        '  gl_FragColor = vec4(c, 1.0);',
        '}'
      ].join('\n')
    });
    var sky = new THREE.Mesh(new THREE.SphereGeometry(410, 32, 16), skyMat);
    sky.frustumCulled = false;
    /* drawn after the opaque scene, so only pixels nothing covers are shaded */
    sky.renderOrder = 2;
    scene.add(sky);
    this.sky = sky;

    /* stars */
    var starGeo = new THREE.BufferGeometry();
    var starPos = [];
    for (var i = 0; i < (this.calm3d ? 450 : 900); i++) {
      var a = Math.random() * Math.PI * 2;
      var e = Math.acos(Math.random() * 0.95);
      var r = 360;
      starPos.push(Math.cos(a) * Math.sin(e) * r, Math.cos(e) * r, Math.sin(a) * Math.sin(e) * r);
    }
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3));
    var starMat = new THREE.PointsMaterial({
      color: 0xdce8ff, size: 2.0, sizeAttenuation: false,
      transparent: true, opacity: 0.9, depthWrite: false, fog: false
    });
    var stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);
    this.stars = stars;

    /* moon sprite */
    var moonTex = moonTexture();
    var moonSprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: moonTex, transparent: true, depthWrite: false, fog: false
    }));
    moonSprite.position.set(20, 42, -120);
    moonSprite.scale.set(12, 12, 1);
    scene.add(moonSprite);

    /* a soft galactic band */
    var mw = new THREE.Sprite(new THREE.SpriteMaterial({
      map: milkyWayTexture(), transparent: true, opacity: 0.4,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    mw.position.set(-40, 92, -330);
    mw.scale.set(430, 130, 1);
    mw.material.rotation = 0.22;
    scene.add(mw);

    /* distant hills */
    var hillMat = new THREE.MeshLambertMaterial({ color: 0x0b1716 });
    for (var h = 0; h < 7; h++) {
      var hill = new THREE.Mesh(new THREE.ConeGeometry(45 + Math.random() * 30, 16 + Math.random() * 12, 7), hillMat);
      hill.position.set(-160 + h * 55, -2, -230 - Math.random() * 40);
      hill.scale.y = 1;
      scene.add(hill);
    }

    /* distant mountain silhouette */
    var mtn = new THREE.Mesh(
      new THREE.PlaneGeometry(560, 120),
      new THREE.MeshBasicMaterial({ map: mountainTexture(), transparent: true, depthWrite: false, fog: false })
    );
    mtn.position.set(0, 30, -300);
    scene.add(mtn);

    /* ground */
    var ground = new THREE.Mesh(
      new THREE.PlaneGeometry(520, 520),
      new THREE.MeshLambertMaterial({ map: groundTextureHQ() })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.set(0, -0.03, -120);
    ground.receiveShadow = true;
    /* after the road and verges, so the grass under them is depth-rejected */
    ground.renderOrder = 1;
    scene.add(ground);

    /* road */
    var road = new THREE.Mesh(
      new THREE.PlaneGeometry(9.4, 320),
      new THREE.MeshPhongMaterial({ map: roadTextureHQ(maxAniso), shininess: 45, specular: 0x2b3b4c })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.005, -140);
    road.receiveShadow = true;
    scene.add(road);
    this.road = road;

    /* soft shoulders */
    var shoulderMat = new THREE.MeshLambertMaterial({ color: 0x3b3a30 });
    for (var s = -1; s <= 1; s += 2) {
      var sh = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 320), shoulderMat);
      sh.rotation.x = -Math.PI / 2;
      sh.position.set(s * 5.8, 0.002, -140);
      sh.receiveShadow = true;
      scene.add(sh);
    }

    /* instanced roadside props: leafy trees, bushes, rocks, cottages,
       cat's-eyes, fireflies, clouds and a far village */
    this.buildProps(maxAniso);

    /* roadside trees and lamps */
    this.scenery = [];
    var trunkMat = new THREE.MeshLambertMaterial({ color: 0x2b2117 });
    var leafMat = new THREE.MeshLambertMaterial({ color: 0x123222 });
    var trunkGeo = new THREE.CylinderGeometry(0.12, 0.2, 1.4, 6);
    trunkGeo.translate(0, 0.7, 0);
    var foliageParts = [];
    for (var fc = 0; fc < 3; fc++) {
      var coneGeo = new THREE.ConeGeometry(1.25 - fc * 0.28, 2.2, 7);
      coneGeo.translate(0, 1.6 + fc * 1.25, 0);
      foliageParts.push(coneGeo);
    }
    var foliageGeo = mergeGeometries(foliageParts, false);
    for (var fd = 0; fd < foliageParts.length; fd++) foliageParts[fd].dispose();
    var treeCount = 44;
    this.treeTrunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeCount);
    this.treeTops = new THREE.InstancedMesh(foliageGeo, leafMat, treeCount);
    leafMat.color.set(0xffffff);
    var pineTones = ['#123222', '#0f2d22', '#163a26', '#1a3424', '#10291f'];
    for (var pt = 0; pt < treeCount; pt++) this.treeTops.setColorAt(pt, Prop.tmpColor.set(pineTones[pt % pineTones.length]));
    this.treeTrunks.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.treeTops.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.treeTrunks.castShadow = true;
    this.treeTops.castShadow = true;
    this.treeTrunks.frustumCulled = false;
    this.treeTops.frustumCulled = false;
    scene.add(this.treeTrunks);
    scene.add(this.treeTops);
    this.sceneryDummy = new THREE.Object3D();
    this.trees = [];
    for (var t = 0; t < treeCount; t++) {
      var tree = {
        x: (t % 2 ? 1 : -1) * (8.2 + Math.random() * 10),
        z: -((t / treeCount) * 300) - Math.random() * 4,
        scale: 0.75 + Math.random() * 0.7
      };
      this.trees.push(tree);
      this.placeTree(t);
    }
    var poleMat = new THREE.MeshLambertMaterial({ color: 0x30363c });
    var lampMat = new THREE.MeshBasicMaterial({ color: 0xffdda0 });
    var lampGlow = glowTexture('rgba(255,236,185,0.95)', 'rgba(255,190,90,0.35)');
    var lampPoolTex = glowTexture('rgba(255,225,170,0.4)', 'rgba(255,190,110,0.1)');
    /* street lamps: pole, lamp head, ground pool and glow, instanced so all
       eight cost four draw calls instead of thirty-two */
    var poleGeo = new THREE.CylinderGeometry(0.07, 0.1, 5.4, 6);
    poleGeo.translate(0, 2.7, 0);
    var armGeo = new THREE.BoxGeometry(0.62, 0.06, 0.08);
    armGeo.translate(0.3, 5.3, 0);
    var poleAll = mergeGeometries([poleGeo.toNonIndexed(), armGeo.toNonIndexed()], false);
    var headGeo = new THREE.BoxGeometry(0.55, 0.16, 0.24);
    headGeo.translate(0.28, 5.4, 0);
    var poolGeo = new THREE.PlaneGeometry(9, 9);
    poolGeo.rotateX(-Math.PI / 2);
    poolGeo.translate(0.3, 0.02, 0);
    var lampCount = 8;
    var lamps = new Prop(scene, [
      { geo: poleAll, mat: poleMat },
      { geo: headGeo, mat: lampMat },
      { geo: poolGeo, mat: new THREE.MeshBasicMaterial({ map: lampPoolTex, transparent: true, opacity: 0.16, blending: THREE.AdditiveBlending, depthWrite: false }) }
    ], lampCount, 320, function (it, k) {
      var sd = k % 2 ? 1 : -1;
      it.x = sd * 6.6;
      it.ry = sd < 0 ? 0 : Math.PI;
    });
    for (var l = 0; l < lampCount; l++) lamps.items[l].z = -18 - l * 40;
    lamps.place();
    this.props.push(lamps);
    this.lampProp = lamps;
    var glowGeo = new THREE.BufferGeometry();
    glowGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(lampCount * 3), 3));
    /* world size 2.1 at a 58 degree field of view */
    this.lampGlows = new THREE.Points(glowGeo, new THREE.PointsMaterial({
      map: lampGlow, size: 2.1 / Math.tan(THREE.MathUtils.degToRad(29)), sizeAttenuation: true,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    this.lampGlows.frustumCulled = false;
    scene.add(this.lampGlows);

    /* metal guardrail, a continuous edge that sells the speed */
    var railMat = new THREE.MeshPhongMaterial({ color: 0x737a80, shininess: 70, specular: 0x555a60 });
    var railGeo = new THREE.BoxGeometry(0.09, 0.3, 22);
    railGeo.translate(0, 0.62, 0);
    var postA = new THREE.BoxGeometry(0.12, 0.72, 0.14);
    postA.translate(0, 0.36, -8);
    var postB = new THREE.BoxGeometry(0.12, 0.72, 0.14);
    postB.translate(0, 0.36, 8);
    var postGeo = mergeGeometries([postA, postB], false);
    postA.dispose();
    postB.dispose();
    var reflGeo = new THREE.BoxGeometry(0.06, 0.12, 0.04);
    reflGeo.translate(0, 0.7, 0);
    this.railSegments = new THREE.InstancedMesh(railGeo, railMat, 32);
    this.railPosts = new THREE.InstancedMesh(postGeo, railMat, 32);
    this.railReflectors = new THREE.InstancedMesh(reflGeo, new THREE.MeshBasicMaterial({ color: 0xffdca0 }), 16);
    this.railSegments.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.railPosts.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.railReflectors.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.railSegments.castShadow = true;
    this.railPosts.castShadow = true;
    this.railSegments.frustumCulled = false;
    this.railPosts.frustumCulled = false;
    this.railReflectors.frustumCulled = false;
    scene.add(this.railSegments);
    scene.add(this.railPosts);
    scene.add(this.railReflectors);
    this.rails = [];
    var reflIndex = 0;
    for (var rs = -1; rs <= 1; rs += 2) {
      for (var ri = 0; ri < 16; ri++) {
        var railItem = {
          side: rs,
          z: -18 - ri * 24,
          refl: ri % 2 === 0 ? reflIndex++ : -1
        };
        this.rails.push(railItem);
        this.placeRail(this.rails.length - 1);
      }
    }

    /* player placeholder until the GLB arrives */
    var placeholder = new THREE.Mesh(
      new THREE.BoxGeometry(1.65, 1.25, 3.7),
      new THREE.MeshStandardMaterial({ color: 0xd01a12, roughness: 0.35, metalness: 0.4 })
    );
    placeholder.position.y = 0.625;
    placeholder.castShadow = true;
    placeholder.receiveShadow = true;
    this.playerHolder.add(placeholder);
    this.placeholder = placeholder;

    /* verge friends, billboards that move with the road */
    this.friendFlavours = ['fox', 'owl', 'rabbit', 'sheep'];
    this.friends = [];
    for (var fi = 0; fi < 8; fi++) {
      var flavour = this.friendFlavours[fi % 4];
      var fs = new THREE.Sprite(new THREE.SpriteMaterial({
        map: friendTexture(flavour), transparent: true, depthWrite: false, fog: false
      }));
      fs.position.set((fi % 2 ? 1 : -1) * (10.2 + Math.random() * 2), 0.8, -24 - fi * 36);
      fs.scale.set(1.05, 1.3, 1);
      fs.material.opacity = 0.88;
      scene.add(fs);
      this.friends.push({ sprite: fs, kind: flavour, ph: Math.random() * Math.PI * 2 });
      this.scenery.push({ obj: fs, kind: 'friend', ph: Math.random() * Math.PI * 2 });
    }

    /* headlight spots and glows */
    this.headlights = [];
    for (var hl = -1; hl <= 1; hl += 2) {
      var spot = new THREE.SpotLight(0xffe2b0, 150, 85, 0.4, 0.9, 1.3);
      spot.position.set(hl * 0.55, 0.75, -1.5);
      spot.target.position.set(hl * 0.4, 0.2, -45);
      this.carGroup.add(spot);
      this.carGroup.add(spot.target);
      this.headlights.push(spot);
    }

    /* taillight glows, facing the camera */
    this.taillights = [];
    for (var tl = -1; tl <= 1; tl += 2) {
      var ts = new THREE.Sprite(new THREE.SpriteMaterial({
        map: glowTexture('rgba(255,70,50,0.95)', 'rgba(255,30,20,0.35)'),
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
      }));
      ts.position.set(tl * 0.57, 0.63, 1.82);
      ts.scale.set(0.24, 0.38, 1);
      this.carGroup.add(ts);
      this.taillights.push(ts);
    }

    /* wet-road streaks under the tail lights */
    var reflTex = streakTexture();
    for (var rr = -1; rr <= 1; rr += 2) {
      var refl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.55, 8),
        new THREE.MeshBasicMaterial({
          map: reflTex, transparent: true, opacity: 0.22,
          blending: THREE.AdditiveBlending, depthWrite: false
        })
      );
      refl.rotation.x = -Math.PI / 2;
      refl.position.set(rr * 0.62, 0.02, 4.2);
      this.carGroup.add(refl);
    }

    /* warm pool the headlights throw down the road */
    var poolTex = glowTexture('rgba(255,236,190,0.55)', 'rgba(255,222,160,0.1)');
    var pool = new THREE.Mesh(
      new THREE.PlaneGeometry(11, 30),
      new THREE.MeshBasicMaterial({ map: poolTex, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(0, 0.03, -16);
    this.carGroup.add(pool);
    this.lightPool = pool;

    /* sky picture */
    this.sparkTex = glowTexture('rgba(255,242,208,1)', 'rgba(255,180,80,0.35)');
    this.blobTex = blobTexture();
    /* shared by every crash star and traffic vehicle, so a crash or a new
       car never builds a texture or material mid-drive */
    this.flyTex = glowTexture('rgba(255,246,210,1)', 'rgba(255,210,130,0.5)');
    this.shadowGeo = new THREE.PlaneGeometry(1, 1);
    this.shadowGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, opacity: 0.55, depthWrite: false });
    this.tailMat = new THREE.SpriteMaterial({
      map: glowTexture('rgba(255,80,60,0.95)', 'rgba(255,30,20,0.3)'),
      transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending
    });
    var carShadow = new THREE.Mesh(
      new THREE.PlaneGeometry(2.5, 4.6),
      new THREE.MeshBasicMaterial({ map: this.blobTex, transparent: true, opacity: 0.6, depthWrite: false })
    );
    carShadow.rotation.x = -Math.PI / 2;
    carShadow.position.y = 0.012;
    this.carGroup.add(carShadow);
    this.buildSkyPicture();
  };

  Car3D.prototype.placeTree = function (index) {
    var tree = this.trees[index];
    var d = this.sceneryDummy;
    d.position.set(tree.x, 0, tree.z);
    d.rotation.set(0, 0, 0);
    d.scale.setScalar(tree.scale);
    d.updateMatrix();
    this.treeTrunks.setMatrixAt(index, d.matrix);
    this.treeTops.setMatrixAt(index, d.matrix);
    this.treeTrunks.instanceMatrix.needsUpdate = true;
    this.treeTops.instanceMatrix.needsUpdate = true;
  };

  Car3D.prototype.placeRail = function (index) {
    var rail = this.rails[index];
    var d = this.sceneryDummy;
    d.position.set(rail.side * 6.35, 0, rail.z);
    d.rotation.set(0, 0, 0);
    d.scale.set(1, 1, 1);
    d.updateMatrix();
    this.railSegments.setMatrixAt(index, d.matrix);
    this.railPosts.setMatrixAt(index, d.matrix);
    if (rail.refl >= 0) {
      d.position.set(rail.side * 6.27, 0, rail.z);
      d.updateMatrix();
      this.railReflectors.setMatrixAt(rail.refl, d.matrix);
      this.railReflectors.instanceMatrix.needsUpdate = true;
    }
    this.railSegments.instanceMatrix.needsUpdate = true;
    this.railPosts.instanceMatrix.needsUpdate = true;
  };

  Car3D.prototype.buildSkyPicture = function () {
    var group = new THREE.Group();
    group.position.set(0, 0, -210);
    this.scene.add(group);
    this.skyGroup = group;
    this.skyStars = [];
    var starTex = glowTexture('rgba(255,245,210,1)', 'rgba(255,200,120,0.4)');
    for (var i = 0; i < 6; i++) {
      var sp = new THREE.Sprite(new THREE.SpriteMaterial({
        map: starTex, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending, opacity: 0.18, fog: false
      }));
      sp.position.set(0, 0, 0);
      sp.scale.set(2.2, 2.2, 1);
      group.add(sp);
      this.skyStars.push(sp);
    }
    var lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(36), 3));
    this.skyLine = new THREE.LineSegments(lineGeo, new THREE.LineBasicMaterial({
      color: 0x8fb8ff, transparent: true, opacity: 0.18, depthWrite: false, fog: false
    }));
    group.add(this.skyLine);
    this.updateSkyPattern();
  };

  Car3D.prototype.updateSkyPattern = function () {
    if (!this.skyStars || !this.skyStars.length) return;
    var pts = SKY_PATTERNS[this.cycle % SKY_PATTERNS.length];
    var line = [];
    for (var i = 0; i < pts.length; i++) {
      this.skyStars[i].position.set(pts[i][0], pts[i][1], 0);
      var b = pts[(i + 1) % pts.length];
      line.push(pts[i][0], pts[i][1], 0, b[0], b[1], 0);
    }
    var attr = this.skyLine.geometry.attributes.position;
    for (var j = 0; j < line.length; j++) attr.array[j] = line[j];
    attr.needsUpdate = true;
  };

  /* ------------------------------------------------------------- geometry */

  Car3D.prototype.layout = function () {
    if (!this.renderer) return;
    var p = this.inset;
    if (!p || p.w < 2 || p.h < 2) return;
    this.viewW = p.w;
    this.viewH = p.h;
    this.camera.aspect = p.w / p.h;
    this.camera.updateProjectionMatrix();
    this.applyRenderSize();
  };

  Car3D.prototype.applyRenderSize = function () {
    var p = this.inset;
    if (!this.renderer || !p || p.w < 2 || p.h < 2) return;
    var w = Math.max(1, Math.round(p.w * this.renderScale));
    var h = Math.max(1, Math.round(p.h * this.renderScale));
    this.renderer.setSize(w, h, false);
  };

  Car3D.prototype.tuneQuality = function (fps) {
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (this._qualityHold && now - this._qualityHold < 2000) return;
    var next = this.renderScale;
    if (fps < 44 && this.renderScale > this.minRenderScale + 0.001) {
      next = Math.max(this.minRenderScale, this.renderScale - 0.08);
    } else if (fps > 57 && this.renderScale < this.maxRenderScale - 0.001) {
      next = Math.min(this.maxRenderScale, this.renderScale + 0.05);
    }
    if (next !== this.renderScale) {
      this.renderScale = next;
      this._qualityHold = now;
      this.applyRenderSize();
    }
  };

  Car3D.prototype.enter = function () {
    this.carU = 0.5;
    this.throttle = 0;
    this.speed = 0;
    this.dist = 0;
    this.starsLit = 0;
    this.skyGlow = 0;
    this.cycle = 0;
    this.cycleT = 0;
    this.combo = 0;
    this.comboT = 0;
    this.honk = 0; this.lastHonk = -9;
    this.bump = 0;
    this.slow = 0;
    this.grace = 0;
    this.spin = 0;
    this.spawnIn = 45;
    this.swapT = 0;
    this.clearBubble();
    this.bubbleIn = TUNE_BUBBLE.first;
    this.clearObstacles();
    this.resetSkyPicture();
    if (this.carGroup) {
      this.carGroup.position.set(0, 0, 0);
      this.carGroup.rotation.set(0, 0, 0);
    }
  };

  Car3D.prototype.clearObstacles = function () {
    for (var i = 0; i < this.obstacles.length; i++) {
      if (this.obstacles[i].group) this.scene.remove(this.obstacles[i].group);
    }
    this.obstacles.length = 0;
  };

  Car3D.prototype.resetSkyPicture = function () {
    this.updateSkyPattern();
    for (var i = 0; i < this.skyStars.length; i++) {
      this.skyStars[i].material.opacity = 0.18;
      this.skyStars[i].scale.set(1.6, 1.6, 1);
    }
    this.skyLine.material.opacity = 0.1;
  };

  /* ---------------------------------------------------------------- input */

  Car3D.prototype.gasLevel = function () {
    var app = this.app;
    if (!app || !app.holdRequiredNow()) return 1;
    return app.holdCount > 0 ? 1 : 0;
  };

  /* A contact that started on the switch button never steers, even if the
     finger then slides across the road. */
  Car3D.prototype.steerPointer = function () {
    var list = this.app.playPointers ? this.app.playPointers() : [];
    for (var i = 0; i < list.length; i++) {
      if (!list[i]._carSwitch) return list[i];
    }
    return null;
  };

  /* --------------------------------------------------------------- update */

  Car3D.prototype.update = function (dt) {
    MG.BaseGame.prototype.update.call(this, dt);
    if (!this.renderer) return;
    var app = this.app;
    var playing = app.mode === 'playing';

    var gas = playing ? (app.holdRequiredNow() ? (app.holdCount > 0 ? 1 : 0) : 1) : 0;
    this.throttle = U.approach(this.throttle, gas, 4.2, dt);
    if (this.throttle > 0.45 && this.engine < 0.2) MG.Audio.play('vroom');
    this.engine = this.throttle;

    var ptr = this.steerPointer();
    if (ptr && this.viewW) {
      /* Gain around the centre: a shorter swipe reaches the outer lanes. */
      var raw = U.invLerp(this.inset.x, this.inset.x + this.inset.w, ptr.x);
      var u = U.clamp(0.5 + (raw - 0.5) * TUNE.steerGain, 0.04, 0.96);
      this.carU = U.approach(this.carU, u, TUNE.steerRate, dt);
    }

    /* After a crash the top speed is capped and climbs back over
       crashRecover seconds; `slow` runs 1 -> 0. */
    if (this.slow > 0) this.slow = Math.max(0, this.slow - dt / Math.max(0.1, TUNE.crashRecover));
    if (this.grace > 0) this.grace = Math.max(0, this.grace - dt);
    var cap = 1 - this.slow * this.slow * (1 - TUNE.crashKeep);
    var want = this.speedBase * this.throttle * cap;
    if (!playing) want = 0;
    this.speed = U.approach(this.speed, want, this.speed > want ? 6 : 3.2, dt);
    var step = this.speed * dt;
    this.dist += step;

    if (this.comboT > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    if (this.cheer > 0) this.cheer = Math.max(0, this.cheer - dt);
    if (this.honk > 0) this.honk = Math.max(0, this.honk - dt);
    if (this.bump > 0) this.bump = Math.max(0, this.bump - dt);
    if (this.skyGlow > 0) {
      this.skyGlow -= dt;
      if (this.skyGlow <= 0) {
        this.skyGlow = 0;
        this.starsLit = 0;
        this.resetSkyPicture();
        this.cycle += 1;
      }
    }

    /* car placement */
    var carX = (this.carU - 0.5) * 8.2;
    var prevX = this.carGroup.position.x;
    this.carGroup.position.x = U.approach(prevX, carX, TUNE.carFollow, dt);
    var lean = U.clamp((this.carGroup.position.x - prevX) / Math.max(dt, 0.001) * 0.006, -TUNE.lean, TUNE.lean);
    this.carGroup.rotation.z = U.approach(this.carGroup.rotation.z, -lean, 8, dt);
    /* post-crash wiggle: a decaying yaw sway, never a full spin */
    this.spin = U.approach(this.spin, 0, 2.4, dt);
    this.carGroup.rotation.y = Math.sin(this.t * 13) * this.spin;
    this.carGroup.position.y = Math.sin(this.t * 9) * Math.min(0.03, this.speed / this.speedBase * 0.03);
    /* a new vehicle grows in gently from 70% */
    if (this.swapT > 0) this.swapT = Math.max(0, this.swapT - dt / 0.45);
    var vdef = PLAYER_VEHICLES[this.vehicle] || PLAYER_VEHICLES.car;
    var swapK = U.easeInOutSine(this.swapT);
    this.playerHolder.scale.setScalar(vdef.size * (1 - 0.3 * swapK));
    this.playerHolder.rotation.y = swapK * Math.PI * 2;

    if (this.wheels) {
      for (var w = 0; w < this.wheels.length; w++) {
        this.wheels[w].rotation.x -= step * 3.2;
      }
    }

    /* camera chase */
    var camX = this.carGroup.position.x * 0.55;
    var shake = this.bump > 0 ? this.bump : 0;
    this.camera.position.x = U.approach(this.camera.position.x, camX + Math.sin(this.t * 61) * shake * 0.35, 6, dt);
    this.camera.position.y = U.approach(this.camera.position.y, 2.85 + vdef.camLift + Math.sin(this.t * 7) * 0.025, 5, dt);
    this.camera.position.z = 8;
    this.camera.lookAt(this.carGroup.position.x * 0.35, 1.0, -10);

    /* scenery treadmill */
    for (var s = 0; s < this.scenery.length; s++) {
      var item = this.scenery[s];
      item.obj.position.z += step;
      if (item.kind === 'friend' && item.obj.position.z > 4) {
        item.obj.position.z -= 300;
      }
      if (item.obj.position.z > 22) {
        item.obj.position.z -= 320;
      }
      if (item.kind === 'friend') {
        item.obj.position.y = 0.8 + Math.sin(this.t * 1.5 + item.ph) * 0.04 +
          (this.cheer > 0 ? Math.abs(Math.sin(this.t * 9 + item.ph)) * 0.3 : 0);
      }
    }
    for (var ti = 0; ti < this.trees.length; ti++) {
      var tree = this.trees[ti];
      tree.z += step;
      if (tree.z > 22) {
        tree.z -= 320;
        tree.x = (Math.random() < 0.5 ? -1 : 1) * (8.2 + Math.random() * 10);
      }
      this.placeTree(ti);
    }
    for (var rl = 0; rl < this.rails.length; rl++) {
      var rail = this.rails[rl];
      rail.z += step;
      if (rail.z > 22) rail.z -= 384;
      this.placeRail(rl);
    }
    this.updateProps(dt, step);
    if (!this.warmed) this.warmup();
    if (this.road && this.road.material.map) {
      this.road.material.map.offset.y -= step / ROAD_TILE;
    }

    /* traffic */
    if (playing && this.throttle > 0.1) {
      this.spawnIn -= step;
      if (this.spawnIn <= 0) {
        this.spawnTraffic();
        this.spawnIn = this.calm3d ? U.rand(60, 84) : U.rand(44, 64);
      }
    }
    this.updateTraffic(dt, step);
    this.updateBubble(dt, step, playing);

    /* taillight / headlight response */
    var brake = U.clamp(1 - this.throttle, 0, 1);
    for (var t = 0; t < this.taillights.length; t++) {
      this.taillights[t].material.opacity = 0.38 + brake * 0.4;
      this.taillights[t].scale.set(0.22 + brake * 0.1, 0.34 + brake * 0.16, 1);
    }
    this.lightPool.material.opacity = 0.1 + this.throttle * 0.09;
    for (var h = 0; h < this.headlights.length; h++) {
      this.headlights[h].intensity = 120 + this.throttle * 55 + (this.honk > 0 ? 70 * (this.honk / 0.8) : 0);
    }

    /* sky picture pulse */
    if (this.skyGlow > 0) {
      var pulse = 0.7 + 0.3 * Math.sin(this.t * 3.2);
      for (var i = 0; i < this.skyStars.length; i++) {
        this.skyStars[i].material.opacity = pulse;
        this.skyStars[i].scale.set(2.6 * pulse, 2.6 * pulse, 1);
      }
      this.skyLine.material.opacity = 0.45 * pulse;
    }

    /* star flight */
    if (this.starFly) {
      this.starFly.t += dt * 1.4;
      var f = this.starFly;
      if (f.t >= 1) {
        this.scene.remove(f.mesh);
        if (f.mesh.material) f.mesh.material.dispose();
        this.starFly = null;
      } else {
        var k = U.easeInOutSine(f.t);
        f.mesh.position.lerpVectors(f.from, f.to, k);
        f.mesh.position.y += Math.sin(k * Math.PI) * 8;
        f.mesh.material.opacity = 1 - Math.max(0, (k - 0.75) / 0.25);
      }
    }

    this.updateBursts(dt);
  };

  Car3D.prototype.trafficKinds = function () { return TRAFFIC_KINDS.slice(); };

  Car3D.prototype.spawnTraffic = function () {
    var kind = pickTrafficKind();
    var z = SPAWN_Z - U.rand(0, 12);
    /* prefer a lane with room at the spawn point */
    var lanes = [0, 1, 2].sort(function () { return Math.random() - 0.5; });
    var lane = lanes[0];
    for (var l = 0; l < lanes.length; l++) {
      var free = true;
      for (var i = 0; i < this.obstacles.length; i++) {
        var o = this.obstacles[i];
        if (!o.hit && o.lane === lanes[l] && Math.abs(o.z - z) < 22) { free = false; break; }
      }
      if (free) { lane = lanes[l]; break; }
    }
    this.makeObstacle(kind, lane, z);
  };

  /* Compile every vehicle shader once the models are in, so the first
     fire engine or bus never stalls a frame. */
  Car3D.prototype.warmup = function () {
    if (!models.van || !models.sedan || !models.suv || !this.renderer) return;
    this.warmed = true;
    try {
      var tmp = new THREE.Scene();
      for (var i = 0; i < TRAFFIC_KINDS.length; i++) {
        var t = vehicleTemplate(TRAFFIC_KINDS[i]);
        if (t) tmp.add(t.clone(true));
      }
      /* build every paint of the procedural vehicles now, not mid-drive */
      for (var c = 0; c < CAMPER_PAINT.length; c++) {
        if (!builtVehicles['camper:' + c]) builtVehicles['camper:' + c] = VEHICLE_BUILDERS.camper(CAMPER_PAINT[c]);
        if (!builtVehicles['truck:' + c]) builtVehicles['truck:' + c] = VEHICLE_BUILDERS.truck(TRUCK_PAINT[c]);
      }
      var s = new THREE.Sprite(this.tailMat);
      tmp.add(s);
      this.renderer.compile(tmp, this.camera, this.scene);
    } catch (e) { /* optional */ }
  };

  Car3D.prototype.makeObstacle = function (kind, laneN, z) {
    var raw = laneN === undefined ? 0 : laneN;
    var lane = Math.round(raw);
    if (raw > 0 && raw < 2 && raw !== Math.round(raw)) lane = Math.round(raw * 2);
    lane = U.clamp(lane, 0, 2);
    var group = new THREE.Group();
    var tpl = vehicleTemplate(kind);
    var model = tpl ? tpl.clone(true) : null;
    var halfLen = 1.4;
    var halfW = 0.8;
    var speed = 10;
    var tails = null;
    var shadow = [1.9, 3.4];
    if (model) {
      group.add(model);
      var box = new THREE.Box3().setFromObject(model);
      halfLen = Math.max(1, (box.max.z - box.min.z) / 2);
      halfW = Math.max(0.6, (box.max.x - box.min.x) / 2);
      var ud = tpl.userData || {};
      if (ud.tails) {
        tails = ud.tails;
        speed = ud.speed || speed;
        shadow = ud.shadow || shadow;
      } else {
        /* a Kenney car: lamps at the rear corners of its box */
        var ty = box.min.y + (box.max.y - box.min.y) * 0.42;
        tails = [[box.min.x + 0.28, ty, box.max.z + 0.02], [box.max.x - 0.28, ty, box.max.z + 0.02]];
        speed = kind === 'van' ? 11 : 13;
        shadow = [halfW * 2.3, halfLen * 2.3];
      }
    } else {
      var ph = new THREE.Mesh(
        new THREE.BoxGeometry(1.6, 1.3, 2.8),
        new THREE.MeshStandardMaterial({ color: kind === 'van' ? 0x2c5f8a : 0x7a2e2a, roughness: 0.5, metalness: 0.3 })
      );
      ph.position.y = 0.65;
      group.add(ph);
    }
    if (tails) {
      for (var t = 0; t < tails.length; t++) {
        var sp = new THREE.Sprite(this.tailMat);
        sp.position.set(tails[t][0], tails[t][1], tails[t][2]);
        sp.scale.set(0.5, 0.5, 1);
        group.add(sp);
      }
    }
    group.position.set(LANES[lane], 0, z);
    var tShadow = new THREE.Mesh(this.shadowGeo, this.shadowMat);
    tShadow.scale.set(shadow[0], 1, shadow[1]);
    tShadow.position.y = 0.011;
    group.add(tShadow);
    this.scene.add(group);
    var o = {
      kind: kind, lane: lane, x: LANES[lane], z: z,
      group: group, hit: false, laneN: lane / 2,
      halfLen: halfLen, halfW: halfW, v: speed * U.rand(0.9, 1.1)
    };
    this.obstacles.push(o);
    return o;
  };

  Car3D.prototype.updateTraffic = function (dt, step) {
    var i, j;
    /* a faster vehicle settles in behind a slower one in its lane */
    for (i = 0; i < this.obstacles.length; i++) {
      var a = this.obstacles[i];
      if (a.hit) continue;
      a.vNow = a.v;
      for (j = 0; j < this.obstacles.length; j++) {
        var b = this.obstacles[j];
        if (b === a || b.hit || b.lane !== a.lane || b.z > a.z) continue;
        if (a.z - b.z < a.halfLen + b.halfLen + 4 && b.v < a.vNow) a.vNow = b.v;
      }
    }
    for (i = this.obstacles.length - 1; i >= 0; i--) {
      var o = this.obstacles[i];
      if (!o.hit) o.z += step - (o.vNow || 0) * dt;
      o.group.position.z = o.z;
      if (o.hit) {
        /* the bumped car skids to the verge, turns a little and stops */
        o.age = (o.age || 0) + dt;
        o.z += step - (o.vNow || 0) * Math.max(0, 1 - o.age) * dt;
        o.x = U.approach(o.x, o.kx, 3, dt);
        o.yaw = U.approach(o.yaw, o.kyaw, 4, dt);
        o.group.position.set(o.x, 0, o.z);
        o.group.rotation.y = o.yaw;
        if (o.z > 24 + o.halfLen) {
          this.scene.remove(o.group);
          this.obstacles.splice(i, 1);
        }
        continue;
      }
      var reach = 1.8 + o.halfLen;
      if (Math.abs(o.z) < reach && Math.abs(o.x - this.carGroup.position.x) < 0.78 + o.halfW) {
        /* inside the grace period the car slips through, but earns no star */
        if (this.grace > 0) o.passed = true;
        else { this.smash(o); continue; }
      }
      if (!o.passed && o.z > reach + 0.5) {
        o.passed = true;
        this.passCar(o);
      }
      if (o.z > 24 + o.halfLen || o.z < SPAWN_Z - 90) {
        this.scene.remove(o.group);
        this.obstacles.splice(i, 1);
      }
    }
  };

  /* ---------------------------------------------------------- transform bubble */

  Car3D.prototype.clearBubble = function () {
    if (this.bubble && this.scene) this.scene.remove(this.bubble.sprite);
    this.bubble = null;
  };

  /* A bubble showing the other vehicle floats in a lane that has no traffic
     near the horizon. */
  Car3D.prototype.spawnBubble = function (laneN) {
    this.clearBubble();
    var id = this.vehicle === 'icecream' ? 'car' : 'icecream';
    var lane = laneN;
    if (lane === undefined) {
      var free = [];
      for (var l = 0; l < LANES.length; l++) {
        var ok = true;
        for (var i = 0; i < this.obstacles.length; i++) {
          var o = this.obstacles[i];
          if (!o.hit && o.lane === l && Math.abs(o.z - SPAWN_Z) < 26) ok = false;
        }
        if (ok) free.push(l);
      }
      if (!free.length) return null;
      lane = U.pick(free);
    }
    var sprite = new THREE.Sprite(new THREE.SpriteMaterial({
      map: bubbleTexture(id), transparent: true, depthWrite: false, fog: false
    }));
    sprite.scale.set(BUBBLE_SIZE, BUBBLE_SIZE, 1);
    sprite.position.set(LANES[lane], BUBBLE_Y, SPAWN_Z);
    this.scene.add(sprite);
    this.bubble = { id: id, lane: lane, z: SPAWN_Z, sprite: sprite, ph: Math.random() * 6 };
    return this.bubble;
  };

  Car3D.prototype.updateBubble = function (dt, step, playing) {
    if (playing && this.throttle > 0.1 && !this.bubble) {
      this.bubbleIn -= step;
      if (this.bubbleIn <= 0) {
        var gap = this.calm3d ? TUNE_BUBBLE.calmGap : TUNE_BUBBLE.gap;
        this.bubbleIn = U.rand(gap[0], gap[1]);
        this.spawnBubble();
      }
    }
    var b = this.bubble;
    if (!b) return;
    b.z += step;
    b.ph += dt;
    b.sprite.position.z = b.z;
    b.sprite.position.y = BUBBLE_Y + Math.sin(b.ph * 2.2) * 0.18;
    var wob = BUBBLE_SIZE * (1 + Math.sin(b.ph * 3.1) * 0.04);
    b.sprite.scale.set(wob, BUBBLE_SIZE * 2 - wob, 1);
    /* generous catch: the bubble's lane, anywhere near the car's nose */
    if (Math.abs(b.z) < 2.6 && Math.abs(LANES[b.lane] - this.carGroup.position.x) < 1.9) {
      var id = b.id;
      this.burst(LANES[b.lane], BUBBLE_Y, b.z, 0xdff4ff, this.calm3d ? 10 : 20, { spread: 4, up: [1, 4] });
      this.clearBubble();
      this.setVehicle(id);
      return;
    }
    if (b.z > 16) this.clearBubble();
  };

  /* --------------------------------------------------------------- crashing */

  /* Driving into traffic is a gentle setback: the car loses most of its
     speed, wiggles, the camera shakes and grey puffs rise. Nothing is lost
     for good, there is no score, and a short grace period stops a chain of
     crashes. Stars come from overtaking cleanly instead (passCar). */
  Car3D.prototype.smash = function (o) {
    if (o.hit) return;
    o.hit = true;
    o.age = 0;
    var side = o.x === this.carGroup.position.x ? (Math.random() < 0.5 ? -1 : 1)
      : (o.x < this.carGroup.position.x ? -1 : 1);
    o.kx = side * 6.6;
    o.yaw = 0;
    o.kyaw = side * U.rand(0.35, 0.6);
    this.bump = 0.7;
    this.slow = 1;
    this.grace = TUNE.crashGrace;
    this.spin = TUNE.crashSpin;
    this.speed *= TUNE.crashKeep;
    this.combo = 0;
    this.comboT = 0;
    MG.Audio.play('bonk');
    this.puff(o.x * 0.5 + this.carGroup.position.x * 0.5, 0.8, Math.max(-3, o.z * 0.5));
  };

  /* Overtaking without touching: a soft whoosh, a small golden sparkle at
     the passed car and a star in the sky. Close passes do the same, so
     weaving through traffic is the fun part. */
  Car3D.prototype.passCar = function (o) {
    if (!TUNE.passStars) return;
    this.combo = this.comboT > 0 ? Math.min(4, this.combo + 1) : 1;
    this.comboT = 3;
    this.cheer = 1.0;
    MG.Audio.play('whoosh', this.combo - 1);
    this.burst(o.x, 1.1, Math.min(1, o.z), 0xffd98a, 22);
    this.lightStar(o.x, o.z);
  };

  /* Soft grey dust/smoke: slow, rising, fading. */
  Car3D.prototype.puff = function (x, y, z) {
    this.burst(x, y, z, 0xd8dbe2, this.calm3d ? 16 : 30, {
      spread: 2.4, up: [0.6, 2.4], gravity: -0.8, size: 0.9, life: 1.3, additive: false
    });
  };

  Car3D.prototype.lightStar = function (x, z) {
    if (this.skyGlow > 0) return;
    var idx = this.starsLit;
    this.starsLit = Math.min(6, this.starsLit + 1);
    if (this.skyStars[idx]) {
      this.skyStars[idx].material.opacity = 1;
      this.skyStars[idx].scale.set(2.4, 2.4, 1);
    }
    var from = new THREE.Vector3(x || 0, 1, Math.min(-2, z || -4));
    var to = new THREE.Vector3();
    if (this.skyStars[idx]) {
      this.skyStars[idx].getWorldPosition(to);
    } else {
      to.set(0, 60, -210);
    }
    var mesh = new THREE.Sprite(new THREE.SpriteMaterial({
      map: this.flyTex,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false
    }));
    mesh.position.copy(from);
    mesh.scale.set(2.2, 2.2, 1);
    this.scene.add(mesh);
    this.starFly = { from: from, to: to, mesh: mesh, t: 0 };

    if (this.starsLit >= 6) {
      this.skyGlow = 2.8;
      this.cycleT = this.t;
      MG.Audio.play('sparkle');
      this.skyLine.material.opacity = 0.5;
      for (var i = 0; i < this.skyStars.length; i++) {
        this.skyStars[i].material.opacity = 1;
      }
    } else {
      MG.Audio.play('chime', this.starsLit + 1);
    }
  };

  Car3D.prototype.bursts = [];

  Car3D.prototype.burst = function (x, y, z, color, count, opt) {
    opt = opt || {};
    var n = count || 48;
    var spread = opt.spread || 7;
    var up = opt.up || [2, 9];
    var geo = new THREE.BufferGeometry();
    var pos = new Float32Array(n * 3);
    var vel = [];
    for (var i = 0; i < n; i++) {
      pos[i * 3] = x;
      pos[i * 3 + 1] = y;
      pos[i * 3 + 2] = z;
      vel.push(new THREE.Vector3(U.rand(-spread, spread), U.rand(up[0], up[1]), U.rand(-spread, spread)));
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    var mat = new THREE.PointsMaterial({
      color: color || 0xffcf7a, size: opt.size || 0.4, map: this.sparkTex, alphaTest: 0.02,
      transparent: true, opacity: opt.additive === false ? 0.7 : 1, depthWrite: false,
      blending: opt.additive === false ? THREE.NormalBlending : THREE.AdditiveBlending
    });
    var pts = new THREE.Points(geo, mat);
    this.scene.add(pts);
    this.bursts.push({
      pts: pts, vel: vel, age: 0,
      gravity: opt.gravity === undefined ? 14 : opt.gravity,
      life: opt.life || 1.1,
      alpha: mat.opacity,
      grow: opt.additive === false
    });
  };

  Car3D.prototype.updateBursts = function (dt) {
    for (var i = this.bursts.length - 1; i >= 0; i--) {
      var b = this.bursts[i];
      b.age += dt;
      var arr = b.pts.geometry.attributes.position.array;
      for (var p = 0; p < b.vel.length; p++) {
        var v = b.vel[p];
        v.y -= b.gravity * dt;
        v.x *= 1 - Math.min(1, dt * 1.5 * (b.grow ? 1 : 0));
        v.z *= 1 - Math.min(1, dt * 1.5 * (b.grow ? 1 : 0));
        arr[p * 3] += v.x * dt;
        arr[p * 3 + 1] += v.y * dt;
        arr[p * 3 + 2] += v.z * dt;
      }
      b.pts.geometry.attributes.position.needsUpdate = true;
      b.pts.material.opacity = b.alpha * Math.max(0, 1 - b.age / b.life);
      if (b.grow) b.pts.material.size += dt * 0.9;
      if (b.age > b.life) {
        this.scene.remove(b.pts);
        b.pts.geometry.dispose();
        b.pts.material.dispose();
        this.bursts.splice(i, 1);
      }
    }
  };

  /* A direct tap only honks. Bumps happen by driving into traffic, so an
     imprecise tap on a car can no longer smash it by accident. */
  Car3D.prototype.activate = function (x, y, info) {
    if (!this.viewW) return true;
    var deliberate = !info || info.reason === 'touch' || info.reason === 'dwell';
    if (this.onSwitchButton(x, y)) {
      if (info && info.pointer && info.reason === 'touch') info.pointer._carSwitch = true;
      if (deliberate && this.swapT < 0.5) this.setVehicle(this.vehicle === 'icecream' ? 'car' : 'icecream');
      return true;
    }
    if (!deliberate) return true;
    if (this.t - this.lastHonk < 1.4) return true;
    this.lastHonk = this.t;
    this.honk = 0.8;
    MG.Audio.play('toot', 1);
    return true;
  };

  /* ----------------------------------------------------------------- draw */

  Car3D.prototype.draw = function (ctx) {
    if (!this.renderer) return;
    var now = (window.performance && performance.now) ? performance.now() : Date.now();
    if (this._lastDrawAt) {
      this._fpsSum += now - this._lastDrawAt;
      this._fpsCount += 1;
      if (this._fpsSum >= 1200 && this._fpsCount > 3) {
        this.tuneQuality(1000 * this._fpsCount / this._fpsSum);
        this._fpsSum = 0;
        this._fpsCount = 0;
      }
    }
    this._lastDrawAt = now;
    this.renderer.render(this.scene, this.camera);
    var p = this.inset;
    ctx.save();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(this.renderer.domElement, p.x, p.y, p.w, p.h);
    ctx.restore();
    this.drawSwitchButton(ctx);
  };

  function roundRectPath(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawWheels(ctx, s, xs, y) {
    for (var i = 0; i < xs.length; i++) {
      ctx.fillStyle = '#1d1d22';
      ctx.beginPath(); ctx.arc(xs[i] * s, y * s, 0.17 * s, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9ccd2';
      ctx.beginPath(); ctx.arc(xs[i] * s, y * s, 0.07 * s, 0, Math.PI * 2); ctx.fill();
    }
  }

  /* Side-view pictures in a unit box centred on 0,0 (s = button size). */
  function drawCarIcon(ctx, s) {
    ctx.fillStyle = '#d8231a';
    roundRectPath(ctx, -0.62 * s, -0.08 * s, 1.24 * s, 0.34 * s, 0.12 * s);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-0.44 * s, -0.06 * s);
    ctx.lineTo(-0.3 * s, -0.36 * s);
    ctx.lineTo(0.28 * s, -0.36 * s);
    ctx.lineTo(0.5 * s, -0.06 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#bfe4ff';
    ctx.beginPath();
    ctx.moveTo(-0.35 * s, -0.09 * s); ctx.lineTo(-0.26 * s, -0.3 * s); ctx.lineTo(-0.03 * s, -0.3 * s); ctx.lineTo(-0.03 * s, -0.09 * s);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(0.03 * s, -0.09 * s); ctx.lineTo(0.03 * s, -0.3 * s); ctx.lineTo(0.25 * s, -0.3 * s); ctx.lineTo(0.4 * s, -0.09 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(0.54 * s, 0.0, 0.07 * s, 0.07 * s);
    drawWheels(ctx, s, [-0.36, 0.36], 0.26);
  }

  function drawIcecreamIcon(ctx, s) {
    /* cone and scoops on the roof */
    ctx.fillStyle = '#e0a95f';
    ctx.beginPath();
    ctx.moveTo(-0.11 * s, -0.42 * s); ctx.lineTo(0.11 * s, -0.42 * s); ctx.lineTo(0, -0.24 * s);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#f7a1c4';
    ctx.beginPath(); ctx.arc(0, -0.47 * s, 0.11 * s, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fff1d0';
    ctx.beginPath(); ctx.arc(0, -0.58 * s, 0.08 * s, 0, Math.PI * 2); ctx.fill();
    /* white top, mint skirt, pink stripe */
    ctx.fillStyle = '#fff3f5';
    roundRectPath(ctx, -0.6 * s, -0.27 * s, 1.2 * s, 0.32 * s, 0.1 * s);
    ctx.fill();
    ctx.fillStyle = '#8fdcc8';
    roundRectPath(ctx, -0.6 * s, 0.0, 1.2 * s, 0.25 * s, 0.08 * s);
    ctx.fill();
    ctx.fillStyle = '#f27fb0';
    ctx.fillRect(-0.6 * s, -0.04 * s, 1.2 * s, 0.06 * s);
    ctx.fillStyle = '#bfe4ff';
    roundRectPath(ctx, 0.2 * s, -0.22 * s, 0.32 * s, 0.15 * s, 0.03 * s);
    ctx.fill();
    roundRectPath(ctx, -0.4 * s, -0.22 * s, 0.46 * s, 0.15 * s, 0.03 * s);
    ctx.fill();
    drawWheels(ctx, s, [-0.34, 0.36], 0.26);
  }

  Car3D.prototype.onResize = function () {
    this.layout();
  };

  MG.Games.car3d = Car3D;
  MG.Games.car = Car3D;
  window.MG.Car3DInfo = { three: THREE_VERSION };
})(window.MG);
