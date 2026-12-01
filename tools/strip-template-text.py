"""strip-template-text: remove printed captions/labels from the colouring templates.

Summary: erases the bilingual caption in the top-right of animal/food/transport
templates ("Dog - Perro"), the coloured shape names on shapes01 and the number
words on numbers12. Letter/number tracing sheets keep their letters because
those letters are the picture.
Params:  --art DIR      template root (default assets/art)
         --debug DIR    optional; writes before/after crops for review
         --dry-run      report only
Effects: rewrites the affected PNGs in place (palette and alpha preserved).
Output:  one JSON object {"changed": n, "files": [...]}.
Example: python3 tools/strip-template-text.py --debug /tmp/strip
Idempotent: a stripped file has no caption left, so a re-run changes nothing.
Needs:   Pillow, numpy, scipy (build-time only; the kiosk never runs this).
"""
import argparse
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

CAPTION_SETS = {
    'animales': None,          # every file
    'food': None,
    'transports': range(1, 21),
}


def load(path):
    im = Image.open(path)
    im.load()
    return im


def alpha_of(im):
    return np.array(im.convert('RGBA'))[..., 3]


def same_row(a, b):
    top = max(a['y0'], b['y0'])
    bottom = min(a['y1'], b['y1'])
    return bottom - top >= 0.6 * min(a['h'], b['h'])


def caption_mask(rgba):
    """Pixels of the caption line in the upper part of the picture, or None."""
    H, W = rgba.shape[:2]
    ink = rgba[..., 3] > 30
    lab, n = ndimage.label(ink, structure=np.ones((3, 3)))
    if n == 0:
        return None
    objs = ndimage.find_objects(lab)
    cands = []
    for i, sl in enumerate(objs):
        y0, y1 = sl[0].start, sl[0].stop
        x0, x1 = sl[1].start, sl[1].stop
        h, w = y1 - y0, x1 - x0
        if y1 > 0.22 * H or h > 0.09 * H or w > 0.25 * W:
            continue
        if (x0 + x1) / 2 < 0.30 * W:
            continue
        cands.append({'id': i + 1, 'x0': x0, 'x1': x1, 'y0': y0, 'y1': y1,
                      'cy': (y0 + y1) / 2, 'h': h})
    if not cands:
        return None
    # Baseline band: the letter-sized candidates (not accents/dots) that share
    # a row with the most members, measured by their bottom edge.
    letters = [c for c in cands if c['h'] >= 0.022 * H]
    if not letters:
        return None
    best = None
    for c in letters:
        band = [d for d in letters if same_row(c, d)]
        score = len(band)
        if best is None or score > best[0] or (score == best[0] and max(d['x1'] for d in band) > best[2]):
            best = (score, band, max(d['x1'] for d in band))
    band = sorted(best[1], key=lambda d: -d['x1'])
    # Chain leftwards from the right-most letter while gaps stay word-sized.
    gap = 0.06 * W
    line = [band[0]]
    left = band[0]['x0']
    for c in band[1:]:
        if c['x1'] >= left - gap:
            line.append(c)
            left = min(left, c['x0'])
    lx0 = min(c['x0'] for c in line)
    lx1 = max(c['x1'] for c in line)
    ly0 = min(c['y0'] for c in line)
    ly1 = max(c['y1'] for c in line)
    capH = ly1 - ly0
    # Caption sits near the top-right edge; anything else is not a caption.
    if lx1 < 0.80 * W or ly0 > 0.12 * H or lx1 - lx0 < 0.04 * W:
        return None
    ids = {c['id'] for c in line}
    # Accents, dots, hyphens and descender pieces inside the line's box.
    for c in cands:
        if c['id'] in ids:
            continue
        if c['x0'] >= lx0 - 2 and c['x1'] <= lx1 + 2 and c['y0'] >= ly0 - capH * 0.6 and c['y1'] <= ly1 + capH * 0.6:
            ids.add(c['id'])
    mask = np.isin(lab, list(ids))
    return grow(mask, lab, ids, 2)


def grow(mask, lab, ids, px):
    """Dilate the mask to take the faint anti-aliased fringe, never into other ink."""
    grown = ndimage.binary_dilation(mask, iterations=px)
    other = (lab > 0) & ~np.isin(lab, list(ids))
    return grown & ~ndimage.binary_dilation(other, iterations=1) | mask


