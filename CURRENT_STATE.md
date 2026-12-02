# Current State

_Last reviewed: 2026-12-01_

## Now
- 2026-12-02: **Magic Lights polish (D42).** The colour bar is gone (colours drift through the rainbow by themselves) and the corner grid + "Choose a light" pop-up is replaced by a strip of ten round live-preview light buttons along the bottom: one tap switches. Four new effects (Kaleidoscope, Fireflies, Aurora, Fireworks); the original six were refreshed (wobbling slime, soap-film bubbles that pop softly when touched, worms that circle the hand, star trails, water ripples, plasma that leans towards the hand).
- 2026-12-01: **Magic Car traffic, scenery and frame-rate pass; framed colouring page.** Traffic now has nine kinds: the three Kenney cars repainted at load in nine friendly colours (only their body swatch, from a 128 px palette copy), plus a school bus, fire engine (static blue roof lamp, no flashing), ice-cream van, tractor, delivery truck and camper built in code from rounded boxes (one shared vertex-coloured material, three meshes each, no new binary assets). Traffic drives forward at its own speed with tail-light glows, queues behind slower vehicles, and collisions use each vehicle's real length/width. Scenery adds instanced leafy trees, bushes, rocks, cottages with warm windows, cat's-eye studs, slow fireflies, moonlit cloud wisps, a far village and a nearer ridge, on a 512×2048 road texture (tyre bands, patches, worn edge lines, max anisotropy) and a seamless 512 px ground. Speed-ups: the up! uses the standard PBR shader everywhere except the clearcoat paint and draws front faces only for opaque parts, the sky and grass draw after the road so hidden pixels are skipped, the eight street lamps are instanced (32 → 4 draw calls), crash stars/traffic shadows share one texture/material, and vehicle shaders are compiled before the first one appears. Test frame: 137 draw calls (was 151), and about 5% faster per frame in the CPU renderer at the same resolution despite the extra scenery. Magic Painting's paper is a softer cream inside a wooden frame with a brass inlay, and the reset button is a cream tile with a blank-page-and-arrow icon matching the picture button. D38.
- 2026-12-01: **Magic Lights and child-surface fixes.** New **Magic Lights** sensory scene (Slime, Plasma, Bubbles, Glow Worms, Stars, Ripples; eight colours plus Rainbow; follows the hand; no score or failure). **Three Goats** and its icon, voices and tests are removed. Balloons now pop only on a real hit while any-touch still gives a sparkle and tap. Picture Pairs shows five pairs; a horizontal swipe turns the colouring-book page; with **Require the hold button** off the play area fills the window and the hold panel is hidden. D39–D41.
- 2026-12-01: **Colouring has no template text, plus "stay inside the lines" aim assist.** The printed captions ("Dog - Perro"), the coloured shape names on shapes01 and the number words on numbers12 are erased from 90 templates (`tools/strip-template-text.py`; the letter/number tracing sheets keep their letters because they are the picture). Each template now has a prebuilt line mask in `js/art-masks/<category>.js` (`npm run build:masks`, 4.3 MB total, one category loaded lazily on picking a picture). The mask is split into enclosed areas; a stroke keeps to the area it started in, so wobbles over a line are not painted, and staying in another area for 0.7 s carries the stroke there. Tiny areas (hatching, dots) paint freely, and paint tucks 2 px under the lines. Free paint and a missing mask fall back to the old unrestricted painting. D37.
- 2026-11-30: **Performance and colouring pass.** The hold side is capped at ~26% of the window and the play side takes the rest; the static hold panel is baked to an offscreen cache; the canvas DPR is capped (and limited to ~2.1 MP on very large windows). Colour templates fill the page with a much finer brush. **F9** toggles a diagnostics overlay: FPS, frame ms, DPR, play/hold sizes, FX counts, heap and the 3D render scale/draw calls.
- 2026-11-30: **Magic Painting is a colouring book.** 452 transparent line-art templates in 18 categories live in `assets/art` with a generated `js/art.templates.js` manifest. A picture browser (category tabs, six large thumbnails per page, Free paint), nine colours plus rainbow, large swatches, a picture thumbnail and Clear sit in the play area. The right hand holds the lamp; the left hand paints and picks colours; the template lines stay on top of the paint. No score or failure.
- 2026-11-30: **Magic Car frame-rate pass.** The scene now renders directly (no
  EffectComposer/UnrealBloomPass), has no shadow map, uses cheaper Lambert/Phong scenery materials,
  no lamp point lights, smaller additive light pools and a dynamic internal `renderScale` (full
  play-window resolution by default, stepping down to 0.55 when FPS is low and back up when it has
  headroom). Antialiasing and high-quality blit smoothing keep it soft rather than blocky, and the
  extra 2D grain pass is skipped over the 3D stage. In the headless SwiftShader test this is about
  twice the old bloom/shadow build, close to the ~20 fps ceiling the 2D app shell itself hits
  there. D36.
