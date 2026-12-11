#!/usr/bin/env python3
"""Plain copies of the puck's colour pictures for painting, and painted copies put back together.

The game's two colour textures of the puck carry two things in one file: the colour, and a
see-through layer that is not transparency but the line work (MEASURED 2026-12-10: 0 in 95% of the
pixels). A paint program shows such a file nearly empty and may throw away the colour under the
see-through pixels. So:

  split   runtime/puck-textures/original/<name>.png  ->  runtime/puck-textures/to-paint/<name>.png
          (the colour alone, no see-through layer) and to-paint/<name>-lines.png (the line layer as
          a grey picture). Only pictures whose see-through layer varies are split; the masks are
          plain pictures already. Refuses pictures that are enlargements of a smaller copy unless
          --even-if-soft is given. Also writes "READ ME.txt" beside the folders.
  tint    an automatic first pass until the owner paints, of the TOP HALF only (TOP_HALF below:
          the half with the chevron, T_DualityPuck_BCL): for alpha, beta, omega that colour picture
          of original/ recoloured by numbers  ->  runtime/puck-textures/auto/<body>/<name>.png
          (RGB, no see-through layer). Every other colour picture (the other half,
          T_DualityPuck_BCL_02) is left out: it keeps the game's colour (the owner's words,
          2026-12-10: "only the top half of the puck should be the new color. and the light in the
          middle. the bottom or right half should be the original color."). Only the shell's paint
          changes: the pixels of the picture's dominant hue band (see tint_plan below for how it is
          found and with what numbers); every other pixel is left byte for byte as it is. Each
          changed pixel keeps its shading (its brightness relative to the band's brightest) and
          takes the body's colour at full saturation. Existing auto/ files are kept unless --again
          is given. Never writes into alpha/, beta/ or omega/ (the owner's folders).
  merge   for alpha, beta, omega: <body>/<name>.png (the painted colour; its own see-through layer,
          if it has one, is ignored) plus the line layer (<body>/<name>-lines.png if there is one,
          else the original's)  ->  runtime/puck-textures/ready/<body>/<name>.png, the file the
          game loads. For the top half only: where the owner's folder has no painted copy,
          auto/<body>/<name>.png is taken if tint made one (said in its line: "automatic first
          pass"); the owner's file always wins. Every other picture is made ONLY from the owner's
          painted copy, never from auto/ (an automatic file of it left by an earlier tint is not
          used). A picture with neither is left out (the game's own stays); a ready file of it
          left by an earlier merge is removed (said in its line). merge removes nothing but its
          own .png files in ready/<body>/ and writes only there.

Everything is read and written under runtime/puck-textures/ only (git-ignored); nothing of the
pictures goes anywhere else, and the replies here are numbers and names. An existing file is not
overwritten by split or tint unless --again is given; merge always rebuilds its own ready/ files.
Nothing here ever writes into the owner's folders alpha/, beta/, omega/ (split only makes them).

Usage:
  python tools/prepare-puck-textures.py <project folder> split [--again] [--even-if-soft]
  python tools/prepare-puck-textures.py <project folder> tint [alpha] [beta] [omega] [--again]
  python tools/prepare-puck-textures.py <project folder> merge [alpha] [beta] [omega]
  python tools/prepare-puck-textures.py --self-test
Exit code 0: done with nothing marked "!!".  1: something marked.  2: wrong call.
"""
import importlib.util
import os
import shutil
import struct
import sys
import tempfile
import zlib

HERE = os.path.dirname(os.path.abspath(__file__))
_spec = importlib.util.spec_from_file_location('check_puck_textures', os.path.join(HERE, 'check-puck-textures.py'))
chk = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(chk)

BODIES = ('alpha', 'beta', 'omega')
LINES = '-lines'
# The colour pictures of the puck's top half (the half with the chevron; INFERRED from the order of the hues in
# threebody8's picture 001, see FIRST-PRINCIPLES.md, December 11): the only ones tint makes and the only ones merge takes
# from auto/. Every other colour picture (T_DualityPuck_BCL_02) keeps the game's colour unless the owner paints it.
TOP_HALF = ('T_DualityPuck_BCL.png',)
README = """The puck's pictures (written by the game itself; they stay in this folder)

The puck has two halves, and each half has its own picture:
  T_DualityPuck_BCL     the top half, the one with the arrow mark. It takes the colour of the
                        body the puck will move to. The light in the middle of the puck is
                        meant to take that colour too: the computer sets it, there is no
                        picture to paint for it (still being tested).
  T_DualityPuck_BCL_02  the other half. It keeps the game's own colour, unless you paint it.

original\\   the game's own textures, exactly as the game wrote them. Do not change these.
to-paint\\   plain copies to start from:
              <name>.png        the colour (this is what you recolour)
              <name>-lines.png  the line work as a grey picture (white = line). Leave it alone
                                unless you want to change the lines themselves.
alpha\\      your painted copies for Alpha (yellow), with the SAME file names as in to-paint.
             Paint T_DualityPuck_BCL for the top half. Put a painted T_DualityPuck_BCL_02 here
             only if you want the other half to change colour too.
beta\\       the same for Beta (blue)
omega\\      the same for Omega (red)
auto\\       a first try at the top half only, made by the computer, used for a body only where
             your folder has no painted top half. Your copy always wins.
ready\\      made by tools\\prepare-puck-textures.py from your copies; the game loads these.
             Do not edit them: they are rebuilt each time.

Keep the size (the same width and height as the copy you started from) and save as an ordinary
8-bit PNG (not indexed, not interlaced). Transparency in your file is ignored: the line layer
comes from <name>-lines.png (yours if you put one beside your painted copy, else the game's).
A picture you do not paint keeps the game's own look for that body.
"""


def write_png(path, w, h, ctype, pixels):
    """An 8-bit PNG without filtering, written beside its place first and then moved into it."""
    bpp = chk.CHANNELS[ctype]
    stride = w * bpp
    assert len(pixels) == h * stride, (len(pixels), h * stride)
    raw = b''.join(b'\x00' + bytes(pixels[y * stride:(y + 1) * stride]) for y in range(h))

    def chunk(kind, body):
        return struct.pack('>I', len(body)) + kind + body + struct.pack('>I', zlib.crc32(kind + body) & 0xffffffff)
    data = (chk.SIG + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, ctype, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(raw, 6)) + chunk(b'IEND', b''))
    tmp = path + '.part'
    with open(tmp, 'wb') as f:
        f.write(data)
    os.replace(tmp, path)
    return len(data)