def coloured_text_mask(rgba):
    """shapes01: the names are printed in blue/green over black dashed shapes."""
    rgb = rgba[..., :3].astype(int)
    a = rgba[..., 3]
    sat = rgb.max(-1) - rgb.min(-1)
    col = (a > 10) & (sat > 40)
    if not col.any():
        return None
    return ndimage.binary_dilation(col, iterations=2) & (a > 0) & ~((sat < 25) & (rgb.max(-1) < 90) & (a > 200))


def small_words_mask(rgba):
    """numbers12: small number words under each big digit card."""
    H, W = rgba.shape[:2]
    ink = rgba[..., 3] > 30
    lab, n = ndimage.label(ink, structure=np.ones((3, 3)))
    ids = set()
    for i, sl in enumerate(ndimage.find_objects(lab)):
        h = sl[0].stop - sl[0].start
        w = sl[1].stop - sl[1].start
        if h <= 0.045 * H and w <= 0.06 * W:
            ids.add(i + 1)
    if not ids:
        return None
    mask = np.isin(lab, list(ids))
    return grow(mask, lab, ids, 1)


def erase(im, mask):
    if im.mode == 'P':
        idx = np.array(im)
        t = im.info.get('transparency')
        if isinstance(t, int):
            clear = t
        elif isinstance(t, (bytes, bytearray)):
            clear = next((i for i, v in enumerate(t) if v == 0), None)
        else:
            clear = None
        if clear is None:
            raise ValueError('palette image without a transparent index')
        idx[mask] = clear
        out = Image.fromarray(idx, 'P')
        out.putpalette(im.getpalette())
        out.info['transparency'] = t
        return out
    rgba = np.array(im.convert('RGBA'))
    rgba[mask] = 0
    return Image.fromarray(rgba, 'RGBA')


def save(im, path):
    kw = {'optimize': True}
    if im.mode == 'P' and 'transparency' in im.info:
        kw['transparency'] = im.info['transparency']
    im.save(path, **kw)


def targets(art):
    for cat, nums in CAPTION_SETS.items():
        d = os.path.join(art, cat)
        for f in sorted(os.listdir(d)):
            num = int(''.join(ch for ch in f if ch.isdigit()) or 0)
            if nums is None or num in nums:
                yield os.path.join(d, f), caption_mask
    yield os.path.join(art, 'shapes', 'shapes01.png'), coloured_text_mask
    yield os.path.join(art, 'numbers', 'numbers12.png'), small_words_mask


def debug_pair(before, after, mask, path):
    ys, xs = np.where(mask)
    pad = 12
    box = (max(0, xs.min() - pad), max(0, ys.min() - pad),
           min(before.width, xs.max() + pad), min(before.height, ys.max() + pad))
    tiles = []
    for im in (before, after):
        rgba = im.convert('RGBA')
        bg = Image.new('RGBA', rgba.size, (255, 255, 255, 255))
        bg.alpha_composite(rgba)
        tiles.append(bg.convert('RGB').crop(box))
    w, h = tiles[0].size
    sheet = Image.new('RGB', (w, h * 2 + 4), (255, 0, 0))
    sheet.paste(tiles[0], (0, 0))
    sheet.paste(tiles[1], (0, h + 4))
    sheet.save(path)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--art', default='assets/art')
    ap.add_argument('--debug')
    ap.add_argument('--dry-run', action='store_true')
    a = ap.parse_args()
    changed, missed = [], []
    if a.debug:
        os.makedirs(a.debug, exist_ok=True)
    for path, fn in targets(a.art):
        im = load(path)
        rgba = np.array(im.convert('RGBA'))
        mask = fn(rgba)
        if mask is None or not mask.any():
            missed.append(os.path.basename(path))
            continue
        out = erase(im, mask)
        if a.debug:
            debug_pair(im, out, mask, os.path.join(a.debug, os.path.basename(path)))
        if not a.dry_run:
            save(out, path)
        changed.append(os.path.basename(path))
    print(json.dumps({'changed': len(changed), 'unchanged': len(missed)}))
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except Exception as e:  # noqa: BLE001
        print(json.dumps({'error': str(e)}))
        sys.exit(1)
