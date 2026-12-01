# Reference images (not app assets)

`images.jpg` (book cover) and the `MV5B…jpg` poster are **reference only**. They
are copyrighted artwork and are not loaded by the app, not packaged in the
delivery, and must not be redistributed with the project.

The Three Goats/troll scene that once drew inspiration from these stills has been
removed from the app; the reference files remain here for history only. No pixel
from these files was ever copied into the app.

If licensed, isolated character images ever arrive:

1. Put them in this folder with clear names and a licence note.
2. Add an image loader to the game (and update `DECISIONS.md` D7, which currently
   forbids binary assets).
3. Keep a procedural fallback for `file://` and for missing files.

Do not crop these covers into sprites: they contain title text, logos and other
characters, and the resolution is too low for the animations the scene needs.
