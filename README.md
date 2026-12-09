# Magic Hand Play

A calm, colourful touchscreen play activity for a child aged 3–4 who has limited movement and control of the left arm and hand. The right side of the screen is a big round **hold button**: while it is held, the play side wakes up. Letting go fades the play side gently to black and nothing is lost — there are no failure messages, timers or scores.

The whole activity is staged as a warm, lamplit room at night: deep plum shadows, brass and amber light, and games that glow softly in the dark. The look exists to keep the screen calm and easy to read, not to add excitement.

**This is a play activity, not a treatment.** It is not medical advice and does not measure strength, recovery or progress. The settings exist so a parent or occupational therapist can decide what is appropriate.

---

## 1. Run it on Windows

No installation, no account, no internet connection needed after copying the folder.

1. Copy the whole `MagicHand` folder to the touchscreen PC (for example `C:\MagicHand`).
2. Double-click **`Launch-Kiosk.cmd`** for full-screen play.
   - It starts Microsoft Edge in kiosk mode with a dedicated profile, so extensions and toolbars stay out of the way.
   - Press **Alt + F4** to leave kiosk mode.
3. Or double-click **`Launch-Browser.cmd`** / **`index.html`** to run in a normal window (handy while testing with a mouse).

Tested with Microsoft Edge 140+ and Chrome on Windows 11. Any current Chromium-based browser will do.

> The kiosk profile lives in `%LOCALAPPDATA%\MagicHand\kiosk-profile`. Settings and recorded metrics are stored per browser profile, so use the same launcher each time to keep them.

---

## 2. First run (about two minutes)

On first launch a short calibration opens automatically:

1. **Test the hold button** — rest a hand anywhere on the big round button. It lights up.
2. **Test the play side** — touch the other side. A ring follows the contact.
3. **Both at once** — hold the button and touch the play side at the same time. This proves the screen reports two contacts.
4. **Comfortable reach** — the child touches 3–4 natural spots; the play area is fitted around them (minimum 46 % × 52 % of the screen).
5. **Targets and feel** — pick target size, touch mode and sound.
6. **Save.**

Every step can be skipped and changed later. Nothing is forced, and the child is never asked to hold a position for long.

If the touchscreen does not report palms or two fingers, calibration says so, and the dashboard suggests the workarounds (very large targets, "reward from any touch", or playing without the hold button). Software cannot override the touch panel's own limits.

---

## 3. Opening the parent dashboard

Tap the small lock in the top-right corner and solve a short maths question. The question is quick for an adult and not something a small child can stumble through. **Ctrl + Shift + P** is the keyboard shortcut.

The bar at the bottom of the play screen switches games instantly and has no settings button, so the child can change scenes but cannot reach the parent settings.

Tabs: **Play**, **Accessibility**, **Calibration**, **Touch test**, **Progress**, **Help**.

Close it with **Back to play**, **Start playing**, or **Esc**.

---

## 4. The games

| Game | What happens |
| --- | --- |
| **Magic Balloons** | Huge floating balloons. Any contact pops one into confetti and stars, with a cheerful pop. |
| **Magic Garden** | Every successful touch blooms a flower. Butterflies, a bunny, a bird and a snail appear as the garden fills. |
| **Picture Pairs** | Five pairs of your own pictures drift in lanes. Hold the same picture on both sides at once to catch it. |
| **Reach for the Stars** | Glowing stars appear only inside the reach you set. Touch one to collect it. No time limit. |
| **Magic Painting** | A colouring book: choose one of 452 line-art pictures across 18 categories, pick a colour from the palette and paint with the play-side hand while the other holds the lamp. Swipe the picture grid sideways to turn its page. The black lines stay crisp above the paint. |
| **Magic Lights** | A cause-and-effect sensory light box. Choose Slime, Plasma, Bubbles, Glow Worms, Stars or Ripples and a colour, then move a hand across the play side to make glowing effects follow it. |
| **Magic TV** | Your own videos picked from YouTube Kids. The video plays in the picture window on the left while the red **play button** on the right is held; letting go just pauses it (the screen does not darken), and the sound rises gently when it starts again. While nobody holds it, soft rings drift out from the button and a big play sign breathes over the paused video. Big thumbnails under the window switch videos; swipe the row sideways to see more. Pick up to ten videos in the grown-up menu (Play tab, **Magic TV videos**). Needs the internet and the Magic Hand launcher (see below). |
| **Magic Music** | Hold the **plug** on the right, then play a rainbow keyboard with one or both hands. Six recorded instruments — piano, guitar, harp, flute, cat voice and drums — and four Norwegian rhymes, all unlocked. Every tune or ten free notes earns a sticker on the shelf. |
| **Magic Car** | Hold the **gas pedal** on the right; steer with the other hand along a 3D moonlit road in a little red VW up!. Now and then a floating bubble on the road shows the ice-cream van: drive through it and the car transforms into the van (a bubble with the red up! turns it back; missing one is fine). A round button in the top corner of the road also switches between the two straight away. Weave past traffic: each car you overtake lights a new star in the sky, and bumping into one slows you right down for a moment. Six stars complete a sky picture. |