- 2026-11-30: **Magic Car draw-call pass.** The up! merges its opaque body from 260 meshes into
  21 material meshes (plus 16 wheel meshes and the preserved transparent glass/lens meshes),
  traffic models merge to one mesh each, and roadside trees and guardrails use `InstancedMesh`
  (176 → 2 and 96 → 3 drawables). A test frame reports **129 scene drawables** (the player is
  **55 meshes**), down from roughly 600, with the same pixels. Transparent parts stay separate
  so glass and lamp sorting keep their detail.
- 2026-11-30: **Magic Car tap and lighting pass.** Tapping traffic no longer smashes it; only
  driving into a vehicle bumps it, so an imprecise tap cannot scatter cars by accident. The scene
  gets a softer camera-side fill, a brighter hemisphere/environment, higher clearcoat paint,
  clearer glass (the old tint hid the interior), brighter tail lenses and smaller aligned tail
  glows.
- 2026-11-30: **Magic Car player is the supplied VW up!** `assets/models/vw-up.glb` replaces
  the Kenney hatchback as the player car, painted red. The asset's palette uses
  `KHR_materials_pbrSpecularGlossiness`, which current three.js ignores (all white), so
  `src/car3d/main.js` rebuilds the materials by name, centres/floors the model and places the
  roundel/up! nameplate from the model itself (no extra decal planes over the number plate). The
  rear-window dog was removed at the parent's request (3D and 2D fallback). `js/car3d.bundle.js` is rebuilt (7.8 MB).
  The old `hatchback-sports.glb` is kept for reference but no longer imported. D33.
- 2026-11-30: **Magic Music overload** (was Magic Piano, id still `piano`). The scene now uses the
  source app's own art and recordings (D32, supersedes D31): stage photo + instrument buttons +
  solfège note art + sticker art in `assets/music/`, six instruments (piano, guitar, harp, flute,
  cat, drums) whose notes are the app's recordings embedded in the generated `js/music.samples.js`
  (`npm run build:music`, 619 KB), synth fallback unchanged; rounded `tecla` key art (no key text),
  a per-instrument stage tint, the friendly plug hold (`holdStyle='plug'`) and four Norwegian
  nursery rhymes (Bæ bæ, Petter, Bjørnen, Ro ro). Completing a song or ten free notes
  earns one of ten stickers; the shelf glows and clears for a new cycle. `activate` falls back to
  the nearest key with `anyTouch`. Registry/dashboard call it **Magic Music**.
- 2026-11-30: `rsrces/scripts` brand scrub — 0 hits left for the source app's name/package/IAP/share
  text in both `.lua` and `.lu` (bytecode string constants rewritten with corrected length prefixes;
  all 96 `.lu` still decompile with unluac). Package `com.magichands.games`, `appName`
  "Magic Hands - Music Songs", product id `no_ads_magichands`, shared images renamed
  `Magic_Hands_{ENG,ESP}.png` in `rsrces/assets/images`. The source app's start-up branding was
  deleted from `rsrces/assets`: `images/fondo_splash.png`, `images/logo_splash.png`,
  `sounds/intro.mp3` (main.lua/.lu still call them — reference-only copy, not executed).
  `scripts/main.lua` + `main.lu` were then deleted as well: they are pure start-up (plugin/ad
  config, global paths, sound preload, splash, `gotoScene`), no mini-game logic; 190 script files
  remain.
  Backup of the pre-edit scripts is in `%TEMP%\opencode\magichand-scripts-backup`.