def load(path):
    """(info, None) or (None, why): a picture whose pixels this tool can take."""
    try:
        with open(path, 'rb') as f:
            data = f.read()
        info = chk.read_png(data)
    except (OSError, chk.Bad) as e:
        return None, 'cannot be read as a whole PNG (%s)' % e
    if info['pixels'] is None:
        return None, '%s: save it as an ordinary 8-bit PNG, not indexed, not interlaced' % info['why']
    return info, None


def colour_of(info):
    """The picture's colour as RGB bytes, whatever kind it is."""
    px, ch, n = info['pixels'], chk.CHANNELS[info['ctype']], info['width'] * info['height']
    out = bytearray(3 * n)
    if ch >= 3:
        out[0::3], out[1::3], out[2::3] = px[0::ch], px[1::ch], px[2::ch]
    else:
        out[0::3] = out[1::3] = out[2::3] = px[0::ch]
    return out


def see_through_of(info):
    """The see-through layer as bytes, or None when the picture has none."""
    ch = chk.CHANNELS[info['ctype']]
    return bytes(info['pixels'][ch - 1::ch]) if ch in (2, 4) else None


def grey_of(info):
    """A line picture as one plane: the grey itself, or the green of a colour picture."""
    ch = chk.CHANNELS[info['ctype']]
    return bytes(info['pixels'][(1 if ch >= 3 else 0)::ch])


def base_of(root):
    return os.path.join(root, 'runtime', 'puck-textures')


def colour_originals(base):
    """{file name: info} for the original pictures whose see-through layer varies; plus the lines printed."""
    found, lines, bad = {}, [], 0
    folder = os.path.join(base, 'original')
    if not os.path.isdir(folder):
        return found, ['!! no folder runtime/puck-textures/original'], 1
    for name in sorted(os.listdir(folder)):
        if not name.lower().endswith('.png'):
            continue
        info, why = load(os.path.join(folder, name))
        if info is None:
            lines.append('!! original/%s %s' % (name, why))
            bad += 1
            continue
        layer = see_through_of(info)
        if layer is None or min(layer) == max(layer):
            lines.append('   original/%s: a plain picture already (no see-through layer that varies); not split' % name)
            continue
        found[name] = info
    return found, lines, bad


def split(root, again=False, even_if_soft=False):
    base = base_of(root)
    found, lines, bad = colour_originals(base)
    for line in lines:
        print(line)
    out = os.path.join(base, 'to-paint')
    made = 0
    for name, info in found.items():
        factor = chk.file_magnification(info)['factor']
        if factor is not None and factor > 1 and not even_if_soft:
            print('!! original/%s is enlarged %d times from a smaller copy: not split (a soft picture is no start for painting); '
                  '--even-if-soft splits it all the same' % (name, factor))
            bad += 1
            continue
        os.makedirs(out, exist_ok=True)
        stem = name[:-4]
        w, h = info['width'], info['height']
        for target, ctype, pixels, what in ((stem + '.png', 2, colour_of(info), 'the colour'),
                                            (stem + LINES + '.png', 0, see_through_of(info), 'the line layer')):
            path = os.path.join(out, target)
            if os.path.exists(path) and not again:
                print('   to-paint/%s is there already: left as it is (--again writes it anew)' % target)
                continue
            size = write_png(path, w, h, ctype, pixels)
            made += 1
            print('   to-paint/%s  %s of original/%s  %d x %d  %s bytes%s'
                  % (target, what, name, w, h, format(size, ','), ('  (SOFT: enlarged %d times)' % factor) if factor and factor > 1 else ''))
    # The note speaks of to-paint: it is written only once that folder holds a picture.
    if os.path.isdir(out) and any(n.lower().endswith('.png') for n in os.listdir(out)):
        note = os.path.join(base, 'READ ME.txt')
        with open(note, 'w', encoding='ascii', newline='\r\n') as f:
            f.write(README)
        for body in BODIES:
            os.makedirs(os.path.join(base, body), exist_ok=True)
    print('RESULT: %d file(s) written into runtime/puck-textures/to-paint%s' % (made, '' if not bad else '; %d line(s) marked !!' % bad))
    return 0 if not bad else 1


# ---- tint: the automatic first pass
# The shell's colour for each body in linear 0..1, MEASURED on the owner's three reference pictures
# (tools/pending/three-body/reference/puck-yellow, -blue, -red; 2026-12-10): of the pixels with a largest channel of
# 100 or more and a chroma of at least half of it, the most common hue (yellow 51, blue 209, red 359 degrees; 90,
# 84 and 100 percent of those pixels lie within 6 degrees of it) and the median sRGB colour of that band:
# (254, 216, 3), (0, 131, 254), (250, 26, 29). The first version used the light colours of
# mod/three-body-colours.js instead (hues 60, 194 and 0), which are the glow's, not the shell's: the blue came out
# nearer to cyan than the owner's picture.
TARGETS = {'alpha': (0.9911, 0.6867, 0.0009), 'beta': (0.0, 0.227, 0.9911), 'omega': (0.956, 0.0103, 0.0123)}
AUTO = 'auto'
# How the shell's paint is found (8-bit sRGB units; hue in degrees of the ordinary HSV hue):
MIN_VALUE = 16        # a pixel whose largest channel is below this is too dark to have a hue: never changed
MIN_CHROMA = 4        # chroma = largest channel - smallest; at or below this a pixel counts as grey: never changed
FULL_CHROMA = 12      # from this chroma up a pixel of the band is changed fully; between 4 and 12 in proportion
BAND_FLOOR = 0.01     # the band: from the peak 1-degree hue bin outwards on each side, as far as bins holding at
                      # least this share of the peak bin go, stepping over at most BAND_GAP bins below it in a row
                      # (hues computed from 8-bit values leave some 1-degree bins empty); counted over pixels with
                      # chroma >= FULL_CHROMA and value >= MIN_VALUE