The bar at the bottom switches games instantly: tap an icon and the scene changes without leaving the play screen. It has no settings button.

### Magic Music: the plug and the keyboard

The hold side becomes a friendly **plug**: held, it sits in its socket and smiles; let go and it flops out on its cord and wobbles. Hold it and the rainbow keyboard wakes; let go and the keys fall quiet and dim, but the scene stays lit and play never ends in a "rest" card. That is deliberate: the music scene is the second scene (after Magic Car) where the hold side supplies power instead of switching the room off.

Touch any key with one hand or both: every key is a large target, black keys included, and several keys can sound together. The instrument rail picks **Piano**, **Guitar**, **Harp**, **Flute**, **Cat** (a cat voice singing the notes) or **Drums**; each has its own recorded notes. Tap a rhyme — **Bæ, bæ, lille lam**, **Lille Petter Edderkopp**, **Bjørnen sover** or **Ro, ro, ro din båt** — and the tune highlights the next key and plays itself while the child joins in. A finished tune (or ten free notes) drops a sticker onto the shelf; ten stickers fill it, the shelf glows and gently clears for a new one. Everything is unlocked; there is no score, timer or wrong note. Instrument notes were voiced into this build as embedded audio, so the app still runs from `file://` with no server or network.

### Magic Car: the gas pedal and the crash constellation

The hold side shows a brass-hinged **gas pedal** for this scene. The car is a little red **VW up!** in a **3D night drive**: real WebGL geometry, headlights, soft contact shadows, a metal guardrail, pines, warm lamps, distant mountains, a moon and a star field. On a machine without WebGL the older 2D version is used instead. Release the pedal and the car coasts to a stop while the play side stays lit - the pedal only sets speed, it does not switch the room off. Hold again and it pulls away. Moving the play-side hand from one side of the play area to the other steers across the road. With **Require the hold button** off (mouse fallback), the car drives by itself and the mouse steers.

Overtaking is the reward; bumping is a gentle setback (D42). Each car you pass without touching makes a soft whoosh, a golden sparkle and lights one star in the night sky; six complete a sky picture, it glows, then it fades and the drive begins again. Driving into a car drops the speed to about a third, the car wiggles, the view shakes, grey dust puffs and a soft "oops" sound plays; the other car skids to the verge. Full speed comes back over a couple of seconds, and a short grace period stops one bump from turning into several. Tapping traffic does not bump it; a deliberate tap just honks and flashes the headlights. There is no damage, no score and nothing to lose. Steering and crash feel are numbers at the top of `js/games/car.js` (`MG.CarTune`); edit and reload, no build needed.

The road is a 3D night drive rather than a wall of streetlights: a metal guardrail, pines, a few warm lamps, distant mountains and the car's two headlight beams picking out the tarmac. With **Visual: Calm**, the stars are halved and the traffic is thinner. The car renderer starts at full play-window resolution and lowers it only if the frame rate falls, with smooth upscaling.

The road is alive: verge animals wave and cheer when you overtake. The star you earn flies from the passed car up into the sky, so the cause and the reward are easy to follow. Each completed sky picture is a different pattern, so the sixth pass keeps its surprise. A touch that does not land on anything honks the horn and flashes the headlights — never a miss.

The pedal is the same control as the lamp in the other scenes; only its appearance changes here.