- Complete, playable web app: eight games - Magic Balloons, Magic Garden, Reach for the Stars, Magic Painting, **Picture Pairs**, **Magic Piano**, **Magic Car** (now a **3D WebGL scene**) and the new **Magic Lights** sensory light box. Runtime is offline with no network; the 3D scene is built ahead of time into a committed bundle.
- **Magic Car (3D).** A real Three.js night drive rendered offscreen and blitted into the play window: a red **VW up!** (the supplied `assets/models/vw-up.glb`, materials rebuilt at load) with its own VW roundel/up! nameplate, van/sedan/SUV traffic, a metal guardrail, pines, warm lamps, mountains, moon/stars, headlights and crash particles. The renderer draws directly (no bloom or shadow map) at a dynamic internal resolution, with cheaper Lambert/Phong scenery materials and instanced trees/guardrails to hold the frame rate. The hold side is a **gas pedal that only sets speed**: letting go coasts the car to a stop while the play side stays lit and the session keeps playing (`keepLit`); it never shows the rest card. The play-side hand steers. Crashing is the reward: a bump bursts, boosts, sends a star flying to the sky and makes verge friends cheer; six complete one of three rotating sky pictures. An imprecise touch honks and flashes. With **Visual: Calm**, the stars are halved and traffic is thinner; the car renderer also lowers its internal resolution when FPS falls. Source `src/car3d/main.js`; build `npm run build:car3d` → `js/car3d.bundle.js`. CC0 Kenney GLBs are embedded as data URLs. On a machine without WebGL, the older 2D `js/games/car.js` scene is used. Crashing is deliberately the reward (D25–D29).
- **Magic Piano (original, not an APK port).** Hold the **power switch** on the hold side, then play a rainbow keyboard: 12 white and 5 black keys, animal faces, multi-touch chords and glissando. Six instruments (Piano, Xylophone, Flute, Music box, Drums, Animals) and four public-domain songs (Twinkle, Mary, Ode to Joy, Happy Birthday), all unlocked. Songs highlight the next key and pause/resume with the power. `keepLit` means releasing the power silences/dims the keys without dimming the scene or resting. No score, timer or failure; all art is procedural and all voices are synthesised (`MG.Audio.note`). The APK's assets/code were deliberately not used (D31).
- **Magic Lights.** A cause-and-effect sensory light box inspired by the desktop Light Box application. Ten effects — Slime, Plasma, Bubbles, Glow Worms, Stars, Ripples, Kaleidoscope, Fireflies, Aurora and Fireworks — chosen from a strip of round live-preview buttons along the bottom; colours drift through the rainbow on their own. The effects follow the play-side hand and a touch bursts them. No score, timer or failure. The scene takes the full window when the hold requirement is off.
- Everything is original Canvas art; `sprites/` is reference-only and `sprites/README.md` says so.
- Surprise Mix is **removed**: the bottom tray switches scenes directly. Saved settings with game `mix` sanitise back to balloons.
- **Visual language: warm night-lamp storybook.** Deep plum shadows, a brass-and-amber lamp, film grain and soft glows. `js/theme.js` (`MG.Theme`) owns the palette, room, panels, cards, glow/vignette, grain and fonts.
- Child surface: velvet hold console with a brass lamp (glass face, filament, halo) — a gas pedal in Magic Car — a picture window for the game, dusk rather than a grey veil while the lamp is dark, and cards that fade in over ~0.55 s (`App.modeAt`).
- **Grown-up check.** The parent menu opens only from the corner lock, which asks a two-digit sum on a small keypad (`js/parentgate.js`); a wrong answer says "Not quite — try again". `Ctrl + Shift + P` still works. The bottom tray has **no settings button** — it only switches games and reserves its height through `App.zone.bottom`.
- **Renewing loops.** No scene can run out and nothing shows a score. The garden's 18 beds fill, drift to seed and regrow volunteers; six stars assemble a constellation that hands over to a new pattern; six photos fill an album page that lifts away; the moon salutes every dozen balloon pops; a colouring page clears for a new picture or free paint; the sensory light box has no end state; six car crashes complete a sky picture, which glows and fades while the next drive builds a different pattern.
- Picture Pairs shows five pairs at once, each in its own horizontal lane, so two pictures never sit under one finger and "hold two different pictures" cannot accidentally capture.
- Dashboard and calibration are dark glass with gold hairlines and serif headings; game icons are shared inline SVGs.
- Audio keeps its synthesised API with a procedural room reverb, plus `vroom` and `crash` voices; no audio files.
- App shell: `icon.svg` (vector lamp mark) and `manifest.webmanifest` (linked only over http(s)).
- **`GAME_GUIDE.md`** maps the game layer: contract, registration points, activation/pointer/waiting scene patterns, renewing loops, settings→game table, per-game internals, recipes, testing, pitfalls and a skeleton.
- Behaviour is otherwise unchanged: same settings, metrics, roles fixed at pointerdown, lamp/blackout, 1.2 s "Well done!" card.
- **PC launcher:** checking GitHub now shows a small Magic Hand window with an indeterminate progress bar; update work runs in a runspace, the splash closes before Edge starts, and `-NoSplash`/`-NoLaunch` support diagnostics. Existing PCs need `Setup.cmd` once to get this launcher; after an update it stages the newer copy for the next start.
- Settings and metrics live in `localStorage`; pictures in IndexedDB. Nothing is uploaded.
- `C:\Users\Josh\Downloads\MagicHand.zip` is the 2026-11-19 delivery (pre-overhaul); it no longer matches the project tree and must be rebuilt before handing it over.