BAND_GAP = 4
HUE_MARGIN = 6.0      # outside the band the change fades to nothing over this many degrees
TOP_SHARE = 0.995     # shading: the band pixel at this point of the brightness order maps to the full body colour


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def _enc(x):
    x = min(max(x, 0.0), 1.0)
    return x * 12.92 if x <= 0.0031308 else 1.055 * x ** (1 / 2.4) - 0.055


LIN = [_lin(i / 255.0) for i in range(256)]
ENC_STEPS = 4096
ENC = bytes(int(round(255 * _enc(i / (ENC_STEPS - 1)))) for i in range(ENC_STEPS))


def _byte(x):
    return ENC[int(round(min(max(x, 0.0), 1.0) * (ENC_STEPS - 1)))]


def _hue(r, g, b):
    """The HSV hue in degrees, or None for a grey."""
    mx, mn = max(r, g, b), min(r, g, b)
    d = mx - mn
    if d == 0:
        return None
    if mx == r:
        h = ((g - b) / d) % 6
    elif mx == g:
        h = (b - r) / d + 2
    else:
        h = (r - g) / d + 4
    return 60.0 * h


def _sat(r, g, b):
    mx = max(r, g, b)
    return (mx - min(r, g, b)) / mx if mx else 0.0


def _hue_distance(h, lo, hi):
    """Degrees from the hue h (0..360) to the band [lo, hi] (0 inside), round the circle; lo may be below 0 and hi
    above 360 when the band crosses 0 degrees."""
    best = 360.0
    for x in (h - 360.0, h, h + 360.0):
        best = min(best, 0.0 if lo <= x <= hi else (lo - x if x < lo else x - hi))
    return best


def tint_plan(counts):
    """From {(r, g, b): count}: the band, the brightness that maps to full colour, and per colour its weight.
    Returns (plan, weights) where weights maps a colour to (w, level) for the colours that change (w > 0)."""
    hist = [0] * 360
    for (r, g, b), c in counts.items():
        if max(r, g, b) >= MIN_VALUE and max(r, g, b) - min(r, g, b) >= FULL_CHROMA:
            hist[int(_hue(r, g, b)) % 360] += c
    peak = max(range(360), key=lambda k: hist[k])
    if hist[peak] == 0:
        return {'band': None}, {}
    floor = hist[peak] * BAND_FLOOR
    lo = hi = peak
    while peak - lo < 179:
        step = next((d for d in range(1, BAND_GAP + 2) if hist[(lo - d) % 360] >= floor), None)
        if step is None or peak - (lo - step) >= 179:
            break
        lo -= step
    while hi - peak < 179:
        step = next((d for d in range(1, BAND_GAP + 2) if hist[(hi + d) % 360] >= floor), None)
        if step is None or (hi + step) - peak >= 179:
            break
        hi += step
    band = (lo, hi + 1)   # the bins lo..hi cover the hues [lo, hi + 1) degrees (lo below 0 when it crosses 0)
    blo, bhi = float(lo), float(hi + 1)

    def weight(r, g, b):
        mx, mn = max(r, g, b), min(r, g, b)
        if mx < MIN_VALUE or mx - mn <= MIN_CHROMA:
            return 0.0
        cw = min(1.0, (mx - mn - MIN_CHROMA) / float(FULL_CHROMA - MIN_CHROMA))
        hw = max(0.0, 1.0 - _hue_distance(_hue(r, g, b), blo, bhi) / HUE_MARGIN)
        return cw * hw
    weights, full = {}, []
    for col, c in counts.items():
        w = weight(*col)
        if w > 0:
            level = LIN[max(col)]
            weights[col] = (w, level)
            if w >= 1.0:
                full.append((level, c))
    full.sort()
    total = sum(c for _, c in full)
    top, seen = None, 0
    for level, c in full:
        seen += c
        if seen >= TOP_SHARE * total:
            top = level
            break
    if not top:
        top = max((lv for lv, _ in full), default=1.0) or 1.0
    in_band = sum(c for _, c in full)
    return {'band': band, 'peak': peak, 'top-level': top, 'band-pixels-full': in_band}, weights


def tint_colours(weights, top, target):
    """{colour: new colour} for the colours that change: the body's colour, scaled by the pixel's own brightness
    (its largest channel, linear) over the band's 'top' brightness, mixed by the weight with the colour it had."""
    out = {}
    for col, (w, level) in weights.items():
        k = min(1.0, level / top)
        new = []
        for ch in range(3):
            was = LIN[col[ch]]
            new.append(_byte((1.0 - w) * was + w * target[ch] * k))
        out[col] = tuple(new)
    return out


def _stats(counts, mapping=None):
    """Mean colour (sRGB bytes) and mean HSV saturation over every pixel, after the mapping if given."""
    n = s = 0
    acc = [0, 0, 0]
    for col, c in counts.items():
        x = mapping.get(col, col) if mapping is not None else col
        n += c
        for ch in range(3):
            acc[ch] += x[ch] * c
        s += _sat(*x) * c
    return [round(a / n, 1) for a in acc], round(s / n, 3)