There is no crash. Touching another car or a roadside tree makes the car wobble, slows it briefly and tumbles the obstacle off the road. Fireflies light the six lanterns above the road; when the garland is full it glows, holds, then fades and the drive begins again. Nothing is counted or scored.

### Magic TV: YouTube videos

The play side becomes a video window with a row of big thumbnails underneath; the hold side is a red play button: holding it plays the video and letting go pauses it, without dimming the screen or showing the rest card. While it is not held, slow rings drift out from the button and a play sign breathes over the paused picture. Touching the window makes its frame glow; touching a thumbnail switches to that video. The child cannot touch YouTube itself: the player ignores touches, so YouTube's links, suggestions and comments are out of reach, and each video loops instead of ending on a screen of suggestions. The player is YouTube's privacy-enhanced (youtube-nocookie) one.

Choose the videos in the grown-up menu: **Play** tab, **Magic TV videos**, one link per line (up to ten; they sit in one row you can swipe sideways, and the video window keeps its size), then **Save videos**. Pick them on **YouTube Kids** (youtubekids.com, Share → Copy link); ordinary YouTube links also work. YouTube Kids itself refuses to be shown inside another app, so the chosen videos play in YouTube's embedded player, where the child sees only your videos. Seven starter sing-along videos are filled in (Baby Shark, Wheels on the Bus, Bath Song, Johny Johny Yes Papa, Baa Baa Black Sheep, CoComelon Baby Shark and the ChuChu TV phonics song); replace them with your own.

This is the only game that uses the internet. YouTube refuses to play inside a page opened as a file (its "error 153"), so videos play only when the app is opened at `http://localhost:47615/`, which the PC launcher (`pc\Start-MagicHand.cmd`, section 12) now does by itself. `Launch-Kiosk.cmd` and `Launch-Browser.cmd` still open the file and show a short note in the video window instead. Because the browser keeps settings and pictures per address, the first start at the new address begins with fresh settings and an empty picture folder; set them up once more.

### Magic Lights: the sensory light box

The play side becomes a soft, dark light box. A small grid button in the corner opens six effects — **Slime**, **Plasma**, **Bubbles**, **Glow Worms**, **Stars** and **Ripples** — and the palette along the bottom offers eight colours plus **Rainbow**. Move a hand across the box and the effect follows it: slime blobs spread and settle, bubbles rise, worms swim after the hand, stars fall, ripples expand and plasma blooms. Nothing is counted, timed or failed. While the **Require the hold button** setting is on, the other hand holds the lamp as usual; with it off the scene takes the whole window.

Picture Pairs uses whatever photos or drawings you put in its folder (see section 8). Until you choose pictures, it uses friendly built-in doodles.

### Picture Pairs: choosing pictures

1. Open the parent dashboard → **Pictures**.
2. Press **Choose pictures folder** and pick a folder of JPG/PNG photos or drawings.
3. Pictures are copied into this browser (downscaled to 512 px, stored in IndexedDB). Nothing is uploaded.
4. **Clear pictures** removes them and returns to the built-in doodles.

In the game five pairs appear at once; each picture appears twice, once on the left side and once on the right side, and drifts slowly in its own lane. A picture is never shown in two pairs at once, so the copy to match is never ambiguous. The child catches it by holding one copy with each hand at the same time, for about 0.3–0.55 s depending on reward sensitivity. Holding two different pictures does nothing. The lamp/switch is not used in this scene, so both sides are active at once.

### How touches become rewards

- **New touch** (default): each fresh contact gives one reward. Sweeping the hand further than a short threshold (≈9 % of the play area at High sensitivity) gives another, so a swipe works too.
- **Continuous**: while the hand stays on the play side, a reward arrives every 0.34–0.78 s depending on reward sensitivity.
- **Dwell**: hold still for the configured time (0.25–3 s). A ring around the contact shows the wait.

"Reward from any touch" (on by default) makes the nearest target respond even if the contact is not exactly on it. Together with large targets this means one contact always produces a visible and audible reward.

### The hold button, pause and the lamp