## Verified
- 2026-12-01 — **Magic Lights, child-surface fixes, Three Goats removed:** new sensory light box; balloons no longer pop from a distant touch; Picture Pairs shows five pairs; a horizontal swipe turns the colouring-book page; with the hold requirement off the play area spans the full window and the hold panel is hidden; Three Goats scene, icon, audio voices and tests deleted. `node --check` clean; `tools\run-smoke-tests.ps1` both suites PASS, 0 failures, no page errors. New checks cover the distant-touch balloon rule, five pairs, full-width hold-off layout, painting swipe and the Magic Lights effects/picker.
- 2026-11-30 — **VW up! player + frame-rate pass:** the supplied red up! loads as the player, the rear-window dog is gone from both the 3D scene and the 2D fallback, the extra badge planes over the number plate are removed, the car/traffic models are merged by material, trees/guardrails are instanced, and tapping traffic now honks instead of smashing. The car renders directly with no bloom/shadow map at a dynamic 0.65→0.45 internal scale, cheaper Lambert/Phong scenery and no lamp point lights; headless SwiftShader moved from 8.3 to 15–17 fps against the shell's ~20 fps ceiling. Both suites PASS, 0 failures, no page errors. Car checks cover loading all four models, 55 player meshes / 129 scene drawables, tap-honk, steering, coasting, crashing by driving, the sky picture and reopening. The runner now kills a stale listener on its debug port and matches Edge's 8.3-short profile path when cleaning up, which removed the intermittent suite crashes.
- 2026-11-27 — **Magic Piano:** 12 white + 5 black keys, power gating, six instruments, four songs, multi-touch and glissando. `node --check` clean; `tools\run-smoke-tests.ps1` both suites PASS, 0 failures, no page errors; new checks cover the powered note, instrument switch, song start, silent-but-lit power-off state and screenshot.
- 2026-11-27 — **PC launcher splash:** tested against a local bare remote for an update, an up-to-date run, and `-NoSplash`/`-NoLaunch`. Exit 0 and correct log/commit; `Test-PowerShellAnalysis.ps1` passes with legacy warnings only.
- 2026-11-27 — **Car tuning:** top speed 40, softer exposure/bloom/headlights/shadows, traffic glows removed from the lights path, and sweep/continuous honks suppressed (deliberate tap only). Both smoke suites PASS;
- 2026-11-27 — **Magic Car 3D pipeline:** Three.js scene, CC0 GLB models embedded as data URLs, build script, offscreen render + blit, 2D fallback. `npm run build:car3d` clean; `node --check` clean; `tools\run-smoke-tests.ps1` both suites PASS, 0 failures, no page errors; smoke checks `is3D`, all four models loaded, steering, coasting, crash/star and sky. Driving, crash and sky
- 2026-11-27 — Magic Car speed-only pedal: releasing coasts to a stop without dimming or resting; the scene stays lit. Verified by the same smoke run; checks cover mode/light/dark and the stopped car.
- 2026-11-26 — Magic Car engagement pass: crash star flight, six rotating sky pictures, waving verge friends, the rear-window dog and the honk/flash. `node --check` clean; `tools\run-smoke-tests.ps1` both suites PASS, 0 failures, no page errors, with new car checks (flying star, friends/dog reaction, rotating pictures, honk). Car driving, crash and sky The runner now mutes its headless Edge.
- 2026-11-26 — Magic Car rebuilt as a perspective night drive: gas pedal, no pickups, crashing as the reward, six-crash constellation; Three Goats' goats and troll redrawn for the eventyr. `tools\run-smoke-tests.ps1`: both suites PASS, 0 failures, no page errors; car steering/crash/constellation and the pedometer checks included.
- 2026-11-20 — `node --check` on every JS and smoke script: clean.
- 2026-11-20 — `tools\run-smoke-tests.ps1`: both suites PASS, 0 failures, no page errors, exit 0, after the film-style art pass. Checks cover the maths gate, the tray without settings, Picture Pairs lanes, the goat scene cycle and renewal.
- 2026-11-20 — Picture Pairs lane change: holding two different pictures no longer captures; a matching hold still does.
- 2026-11-20 — manifest CORS on `file://` found by the gate and fixed by linking it only for http(s).
- Earlier evidence (2026-11-19): picture import through the real IndexedDB path, zip rebuild, LAN/tunnel 200 checks — details in `SESSION_HANDOFF.md`.

