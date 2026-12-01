# 3D models

These GLB models are embedded into `js/car3d.bundle.js` by the build, so the
app still runs from `file://`.

- `vw-up.glb` — **player car**, supplied by the parent. Its palette uses
  `KHR_materials_pbrSpecularGlossiness`, which three.js no longer reads, so
  `src/car3d/main.js` rebuilds the materials by name and paints the body red.
  Confirm the asset's licence/permission before redistributing this folder.
- `van.glb`, `sedan.glb`, `suv.glb` — traffic, from **Kenney's Car Kit**,
  **CC0 1.0**: https://kenney.nl/assets/car-kit
  (mirror used: https://github.com/Arslan12216775/kenney_car-kit).
  License: `License.txt` in this folder.
- `hatchback-sports.glb` — the previous CC0 player car, kept for reference;
  it is no longer imported by the build.
- `colormap.png` is the Kenney palette texture (also embedded in those GLBs);
  it is kept here for reference.

No model is modified on disk; the up! paint and materials are rebuilt at load
time in `src/car3d/main.js`.

The other traffic (school bus, fire engine, ice-cream van, tractor, delivery
truck, camper) has no model file: it is built in code in `src/car3d/main.js`
(`VEHICLE_BUILDERS`) from primitive shapes, so there is no extra licence to
track. The Kenney cars are repainted at load time from a copy of their palette.

