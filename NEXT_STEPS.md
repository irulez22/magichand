# Next Steps

Keep this list prioritized and actionable.

## Immediate (on the touchscreen PC)
- [ ] **Magic TV:** run `pc\Setup.cmd` (or let the launcher update itself), start it, and check the log says `Local server started on http://localhost:47615/`. Then open Magic TV: does holding the button play the video and letting go pause it, do thumbnails switch, and does the sound rise gently? Replace the two starter videos in the Play tab. Settings and pictures start fresh once at the new address. If the server fails, the log says why and the kiosk falls back to file:// (no videos).
- [ ] Rebuild `MagicHand.zip` from the current folder — the existing zip predates everything since 2026-11-19.
- [ ] Re-run `pc\Setup.cmd` once on each kiosk PC to install the splash launcher, then test an update, an offline start and a quick repeat start.
- [ ] Copy the folder (or the new zip) to the PC and double-click `Launch-Kiosk.cmd`.
- [ ] Try the new colouring aim assist: scribble over a line (paint should stop at it), start a stroke just off a shape (it should snap in), and hold the finger in a neighbouring area (the stroke follows after about 0.7 s). Too sticky or too loose? Tune `SWITCH_AFTER` in `js/games/painting.js`. Also check the first picture of a category responds on the first touch.
- [ ] Play **Magic Painting** with the child: can the left hand reach the palette, picture button and picker thumbnails, does the right hand stay on the lamp, and are the line art and template thumbnails readable at the panel distance?
- [ ] Play **Magic Music** with the child (was Magic Piano): does the power hold make sense, do the recorded notes sound and feel immediate, are chords and glissando comfortable with the left arm, and are the instrument icons and song chips readable? Releasing power must feel neutral, not like a failure.
- [ ] Confirm the music screen stays lit with the power released and the keys fall quiet; try all six instruments (piano, guitar, harp, flute, cat, drums) and the four songs, including joining in during a song; collect ten stickers and watch the shelf clear.
- [ ] Check the car-to-car glare now: approaching traffic should not blow out white.
- [ ] Try the grown-up check: tap the lock, answer the sum, cancel once. Is the question the right difficulty and speed for the parent?
- [ ] Play **Magic Lights** with the child: does a hand moving across the light box hold attention, are the six effects distinct, is the palette within reach, and does any effect feel too busy?
- [ ] Try the new **Magic Car** steering and crash slowdown on the touchscreen (D42). If steering is too twitchy or too slow, or the slowdown is too harsh or too soft, change `MG.CarTune` at the top of `js/games/car.js` and reload.
- [ ] Play **Magic Car** with the child: does the gas pedal press clearly, is steering across the road comfortable with the left arm, and is deliberately bumping things fun rather than confusing?
- [ ] Release the gas pedal mid-drive: the car should coast to a stop while the road stays lit. Does the child restart on their own, or does the stopped scene need a nudge?
- [ ] Measure **Magic Car** with **F9** on the panel after the 2026-12-01 traffic/scenery pass: note FPS, frame ms and the 3D render scale while driving at full gas. If the scale settles well below 1.0 or FPS is under ~45, report the F9 numbers; the next levers are fewer cottages/fireflies (Visual: Calm already halves them) or a smaller up! mesh.
- [ ] Judge the new traffic (bus, fire engine, ice-cream van, tractor, delivery truck, camper, repainted cars) and roadside (cottages, leafy trees, fireflies, village lights): delightful or too busy? Is crashing into the bigger vehicles still gentle?
- [ ] Look at the framed colouring page: is the cream paper easier on the eyes, and is the new reset button clear?
- [ ] Look at the red **VW up!** on the panel: do the roundel, up! badge, tall lights and hatch shape read at the child's distance? Does the lower internal resolution look acceptably soft at the play-window size?
- [ ] Judge the 3D night: guardrail, pines, warm lamps, mountains, moon/stars and headlight beams. Does it feel like a game, or still too empty/low-poly?
- [ ] Judge the faster cruise, the denser traffic, the crash combo and the six-crash sky picture; check the bursts are exciting but not startling.
- [ ] Watch the new car life with the child: do the waving verge animals delight, or pull attention off steering? Is the honk discovered and understood when a touch lands on nothing?
- [ ] Judge the rotating sky pictures: does the child follow the star flying up from a bump, and notice that each completed picture is different?
- [ ] Judge the night look: lamp obvious, play window readable, dark calm rather than gloomy. Try Visual: Calm if busy.
- [ ] Check the bottom tray: comfortable to reach, icons readable, and the height it takes does not make the lamp feel small (~78 px at 1440×900).
- [ ] Play each scene long enough to see its loop end: garden reseeds, six stars → new constellation, six photos → new album page, six crashes → a different sky picture.
- [ ] Dashboard → **Pictures** → Choose pictures folder: confirm the OS picker opens and thumbnails appear.
- [ ] Try **Picture Pairs** with the child: five pairs at once, matching hold, and that the lane layout still feels playful.
- [ ] Run **Touch test** with real hands (palm, knuckle, two contacts) and recalibrate if needed.

## Upcoming
- [ ] If exact parity with the Orange Kids Piano APK is wanted, obtain written permission for its art/audio first; the current Magic Piano is intentionally original (D31).
- [ ] Confirm permission/licence for the supplied `vw-up.glb` before public redistribution; it has no licence file in `assets/models/` (D33).
- [ ] Judge the 7.8 MB bundle on the kiosk: model load time and frame rate. If startup feels slow, ask whether a lower-poly up! or Draco compression is acceptable.
- [ ] Build `js/car3d.bundle.js` before release (`npm run build:car3d`) and commit it; verify the 2D fallback on a browser with WebGL disabled.
- [ ] Add more pictures and check the whole picture is visible (fit, not cropped).
- [ ] If Magic Car feels too busy on the panel, lower traffic density (`spawnIn`) before removing the verge friends.
- [ ] Confirm the 1.2 s "Well done!" card leaves enough time to notice the reward.
- [ ] If matching is hard, use Very large (one pair) and High reward sensitivity.
- [ ] Watch whether the child notices the constellation and album, or only the targets.
- [ ] Consider a light/dark option only if the night palette proves unsuitable.

## Unverified / blocked
- OS folder picker on the target PC (needs the machine).
- IndexedDB persistence across profile/launcher changes (use the same launcher).
- Target-hardware palm / multi-touch limits; low-end GPU cost of the 3D scene (bloom/shadows) and the 2D grain/glow pass.
- Maths check and the tray without Menu were verified on the S23+; Magic Lights has not been played with the child on the panel.
- The ad hoc LAN server and Cloudflare tunnel were only smoke-checked with HTTP 200, never used in a real session.

## Reference
- Parent guide: `README.md` (§3 for the grown-up check and tray, §4 for the games).
- Game work: `GAME_GUIDE.md`.
- Reference images: `sprites/README.md` (not app assets).
- Developer smoke tests: `tools\run-smoke-tests.ps1`.