## Risks
- **Magic Car deliberately rewards crashing.** Watch that ramming everything stays playful and does not become the only thing the child does; the constellation is a picture, not a score.
- **The maths check may annoy the parent** more than the old hold did; it is a soft barrier, not security, and `Ctrl + Shift + P` is an instant way in.
- **Magic Car is unjudged by the child.** The pedal is a new object on the hold side; check that the press is understood, that a bump reads as gentle, and that the road is wide enough for the left arm's reach. The 3D pass added verge friends, rotating sky pictures and a loud-but-short crash: watch whether they delight or distract, whether the honk is understood, and whether the 3D car/headlights read at panel distance. Releasing the pedal now keeps playing, so a parent session limit still counts coasting time; confirm that matches the parent's expectation.
- **3D performance is improved but still unmeasured on the target GPU.** The car now renders directly with no bloom/shadow map, at full resolution by default and a dynamic 0.55 floor, with antialias and smooth upscaling. The up! bundle is 7.7 MB. Check the actual panel: if it is still slow at a visibly low resolution, the next step is a smooth 2D mode or a different renderer rather than more micro-tuning. The 2D fallback covers machines without WebGL.
- **The player is now the supplied VW up!** The parent supplied `volkswagen_up.glb`; it runs as the player in red. The bundle grew from 1.7 MB to 7.8 MB because the source model is ~5 MB and is embedded as a data URL. Its palette uses the old spec-gloss extension, so the materials are rebuilt by name in `src/car3d/main.js`; confirm the asset's licence before public redistribution. Watch the panel frame rate and kiosk startup with the larger bundle.
- **Magic Piano is unjudged by the child.** Check that the power hold is understood, that releasing it feels neutral rather than like a failure, that multi-touch chords are comfortable with the left arm, and that the instrument/song chips are readable. The APK's assets were not used; if the parent wants exact parity, a written licence is required (D31).
- **The launcher splash needs one manual install.** Existing PCs have the old launcher; run `Setup.cmd` once. The bar is indeterminate and may only flash on a fast network. Test offline behaviour on the target PC.
- The scene tray costs vertical space (~78 px at 1440×900); on a small phone landscape that is a larger share.
- Not yet seen on the target touchscreen: night look, tray, cycles and the Magic Lights effects.
- Cycle pacing is unjudged by a child (garden ~1.4 s, constellation ~1.8 s, album turn ~1.2 s).
- Real palm/knuckle contacts and genuine two-hand touches on the panel are still unverified.
- Runtime cost of grain/glows on a low-end GPU is unmeasured; the S23+ held 60 fps.
- The delivery zip is stale — rebuild before installing or sending it.
- The OS folder picker has not been tested on the target PC.
- Pictures depend on IndexedDB; a blocked profile falls back to doodles.
