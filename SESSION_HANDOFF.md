# Session Handoff

## 2026-12-01 (latest) — Magic Lights, child-surface fixes, Three Goats removed

- **Three Goats removed.** `js/games/goats.js`, its script tag, registry/tray title, settings choice, dashboard card, icon and smoke block are gone. Historical decisions D19/D21/D22/D24 remain as history; D39 records the removal.
- **Magic Lights added (D39).** New `js/games/sensory.js` (id `sensory`): a sensory light box with Slime, Plasma, Bubbles, Glow Worms, Stars, Ripples, plus eight colours and Rainbow. Effects follow `app.playPointers()`, a touch bursts them, and the grid button opens the effect picker. No score, timer or failure. Registered in `index.html`, `registry.js`, `settings.js`, `ui.js`, `tray.js` and `icons.js`.
- **Balloons (D40).** `anyTouch` no longer vacuums a distant balloon in: a miss gives the sparkle/tap reward, and only a near balloon or a direct hit pops. This fixes the "pops without being touched" report while keeping the single-contact reward.
- **Picture Pairs (D41).** Five pairs now appear at once, still one per lane and one unique picture per pair. Card size was reduced so five lanes fit.
- **Hold off = fullscreen.** `Zones.compute` gives the play area the whole window (minus the tray) when `holdRequired` is off; the hold rectangle is off-screen and `App.render` skips the hold panel and lamp. The tray and corner lock remain.
- **Painting swipe (D41).** A horizontal swipe on the colouring-book thumbnail grid turns the page; taps select on release, so a swipe cannot select. Page buttons still work.
- **Tests.** `node --check` clean. Both smoke suites PASS (fresh port), including new checks for the distant-touch balloon rule, the five pairs, full-width hold-off layout, painting swipe, and the Magic Lights effects/picker. No page errors.
- **Docs.** README, CURRENT_STATE, GAME_GUIDE, PROJECT_INDEX, NEXT_STEPS and DECISIONS updated. Older handoffs moved to `memory/archive/2026-11.md`.
- **Next.** Play Magic Lights with the child on the panel; rebuild `MagicHand.zip`; confirm the new five-lane Picture Pairs still feels comfortable.

## 2026-11-30 — Magic Music from the source app's art and recordings

- **Magic Music** replaced Magic Piano in `js/games/piano.js` (id stays `piano`, title "Magic Music").
  It now uses the brand-scrubbed source tree `rsrces/` (git-ignored): stage/button/note art copied into
  `assets/music/`, rounded key sprites `assets/music/keys/key-1..8.png` + `key-black.png`, sticker art
  `ficha1..10.png`, and six recorded instrument banks (piano, guitar, harp, flute, cat, drums) embedded
  as base64 data URLs in the generated `js/music.samples.js` (`npm run build:music` →
  `tools/build-music-samples.mjs`, 619 KB). `MG.Audio.loadBank`/`musicNote` decode them lazily;
  `MG.Audio.note(..., bank)` falls back to the synthesised voices until a bank is ready.
- **Interaction:** hold side is the friendly **plug** (`holdStyle='plug'`, new `App.drawPlug`), `keepLit=true`.
  Keys are silent and dimmed when the plug is out; the scene stays lit. `activate()` keeps deliberate
  chip taps and, with `anyTouch`, plays the nearest key. Songs pause/resume with power.
- **Content:** four Norwegian public-domain rhymes — Bæ, bæ, lille lam; Lille Petter Edderkopp;
  Bjørnen sover; Ro, ro, ro din bát. Ten stickers from a finished tune or ten free notes; the shelf
  glows and clears (`cycle`). Keyboard lettering removed; each instrument tints the stage.
- **Docs:** D32 in `DECISIONS.md` supersedes D31 and records the rights caveat (private use; keep
  `rsrces/` out of the public repo — it is in `.gitignore`). GAME_GUIDE/README/PROJECT_INDEX/AGENTS
  updated; `rsrces/` marked local-only.
- **Tests:** `node --check` clean; both smoke suites PASS, including new checks "recorded music banks
  decode offline" and "ten stickers fill the shelf and clear for a new one". Screenshot
  `%TEMP%\magichand-smoke\mg-10-piano.png` reviewed.
- **Next:** listen on the kiosk PC (sample latency, plug feel), decide whether to add xylophone/sax
  banks from the same source, and rebuild `MagicHand.zip`; remember `windows` launcher updates pull
  the ~1.3 MB assets, not `rsrces/`.