def tint(root, bodies, again=False):
    base = base_of(root)
    found, lines, bad = colour_originals(base)
    for line in lines:
        if line.startswith('!!'):
            print(line)
    made = 0
    for name, info in found.items():
        if name not in TOP_HALF:
            print('%s: not the top half: no automatic pass (it keeps the game\'s colour unless the owner paints it)' % name)
            continue
        rgb = colour_of(info)
        w, h = info['width'], info['height']
        n = w * h
        planes = (rgb[0::3], rgb[1::3], rgb[2::3])
        counts = {}
        for key in zip(*planes):
            counts[key] = counts.get(key, 0) + 1
        plan, weights = tint_plan(counts)
        if plan['band'] is None:
            print('!! original/%s: no coloured pixels: nothing to tint' % name)
            bad += 1
            continue
        changed_colours = {c: counts[c] for c in weights}
        changed = sum(changed_colours.values())
        full = plan['band-pixels-full']
        print('%s: band of the shell\'s paint hue %d to %d degrees (peak %d), margin %.0f; %d pixels fully in it (%.1f%%), '
              '%d changed in part or whole (%.1f%%); full colour at brightness %.4f (linear, the %.1f%% point of the band)'
              % (name, plan['band'][0], plan['band'][1], plan['peak'], HUE_MARGIN, full, 100.0 * full / n,
                 changed, 100.0 * changed / n, plan['top-level'], 100 * TOP_SHARE))
        before_all, sat_all = _stats(counts)
        before_ch, sat_ch = _stats(changed_colours) if changed_colours else ([0, 0, 0], 0.0)
        for body in bodies:
            dst = os.path.join(base, AUTO, body)
            path = os.path.join(dst, name)
            if os.path.exists(path) and not again:
                print('   auto/%s/%s is there already: left as it is (--again writes it anew)' % (body, name))
                continue
            mapping = tint_colours(weights, plan['top-level'], TARGETS[body])
            table = {}
            for col in counts:
                table[col] = bytes(mapping.get(col, col))
            out = b''.join(table[k] for k in zip(*planes))
            os.makedirs(dst, exist_ok=True)
            size = write_png(path, w, h, 2, out)
            made += 1
            after_all, sat_all_after = _stats(counts, mapping)
            moved = sum(c for col, c in changed_colours.items() if mapping[col] != col)
            after_ch, sat_ch_after = _stats(changed_colours, mapping) if changed_colours else ([0, 0, 0], 0.0)
            print('   auto/%s/%s  %d x %d  %s bytes  RGB; pixels changed %.1f%%; mean colour all %s -> %s, saturation all %.3f -> %.3f; '
                  'changed pixels: mean colour %s -> %s, saturation %.3f -> %.3f'
                  % (body, name, w, h, format(size, ','), 100.0 * moved / n, before_all, after_all, sat_all, sat_all_after,
                     before_ch, after_ch, sat_ch, sat_ch_after))
    print('RESULT: %d file(s) written into runtime/puck-textures/auto%s' % (made, '' if not bad else '; %d line(s) marked !!' % bad))
    return 0 if not bad else 1


def merge(root, bodies):
    base = base_of(root)
    found, lines, bad = colour_originals(base)
    for line in lines:
        if line.startswith('!!'):
            print(line)
    made = 0
    for body in bodies:
        src = os.path.join(base, body)
        dst = os.path.join(base, 'ready', body)
        # ready/ holds only this tool's output: its .png files there are removed and rebuilt; nothing else is removed.
        removed = set()
        if os.path.isdir(dst):
            for old in os.listdir(dst):
                if old.lower().endswith('.png'):
                    os.remove(os.path.join(dst, old))
                    removed.add(old)
        auto = os.path.join(base, AUTO, body)
        if not os.path.isdir(src) and not os.path.isdir(auto):
            print('%s: no such folder' % body)
            for old in sorted(removed):
                print('   ready/%s/%s: removed (made by an earlier merge; nothing to make it from now)' % (body, old))
            continue
        print('%s:' % body)
        for name, orig in found.items():
            stem = name[:-4]
            painted_path = os.path.join(src, name)
            automatic = False
            if not os.path.exists(painted_path):
                # The owner's copy always wins; only where there is none, and only for the top half, the automatic first
                # pass of tint. The other half is made only from the owner's copy.
                if name in TOP_HALF and os.path.exists(os.path.join(auto, name)):
                    painted_path, automatic = os.path.join(auto, name), True
                else:
                    if name in TOP_HALF:
                        print('   %s: no painted copy and no automatic first pass; the game\'s own stays for this body' % name)
                    else:
                        print('   %s: not the top half and no painted copy of the owner\'s: the game\'s own stays for this body'
                              ' (an automatic file is never used for it)' % name)
                    if name in removed:
                        print('   ready/%s/%s: removed (made by an earlier merge)' % (body, name))
                    continue
            shown = ((AUTO + '/') if automatic else '') + body
            painted, why = load(painted_path)
            if painted is None:
                print('!! %s/%s %s' % (shown, name, why))
                bad += 1
                continue
            w, h = orig['width'], orig['height']
            if (painted['width'], painted['height']) != (w, h):
                print('!! %s/%s is %d x %d where the original is %d x %d: keep the size; not used'
                      % (shown, name, painted['width'], painted['height'], w, h))
                bad += 1
                continue
            own = see_through_of(painted)
            if own is not None and own.count(0) * 2 >= len(own):
                print('!! %s/%s is see-through in %.0f%% of its pixels: it looks painted on the game\'s own file, and the colour under '
                      'see-through pixels may be lost; paint the plain copy from to-paint instead (used all the same)'
                      % (body, name, 100.0 * own.count(0) / len(own)))
                bad += 1
            layer, source = see_through_of(orig), 'the game\'s line layer'
            lines_path = os.path.join(src, stem + LINES + '.png')
            if os.path.exists(lines_path):
                mine, why = load(lines_path)
                if mine is None or (mine['width'], mine['height']) != (w, h):
                    print('!! %s/%s%s.png %s: the game\'s line layer is used instead'
                          % (body, stem, LINES, why or 'is %d x %d, not %d x %d' % (mine['width'], mine['height'], w, h)))
                    bad += 1
                else:
                    layer, source = grey_of(mine), 'your line layer (%s%s.png)' % (stem, LINES)
            rgb = colour_of(painted)
            n = w * h
            out = bytearray(4 * n)
            out[0::4], out[1::4], out[2::4], out[3::4] = rgb[0::3], rgb[1::3], rgb[2::3], layer
            os.makedirs(dst, exist_ok=True)
            size = write_png(os.path.join(dst, name), w, h, 6, out)
            made += 1
            was = colour_of(orig)
            same = rgb == was
            what = ('automatic first pass' if automatic else 'painted')
            if same:
                what = 'the same as the game\'s: not painted yet'
            print('   ready/%s/%s  %d x %d  %s bytes  colour from %s%s/%s (%s), lines from %s'
                  % (body, name, w, h, format(size, ','), (AUTO + '/') if automatic else '', body, name, what, source))
    # The note beside the folders is kept up to date here too: split, its only other writer, is not run again once the
    # owner has the copies to paint. As there, it is written only when to-paint holds a picture.
    paint = os.path.join(base, 'to-paint')
    if os.path.isdir(paint) and any(n.lower().endswith('.png') for n in os.listdir(paint)):
        with open(os.path.join(base, 'READ ME.txt'), 'w', encoding='ascii', newline='\r\n') as f:
            f.write(README)
        print('   READ ME.txt written again beside the folders')
    print('RESULT: %d file(s) written into runtime/puck-textures/ready%s' % (made, '' if not bad else '; %d line(s) marked !!' % bad))
    return 0 if not bad else 1