- While a contact is inside the hold area, the play side is lit and that contact can never count as a play-side touch, even if the hand drifts across the middle.
- Letting go keeps the game running for the **pause delay** (default 1.2 s), then fades the play side gently to black, as if the lamp went out. Holding again brings it straight back. There is no failure message.
- The hold requirement can be turned off entirely in **Accessibility → Require the hold button**. The play area then takes the whole window (minus the scene tray) and the lamp panel is hidden, so the game runs full-screen with only the tray and the corner lock left.
- The hold button can be drawn as a **big round button** (default) or a **hand rest**, and the whole layout can be **swapped** left/right. In **Magic Car** it is drawn as a **gas pedal** instead; it is the same control, but there it only sets speed — letting go coasts the car and leaves the scene lit. In **Magic Music** it is a **plug**; letting go silences the keys without dimming the scene.

---

## 5. Settings worth knowing

**Accessibility tab**

- Target size: Very large / Large / Medium (balloons reach ~40 % of the play area's short side at "Very large").
- Play area: width, height, distance from the edge, vertical position, plus a live preview. The hold side is capped at about a quarter of the screen width; the play side takes the remaining space.
- Swap sides: put the play area on the other half (the button moves too).
- Touch activation: New touch / Continuous / Dwell, and dwell time.
- Reward sensitivity: Low / Medium / High — changes hit radius and how quickly continuous rewards arrive.
- Reward from any touch: on/off.
- Star reach: 1 (closest to the button) to 5 (furthest across) — **only the parent moves this**. The game never increases reach automatically.
- Animation speed: Still / Slow / Normal (background motion; reward animations stay short).
- Visual stimulation: Calm / Standard (Calm = softer colours, fewer particles, fewer butterflies).
- Sound: Off / Quiet / Normal, plus a test button.
- On-screen words: show/hide the small "Hold" label.

**Play tab** — game selection and session length (2 / 5 / 10 min / Unlimited). No countdown is shown; at the end the game slows down and shows "Well done!", then returns to the ready screen about a second after hands are lifted.

**Progress tab** — local interaction metrics: sessions, active play time, rewards, contacts, longest sustained contact, rough hand-travel distance and a heat map of contact positions.

> These are interaction counts only. They are **not** measures of strength, motor recovery or therapeutic progress, and they are not medical advice. Nothing is uploaded and no names, ages or photos are recorded.

**Touch test tab** — a live panel showing every contact the browser receives, with type and reported size. Use it to check whether this specific screen reports a palm, a knuckle, and two contacts at once. Record the result there; the app remembers the maximum number of simultaneous contacts it has seen.

---

## 6. Testing on the real touchscreen

1. Open **Touch test**. Put one finger on the panel → one dot.
2. Put the whole hand flat → a dot should appear. If it does not, the panel rejects palm-sized contacts.
3. Try a knuckle and the side of the hand.
4. Hold the button with one hand and touch the play side with the other → **two dots at the same time**.
5. Open a game, hold the button, then touch the play side once. You should get a reward from that single contact.
6. Release the button → the play side fades to black (light off), and holding again brings the game back.
7. Tap the top-right lock, solve the maths question → the dashboard should open. **Cancel** must return to play.

Known hardware limits (not fixable in software):

- Windows touch drivers may reject palm contacts, report them as a mouse, or cap simultaneous touches.
- Edge/Chrome receive only what Windows reports; `pointerType` and contact width are often approximate.
- Very old PCAP panels may not report a second contact while the first is held.

Workarounds: very large targets, "Reward from any touch", dwell activation, or playing without the hold button.

---

## 7. Mouse fallback

A mouse is a single pointer, so it cannot hold the button and play at the same time. For desk testing, turn **Require the hold button** off in Accessibility — then any click on the play side counts. Everything else works identically, so this is a quick way to try every game.

---

## 8. On a phone or tablet (preview)

The app works in a mobile browser, but a phone is a preview: the layout is made for a large landscape touchscreen. Rotate the phone to landscape.

**Android cannot open a downloaded HTML file directly.** Tapping `index.html` opens a `content://media/...` URI, which Chrome refuses to render (blank page). Use a small local server instead — it also makes settings persist, because `localStorage` works over `http://`.

1. Extract `MagicHand.zip` so you have `Download/MagicHand/index.html`.
2. In Termux (once): `termux-setup-storage`, then allow access.
3. Then:
   ```sh
   cd ~/storage/downloads/MagicHand
   busybox httpd -f -p 8080
   ```
4. Open `http://localhost:8080` in Chrome. Add to the home screen if you like.
5. Stop the server with Ctrl+C in Termux.

If the folder is elsewhere, `cd` to it instead. `python -m http.server 8080` works the same if Python is installed.

On a phone, either turn **Require the hold button** off (one finger can play) or use two fingers for hold + play.

---

## 9. Practical notes

- **Diagnostics:** press **F9** to toggle a small overlay showing FPS, frame time, canvas/DPR, play/hold sizes, particle counts, heap use and, in the 3D car, its render scale and draw calls. Press F9 again to hide it.
- **No scrolling or zooming during play:** `touch-action: none`, no `click` handlers for gameplay, context menus and text selection are suppressed. Browsers may still allow edge-swipe gestures in windowed mode; kiosk mode removes them.
- **Lost contacts:** pointer cancellation, window blur and tab changes clear all tracked contacts, so the lamp cannot get stuck on.
- **Screen sleep:** the app asks for a screen wake lock while a session runs (where the browser supports it).
- **Fullscreen:** the dashboard's Fullscreen button uses the browser API; the kiosk launcher is more reliable.
- **Reset:** "Reset all settings" in Accessibility restores defaults. "Delete recorded metrics" in Progress clears only the metrics.
- **Data location:** browser local storage for this page (per profile). Clearing browser data removes settings and metrics.

---

## 10. Project layout
```
index.html            page shell + script order
styles.css            dashboard styling (night-lamp design system)
icon.svg              app icon, drawn as vector (no binary assets)
manifest.webmanifest  installable-app metadata (only linked over http(s))
js/util.js            helpers, colour, storage
js/theme.js           shared visual language: palette, grain, panels, cards
js/icons.js           shared game / action icons (inline SVG)
js/audio.js           synthesised WebAudio sounds (no audio files)
js/settings.js        settings model + local interaction metrics
js/zones.js           play / hold layout maths
js/input.js           Pointer Events multi-touch source (Map of pointers)
js/fx.js              capped particle / ring effects
js/games/base.js      shared game base
js/games/balloons.js  Magic Balloons
js/games/garden.js    Magic Garden
js/games/stars.js     Reach for the Stars
js/games/painting.js  Magic Painting
js/pictures.js        local picture folder (IndexedDB)
js/games/photos.js     Picture Pairs
js/games/piano.js      Magic Music (id `piano`)
src/car3d/main.js      Magic Car 3D source (build: npm run build:car3d)
js/car3d.bundle.js     generated Magic Car 3D bundle (committed)
js/games/car.js        Magic Car 2D fallback (no WebGL)
js/games/sensory.js    Magic Lights sensory scene
js/games/youtube.js    Magic TV (YouTube player, id `youtube`)
js/games/registry.js   game factory + titles (the bottom tray uses them)
js/ui.js              parent / therapist dashboard
js/calibration.js     guided calibration
js/tray.js            bottom scene switcher (no settings entry)
js/app.js             shell: lamp, sessions, pointer routing, rendering

GAME_GUIDE.md         developer map for adding or changing games
```

No build step, no dependencies, no network calls. All graphics are drawn with Canvas 2D and all sound is synthesised at runtime.

---

## 11. Quick troubleshooting

- **No sound:** click/touch once anywhere (browsers require a gesture), then check the Sound setting and the Windows volume mixer per-app level.
- **Dashboard will not open:** tap the lock again, or use Ctrl + Shift + P.
- **Layout looks odd after changing monitors:** the layout recalculates on resize; re-run calibration or press F5.
- **Game dims immediately:** the button contact is not being reported. Check Touch test; if the panel does not report the hold, turn off the hold requirement.
- **A contact sticks:** lift all hands, click elsewhere, or press F5. Contacts are also cleared when the window loses focus.
- **Settings do not persist:** the launcher must use the same browser profile (use `Launch-Kiosk.cmd`).

---

## 12. Touchscreen PC auto-update

The `pc/` folder sets the PC up as a self-updating kiosk: it clones the public repo over HTTPS into `C:\MagicHand`, installs a desktop shortcut and a launcher that pulls the latest commit before starting. If the PC is offline it launches the local copy; if the new commit is missing files it rolls back; it never updates while the kiosk is open.

See `pc/README.md` for the one-time setup and the update flow.