def tint_checks(root, check):
    """The self-test of tint and of merge's use of its files (temporary pictures only)."""
    import colorsys
    import contextlib
    import io
    base = base_of(root)
    os.makedirs(os.path.join(base, 'original'))
    # The real names: tint and merge tell the top half from the other half by the picture's name.
    SHELL, OTHER = 'T_DualityPuck_BCL.png', 'T_DualityPuck_BCL_02.png'
    w, h = 32, 32
    px = bytearray(w * h * 4)
    rows = {}

    def put(x, y, rgb, kind):
        i = (y * w + x) * 4
        px[i:i + 3] = bytes(int(round(c)) for c in rgb)
        px[i + 3] = (x * 8 + y) & 255
        rows.setdefault(kind, []).append((x, y))

    def hsv(hue, s, v):
        return [255 * c for c in colorsys.hsv_to_rgb(hue / 360.0, s, v)]
    for y in range(32):
        for x in range(32):
            k = 60 + 5 * x                                   # 60 .. 215: the shading along a row
            if y < 12:
                put(x, y, (0.6 * k, k, 0.6 * k), 'shell')    # hue 120, the dominant band
            elif y < 17:
                put(x, y, (k, 0.82 * k, 0.52 * k), 'orange')
            elif y < 20:
                put(x, y, (k, k, k) if x % 2 else (k, k + 3, k), 'grey')
            elif y < 22:
                put(x, y, (5, 12, 5), 'dark')
            elif y < 24:
                put(x, y, (100, 108, 100), 'weak')            # chroma 8: changed by half
            elif y < 25:
                put(x, y, (120, 204, 125), 'near')            # hue 123.6: two empty bins away, joined to the band
            elif y < 26:
                put(x, y, (120, 204, 133), 'edge')            # hue 129.3: outside the band, inside the margin
            elif y < 28:
                put(x, y, hsv(140, 0.4, 0.8), 'far')          # beyond the margin: left
            else:
                put(x, y, hsv(210, 0.5, 0.7), 'sky')
    write_png(os.path.join(base, 'original', SHELL), w, h, 6, px)
    # The other half: a colour picture of its own (the same pixels, so that only its name can keep it out of tint).
    write_png(os.path.join(base, 'original', OTHER), w, h, 6, px)
    orig_rgb = colour_of(chk.read_png(open(os.path.join(base, 'original', SHELL), 'rb').read()))
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = tint(root, list(BODIES))
    text = out.getvalue()
    check('tint is clean (%s)' % text.strip()[-200:], code == 0)
    check('tint names the band it found, with its numbers (120 to 124: the bins 121 and 122 are empty and stepped over)',
          'band of the shell\'s paint hue 120 to 124 degrees' in text)
    pics = {}
    for body in BODIES:
        info, why = load(os.path.join(base, AUTO, body, SHELL))
        check('auto/%s/%s is an RGB picture of the same size' % (body, SHELL),
              info is not None and info['ctype'] == 2 and (info['width'], info['height']) == (w, h))
        pics[body] = colour_of(info) if info else bytearray(3 * w * h)
    at = lambda rgb, x, y: tuple(rgb[(y * w + x) * 3:(y * w + x) * 3 + 3])
    for body in BODIES:
        rgb = pics[body]
        same = all(at(rgb, x, y) == at(orig_rgb, x, y) for kind in ('orange', 'grey', 'dark', 'far', 'sky') for x, y in rows[kind])
        check('%s: every pixel outside the band (orange, grey, dark, 20 degrees off, sky) is byte for byte as it was' % body, same)
        # Judged in linear light: a darker pixel of the same colour keeps its hue and its saturation there, while the
        # sRGB numbers of both move with the brightness once the body colour is not a pure one (the colours measured
        # on the owner's reference pictures are not).
        want_hue = _hue(*TARGETS[body])
        want_sat = _sat(*TARGETS[body]) - 0.03
        lin_of = lambda c: (LIN[c[0]], LIN[c[1]], LIN[c[2]])
        hues_ok = sats_ok = True
        for x, y in rows['shell']:
            r, g, b = at(rgb, x, y)
            if max(r, g, b) < 40:
                continue
            lr, lg, lb = lin_of((r, g, b))
            hue = _hue(lr, lg, lb)
            dh = abs(((hue if hue is not None else 999) - want_hue + 180) % 360 - 180)
            hues_ok = hues_ok and dh <= 3
            sats_ok = sats_ok and _sat(lr, lg, lb) >= want_sat
        check('%s: the shell takes the body\'s hue (in linear light, within 3 degrees)' % body, hues_ok)
        check('%s: the shell is as saturated as the body\'s colour (in linear light, at most 0.03 less)' % body, sats_ok)
        line = [max(at(rgb, x, 0)) for x in range(32)]
        check('%s: the shading is kept (brighter before, brighter or equal after, along a row)' % body,
              all(line[i] <= line[i + 1] for i in range(31)) and line[0] < line[-1])
        check('%s: the brightest of the band is at the full body colour' % body, max(line) >= 250)
        weak = [at(rgb, x, y) for x, y in rows['weak']]
        check('%s: a pixel of low chroma in the band is changed in part' % body,
              all(c != (100, 108, 100) for c in weak))
        near = [at(rgb, x, y) for x, y in rows['near']]
        check('%s: a pixel of a hue joined to the band over a gap is changed fully' % body, all(_sat(*lin_of(c)) >= want_sat for c in near))
        edge = [at(rgb, x, y) for x, y in rows['edge']]
        check('%s: a pixel outside the band but inside the margin is changed in part' % body,
              all(c != (120, 204, 133) and _sat(*c) < 0.9 for c in edge))
    # The owner's wish: yellow for alpha, blue for beta, red for omega, clearly apart (added by the checker: a body given
    # another body's colour passed every check above).
    shell_hue = {}
    for body in BODIES:
        x, y = rows['shell'][-1]
        shell_hue[body] = _hue(*at(pics[body], x, y))
    named = {'alpha': (45.0, 75.0), 'beta': (180.0, 250.0), 'omega': (-15.0, 15.0)}
    check('the shell\'s hue names the body\'s colour (alpha yellow 45 to 75, beta blue 180 to 250, omega red -15 to 15): %s' % shell_hue,
          all(shell_hue[b] is not None and named[b][0] <= ((shell_hue[b] + 180) % 360 - 180 if b == 'omega' else shell_hue[b]) <= named[b][1]
              for b in BODIES))
    gaps = [abs((shell_hue[a] - shell_hue[b] + 180) % 360 - 180) for a, b in (('alpha', 'beta'), ('beta', 'omega'), ('alpha', 'omega'))
            if shell_hue[a] is not None and shell_hue[b] is not None]
    check('the three bodies\' shells are 45 degrees of hue or more apart: %s' % gaps, len(gaps) == 3 and min(gaps) >= 45)
    # not overwritten without --again
    marker = bytearray(pics['alpha'])
    marker[0:3] = b'\x01\x02\x03'
    write_png(os.path.join(base, AUTO, 'alpha', SHELL), w, h, 2, marker)
    with contextlib.redirect_stdout(io.StringIO()):
        tint(root, ['alpha'])
    kept, _ = load(os.path.join(base, AUTO, 'alpha', SHELL))
    check('tint does not overwrite an automatic file that is there', kept['pixels'] == marker)
    with contextlib.redirect_stdout(io.StringIO()):
        tint(root, ['alpha'], again=True)
    anew, _ = load(os.path.join(base, AUTO, 'alpha', SHELL))
    check('tint --again does', anew['pixels'] == pics['alpha'])
    # the owner's copy wins; nothing of the owner's is written
    os.makedirs(os.path.join(base, 'alpha'))
    os.makedirs(os.path.join(base, 'beta'))
    painted = bytearray(orig_rgb)
    for i in range(0, len(painted), 3):
        painted[i + 2] = 7
    write_png(os.path.join(base, 'alpha', SHELL), w, h, 2, painted)

    def owner_files():
        found = {}
        for body in BODIES:
            folder = os.path.join(base, body)
            if os.path.isdir(folder):
                for name in os.listdir(folder):
                    found[body + '/' + name] = open(os.path.join(folder, name), 'rb').read()
        return found
    before = owner_files()
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        tint(root, list(BODIES), again=True)
        code = merge(root, list(BODIES))
    text = out.getvalue()
    check('merge with automatic files is clean', code == 0)
    check('the owner\'s files are untouched by tint and merge', owner_files() == before)
    ready = {b: load(os.path.join(base, 'ready', b, SHELL))[0] for b in BODIES}
    check('alpha: the owner\'s painted copy wins over the automatic one', ready['alpha'] is not None and colour_of(ready['alpha']) == painted)
    check('beta (an empty folder of the owner) and omega (no folder): the automatic first pass is taken',
          all(ready[b] is not None and colour_of(ready[b]) == pics[b] for b in ('beta', 'omega')))
    check('every ready file carries the game\'s line layer', all(ready[b] is not None and see_through_of(ready[b]) == bytes(px[3::4]) for b in BODIES))
    lines_ = [l for l in text.splitlines() if 'ready/' in l]
    check('merge says which ready file is the automatic first pass',
          any('ready/beta/' in l and 'automatic first pass' in l for l in lines_)
          and any('ready/omega/' in l and 'automatic first pass' in l for l in lines_)
          and any('ready/alpha/' in l and '(painted)' in l and 'automatic' not in l for l in lines_))
    check('tint wrote nothing into the owner\'s folders', sorted(owner_files()) == ['alpha/' + SHELL])
    # The other half (the owner's words, 2026-12-10: "only the top half of the puck should be the new color ... the
    # bottom or right half should be the original color"): no automatic pass of it; a ready picture of it only from the
    # owner's own copy; one left by an earlier merge removed; nothing outside ready/ written or removed by merge.
    check('tint makes no automatic picture of the other half (%s)' % OTHER,
          not any(os.path.exists(os.path.join(base, AUTO, b, OTHER)) for b in BODIES))
    check('tint says that it leaves the other half', ('%s: not the top half: no automatic pass' % OTHER) in text)
    check('merge made no ready picture of the other half where the owner has no copy of it',
          not any(os.path.exists(os.path.join(base, 'ready', b, OTHER)) for b in BODIES))
    # An automatic file of the other half, as an earlier tint left one (beta, omega); an owner's copy of it (alpha); a
    # ready picture of it left by an earlier merge (omega); a file in ready/ that is not a picture (beta).
    for b in ('beta', 'omega'):
        write_png(os.path.join(base, AUTO, b, OTHER), w, h, 2, pics[b])
    other_painted = bytearray(orig_rgb)
    for i in range(1, len(other_painted), 3):
        other_painted[i] = 9
    write_png(os.path.join(base, 'alpha', OTHER), w, h, 2, other_painted)
    write_png(os.path.join(base, 'ready', 'omega', OTHER), w, h, 6, px)
    with open(os.path.join(base, 'ready', 'beta', 'note.txt'), 'w', encoding='ascii') as f:
        f.write('not a picture\n')

    def outside_ready():
        found = {}
        for folder, _, files in os.walk(base):
            for name in files:
                rel = os.path.relpath(os.path.join(folder, name), base).replace(os.sep, '/')
                if not rel.startswith('ready/'):
                    found[rel] = open(os.path.join(folder, name), 'rb').read()
        return found
    kept_outside = outside_ready()
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        code = merge(root, list(BODIES))
    text = out.getvalue()
    check('merge with an owner\'s copy of the other half is clean (%s)' % text.strip()[-200:], code == 0)
    other_ready = dict((b, load(os.path.join(base, 'ready', b, OTHER))[0] if os.path.exists(os.path.join(base, 'ready', b, OTHER)) else None)
                       for b in BODIES)
    check('alpha: the owner\'s copy of the other half is merged (its colour, the game\'s line layer)',
          other_ready['alpha'] is not None and colour_of(other_ready['alpha']) == other_painted
          and see_through_of(other_ready['alpha']) == bytes(px[3::4]))
    check('beta: an automatic file of the other half is never used (no ready picture of it)', other_ready['beta'] is None)
    check('omega: a ready picture of the other half left by an earlier merge is removed', other_ready['omega'] is None)
    check('merge says that it removed it', any(('ready/omega/' + OTHER) in l and 'removed' in l for l in text.splitlines()))
    check('the top half is still made for every body', all(os.path.exists(os.path.join(base, 'ready', b, SHELL)) for b in BODIES))
    check('merge wrote and removed nothing outside ready/ (the originals, the owner\'s folders, auto/)', outside_ready() == kept_outside)
    check('merge removes nothing in ready/ but pictures (a note there stays)', os.path.exists(os.path.join(base, 'ready', 'beta', 'note.txt')))
    os.remove(os.path.join(base, 'alpha', OTHER))
    with contextlib.redirect_stdout(io.StringIO()):
        merge(root, list(BODIES))
    check('alpha: the owner\'s copy of the other half taken away: its ready picture goes at the next merge',
          not os.path.exists(os.path.join(base, 'ready', 'alpha', OTHER)))
    check('the read-me says in plain words: the top half and the light take the body\'s colour; the other half keeps the '
          'game\'s colour unless the owner paints it',
          'the top half' in README and 'The light in the middle' in README and 'keeps the game\'s own colour, unless you paint it' in README)
    # a band that crosses 0 degrees (a red shell): both sides of 0 are found and changed
    wrap_root = os.path.join(root, 'wrap')
    wbase = base_of(wrap_root)
    os.makedirs(os.path.join(wbase, 'original'))
    red = bytearray(16 * 16 * 4)
    for i in range(256):
        hue = (356 + (i % 9)) % 360                          # 356 .. 4 degrees
        r, g, b = hsv(hue, 0.5, 0.4 + 0.002 * i)
        red[4 * i:4 * i + 4] = bytes((int(round(r)), int(round(g)), int(round(b)), i & 255))
    write_png(os.path.join(wbase, 'original', SHELL), 16, 16, 6, red)
    with contextlib.redirect_stdout(io.StringIO()):
        tint(wrap_root, ['beta'])
    got = colour_of(load(os.path.join(wbase, AUTO, 'beta', SHELL))[0])
    check('a band that crosses 0 degrees: the pixels on both sides of it are changed',
          all(got[3 * i:3 * i + 3] != bytes(red[4 * i:4 * i + 3]) for i in range(256)))


def self_test():
    passed = failed = 0

    def check(what, cond):
        nonlocal passed, failed
        if cond:
            passed += 1
        else:
            failed += 1
            print('FAILED: %s' % what)

    root = tempfile.mkdtemp(prefix='puck-prepare-test-')
    try:
        base = base_of(root)
        os.makedirs(os.path.join(base, 'original'))
        w = h = 24
        noise = chk._noise(w * h * 4, 11)
        for i in range(3, len(noise), 4):                       # a see-through layer: mostly 0, some lines
            noise[i] = 255 if (i // 4) % 7 == 0 else (90 if (i // 4) % 11 == 0 else 0)
        write_png(os.path.join(base, 'original', 'T_Colour.png'), w, h, 6, noise)
        mask = chk._noise(w * h * 4, 12)
        for i in range(3, len(mask), 4):
            mask[i] = 255
        write_png(os.path.join(base, 'original', 'T_Mask.png'), w, h, 6, mask)
        check('a written picture reads back the same', chk.read_png(open(os.path.join(base, 'original', 'T_Colour.png'), 'rb').read())['pixels'] == noise)

        check('split is clean', split(root) == 0)
        names = sorted(os.listdir(os.path.join(base, 'to-paint')))
        check('split made the colour and the line picture of the colour texture only', names == ['T_Colour-lines.png', 'T_Colour.png'])
        colour, _ = load(os.path.join(base, 'to-paint', 'T_Colour.png'))
        lines_, _ = load(os.path.join(base, 'to-paint', 'T_Colour-lines.png'))
        orig, _ = load(os.path.join(base, 'original', 'T_Colour.png'))
        check('the colour copy is RGB and equals the original colour', colour['ctype'] == 2 and colour['pixels'] == colour_of(orig))
        check('the line copy is grey and equals the see-through layer', lines_['ctype'] == 0 and bytes(lines_['pixels']) == see_through_of(orig))
        check('the read-me and the three body folders are there', os.path.exists(os.path.join(base, 'READ ME.txt'))
              and all(os.path.isdir(os.path.join(base, b)) for b in BODIES))
        before = os.path.getmtime(os.path.join(base, 'to-paint', 'T_Colour.png'))
        marker = bytearray(colour['pixels'])
        marker[0:3] = b'\x01\x02\x03'
        write_png(os.path.join(base, 'to-paint', 'T_Colour.png'), w, h, 2, marker)
        split(root)
        kept, _ = load(os.path.join(base, 'to-paint', 'T_Colour.png'))
        check('split does not overwrite a file that is there', kept['pixels'] == marker)
        split(root, again=True)
        anew, _ = load(os.path.join(base, 'to-paint', 'T_Colour.png'))
        check('split --again does', anew['pixels'] == colour_of(orig))

        # a painted copy: RGB, every red value changed
        painted = bytearray(colour_of(orig))
        for i in range(0, len(painted), 3):
            painted[i] = 200
        write_png(os.path.join(base, 'alpha', 'T_Colour.png'), w, h, 2, painted)
        note = os.path.join(base, 'READ ME.txt')
        with open(note, 'w', encoding='ascii') as f:
            f.write('an older note')
        check('merge is clean', merge(root, ['alpha', 'beta']) == 0)
        with open(note, 'rb') as f:
            check('merge writes the read-me again, with the tool\'s own words', f.read().decode('ascii').replace('\r\n', '\n') == README)
        ready, _ = load(os.path.join(base, 'ready', 'alpha', 'T_Colour.png'))
        check('the ready file is RGBA with the painted colour and the game\'s line layer',
              ready['ctype'] == 6 and colour_of(ready) == painted and see_through_of(ready) == see_through_of(orig))
        check('a body with no painted copy gets no ready file', not os.path.exists(os.path.join(base, 'ready', 'beta', 'T_Colour.png')))
        check('the mask is never merged', not os.path.exists(os.path.join(base, 'ready', 'alpha', 'T_Mask.png')))

        # a line layer of the owner's own
        mine = bytes((i * 5) & 255 for i in range(w * h))
        write_png(os.path.join(base, 'alpha', 'T_Colour-lines.png'), w, h, 0, mine)
        merge(root, ['alpha'])
        ready, _ = load(os.path.join(base, 'ready', 'alpha', 'T_Colour.png'))
        check('the owner\'s line picture is used when there is one', see_through_of(ready) == mine and colour_of(ready) == painted)
        os.remove(os.path.join(base, 'alpha', 'T_Colour-lines.png'))

        # painted on the game's own file: marked, the see-through layer of the painted file ignored
        write_png(os.path.join(base, 'beta', 'T_Colour.png'), w, h, 6, noise)
        check('a mostly see-through painted file is marked', merge(root, ['beta']) == 1)
        ready, _ = load(os.path.join(base, 'ready', 'beta', 'T_Colour.png'))
        check('and still merged with the game\'s line layer', see_through_of(ready) == see_through_of(orig))

        # a painted RGBA file that is solid everywhere: fine, its own layer ignored
        solid = bytearray(noise)
        for i in range(3, len(solid), 4):
            solid[i] = 255
        write_png(os.path.join(base, 'omega', 'T_Colour.png'), w, h, 6, solid)
        check('a solid RGBA painted file is clean', merge(root, ['omega']) == 0)
        ready, _ = load(os.path.join(base, 'ready', 'omega', 'T_Colour.png'))
        check('its colour is used, the line layer is the game\'s', colour_of(ready) == colour_of(orig) and see_through_of(ready) == see_through_of(orig))

        # another size: refused, and the stale ready file is gone
        write_png(os.path.join(base, 'omega', 'T_Colour.png'), 8, 8, 2, bytearray(8 * 8 * 3))
        check('another size is marked', merge(root, ['omega']) == 1)
        check('and leaves no ready file behind', not os.path.exists(os.path.join(base, 'ready', 'omega', 'T_Colour.png')))

        # a soft original is refused by split
        soft_root = tempfile.mkdtemp(prefix='puck-prepare-soft-')
        try:
            sbase = base_of(soft_root)
            os.makedirs(os.path.join(sbase, 'original'))
            sw = 48 * 8
            small = bytearray(48 * 48)
            for y in range(48):
                for x in range(48):
                    small[y * 48 + x] = 255 if (x + 2 * y) % 13 < 2 else 0

            def enlarge(plane, n0, n):
                def axis(vals):
                    res = []
                    for x in range(n0 * n):
                        u = (x + 0.5) / n - 0.5
                        i0 = int(u // 1)
                        f = u - i0
                        res.append((1 - f) * vals[min(max(i0, 0), n0 - 1)] + f * vals[min(max(i0 + 1, 0), n0 - 1)])
                    return res
                rows = [axis([plane[y * n0 + x] for x in range(n0)]) for y in range(n0)]
                cols = [axis([rows[y][x] for y in range(n0)]) for x in range(n0 * n)]
                return bytes(int(round(cols[x][y])) for y in range(n0 * n) for x in range(n0 * n))
            big = enlarge(small, 48, 8)
            rgba = bytearray()
            for v in big:
                rgba += bytes((90, 120, 60, v))
            write_png(os.path.join(sbase, 'original', 'T_Soft.png'), sw, sw, 6, rgba)
            check('a soft original is refused by split', split(soft_root) == 1 and not os.path.exists(os.path.join(sbase, 'to-paint', 'T_Soft.png')))
            check('and split all the same when asked', split(soft_root, even_if_soft=True) == 0 and os.path.exists(os.path.join(sbase, 'to-paint', 'T_Soft.png')))
        finally:
            shutil.rmtree(soft_root, ignore_errors=True)

        # tint: the automatic first pass, in a root of its own
        tint_root = tempfile.mkdtemp(prefix='puck-prepare-tint-')
        try:
            tint_checks(tint_root, check)
        finally:
            shutil.rmtree(tint_root, ignore_errors=True)

        # nothing outside runtime/puck-textures
        outside = []
        for folder, _, files in os.walk(root):
            for name in files:
                rel = os.path.relpath(os.path.join(folder, name), root).replace(os.sep, '/')
                if not rel.startswith('runtime/puck-textures/'):
                    outside.append(rel)
        check('nothing written outside runtime/puck-textures (%s)' % outside, not outside)
        check('no part file left behind', not any(n.endswith('.part') for _, _, fs in os.walk(root) for n in fs))
        del before
    finally:
        shutil.rmtree(root, ignore_errors=True)
    print('%d passed, %d failed' % (passed, failed))
    return 0 if failed == 0 else 1


def main(argv):
    if len(argv) == 2 and argv[1] == '--self-test':
        return self_test()
    if len(argv) < 3 or argv[2] not in ('split', 'tint', 'merge'):
        print(__doc__.strip())
        return 2
    rest = argv[3:]
    if argv[2] == 'tint':
        if any(a not in BODIES + ('--again',) for a in rest):
            print(__doc__.strip())
            return 2
        return tint(argv[1], [b for b in BODIES if b in rest] or list(BODIES), again='--again' in rest)
    if argv[2] == 'split':
        if any(a not in ('--again', '--even-if-soft') for a in rest):
            print(__doc__.strip())
            return 2
        return split(argv[1], again='--again' in rest, even_if_soft='--even-if-soft' in rest)
    if any(a not in BODIES for a in rest):
        print(__doc__.strip())
        return 2
    return merge(argv[1], list(rest) or list(BODIES))


if __name__ == '__main__':
    sys.exit(main(sys.argv))
