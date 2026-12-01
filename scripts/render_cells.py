"""Render the synthetic RNA-state illustrations. Requires Pillow and NumPy.

Run from any directory with `python3 scripts/render_cells.py`. The catalogue
supplies only each specimen's ID and RNA state. The ID seeds natural variation.
"""

import math
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter


W, H = 780, 540
OUTPUT = Path(__file__).resolve().parents[1] / 'assets' / 'cells'
SPECIMENS = {'C-07': 'Cycling', 'C-18': 'Cycling', 'C-12': 'Cycling',
             'C-34': 'Resting', 'C-21': 'Resting', 'C-42': 'Resting'}
TAU = 2 * math.pi


def cloud(rng, size):
    """A band of correlated noise, used for film grain and mottling."""
    tile = rng.integers(0, 256, (max(2, H // size), max(2, W // size)), dtype='uint8')
    field = Image.fromarray(tile).resize((W, H), Image.Resampling.BICUBIC)
    return (np.asarray(field, dtype=float) - 127.5) / 127.5


def layer():
    return Image.new('L', (W, H))


def gaussian(distance, width):
    return np.exp(-(distance / width) ** 2)


def paint(specimen, state):
    rng = np.random.default_rng(11000 + int(specimen[-2:]))
    cycling = state == 'Cycling'
    cx, cy = (W * .50 + rng.uniform(-7, 7), H * .50 + rng.uniform(-6, 6))
    radius = 151 if cycling else 135
    aspect = rng.uniform(1.02, 1.10) if cycling else rng.uniform(1.15, 1.24)
    angle = rng.uniform(-.65, .65)
    co, si = math.cos(angle), math.sin(angle)
    phases = rng.uniform(0, TAU, 6)

    def edge(t):
        waves = [(.045, 3), (.027, 5), (.017, 8), (.011, 15), (.008, 23), (.004, 39)]
        return 1 + sum((a if cycling else a * .75) * np.sin(f * t + p)
                       for (a, f), p in zip(waves, phases))

    def project(t, r):
        u = r * np.cos(t) * radius * aspect
        v = r * np.sin(t) * radius / aspect
        return (cx + co * u - si * v, cy + si * u + co * v)

    yy, xx = np.mgrid[:H, :W]
    u = ((xx - cx) * co + (yy - cy) * si) / (radius * aspect)
    v = (-(xx - cx) * si + (yy - cy) * co) * aspect / radius
    t = np.arctan2(v, u)
    rho = np.hypot(u, v) / edge(t)
    inside = np.clip((1 - rho) * 55, 0, 1)
    broad, medium, fine = (cloud(rng, s) for s in (32, 9, 3))
    grain = rng.random((H, W))
    shading = .64 + .34 * np.cos(t + 1.9) + .15 * broad

    # Dense cortex and granular cytoplasm. The grazing light brings out the
    # near side of the membrane while keeping the far side in silhouette.
    body = (15 + 13 * (1 - rho) + 6 * broad + 8 * medium + 5 * fine) * inside
    body += (30 * gaussian(rho - .90, .095) + 70 * gaussian(rho - .988, .016)
             + 31 * gaussian(rho - .953 - .008 * medium, .011)) * shading
    body += inside * (grain ** 5 * (42 + 20 * medium))

    # An eccentric nucleus, a broken nuclear envelope, and chromatin grain.
    nx, ny = rng.uniform(-.12, .12), rng.uniform(-.1, .1)
    nr = .43 if cycling else .51
    nu, nv = (u - nx) / (nr * 1.06), (v - ny) / (nr * .90)
    nt = np.arctan2(nv, nu)
    nd = np.hypot(nu, nv) / (1 + .07 * np.sin(3 * nt + phases[1])
                              + .035 * np.sin(5 * nt + phases[2]))
    nucleus = np.clip((1 - nd) * 18, 0, 1)
    body = body * (1 - nucleus * .83) + nucleus * (4 + 6 * medium + grain ** 10 * 27)
    body += (27 * gaussian(nd - 1.01, .043) + 9 * gaussian(nd - 1.095, .023)) * (.85 + medium * .39)
    for i in range(2 if cycling else 1):
        ox = nx + (-.16 if i == 0 else .09) + rng.uniform(-.045, .045)
        oy = ny + (.06 if i == 0 else -.10)
        d = np.hypot((u - ox) * 1.15, v - oy)
        body += gaussian(d, .08) * (27 + 45 * grain ** 4 + 18 * medium)

    # Small, uneven vesicles interrupt the tissue's grain at an intermediate
    # scale. Each is a recessed patch with a partly illuminated edge.
    for _ in range(17 if cycling else 10):
        a = rng.uniform(0, TAU)
        x, y = project(a, rng.uniform(.57, .84))
        rr = rng.uniform(3, 8)
        dx, dy = xx - x, yy - y
        turn = a + rng.uniform(-.5, .5)
        sx, sy = math.cos(turn), math.sin(turn)
        d = np.hypot((dx * sx + dy * sy) / rr,
                     (-dx * sy + dy * sx) / (rr * 1.55))
        body -= gaussian(d, .75) * 22
        body += gaussian(d - 1, .22) * (11 + 16 * grain + 12 * np.clip(-dy / rr, 0, 1))

    # Short, wrinkled lamellae curve around the nucleus. Gaps in the strokes
    # and the local grain let each bundle break into individual bright marks.
    structures = layer()
    ink = ImageDraw.Draw(structures)
    for _ in range(84 if cycling else 50):
        a = rng.uniform(0, TAU)
        span = rng.uniform(.12, .78)
        ring = rng.uniform(.49, .90)
        phase = rng.uniform(0, TAU)
        for lane in range(rng.integers(2, 6)):
            start = a + rng.uniform(-.06, .06)
            ts = np.linspace(start, start + span * rng.uniform(.55, 1.0), 27)
            rs = ring + lane * .014 + .019 * np.sin(7 * ts + phase) + .006 * np.sin(23 * ts + phase)
            xs, ys = project(ts, rs)
            ink.line(list(zip(xs, ys)), fill=int(rng.uniform(16, 67)), width=1)

    # Long actin-like threads fan out from irregular anchor points. The edge
    # retains a fuzzy fringe and several distinct, bent projections.
    for _ in range(82 if cycling else 50):
        root = rng.uniform(0, TAU)
        length = .06 + rng.beta(1.4, 3.2) * (.50 if cycling else .32)
        lean = rng.uniform(-.22, .22)
        for _ in range(rng.integers(3, 11)):
            a = root + rng.normal(0, .018)
            ts = np.linspace(0, 1, 19)
            rs = edge(a) * (.87 + ts * (.13 + length * rng.uniform(.40, 1.0)))
            bend = a + lean * ts ** 1.6 + .012 * np.sin(ts * 7 + a) + rng.normal(0, .0014, ts.size)
            xs, ys = project(bend, rs)
            ink.line(list(zip(xs, ys)), fill=int(rng.uniform(19, 84)), width=1)
    ridges = np.asarray(structures, dtype=float)
    body += ridges * (.50 + .48 * grain + .16 * medium) * (1 - .8 * nucleus)

    # Exposed silver-like grains catch on the rough surface. Their distribution
    # follows the cellular tissue rather than a uniform sheet of random dots.
    dots = layer()
    dot_ink = ImageDraw.Draw(dots)
    for _ in range(7800 if cycling else 6300):
        a = rng.uniform(0, TAU)
        s = (rng.normal(.96, .041) if rng.random() < .35 else math.sqrt(rng.random()))
        x, y = project(a, s * edge(a))
        x, y = round(x), round(y)
        if nucleus[y, x] > .5 and rng.random() < .84:
            continue
        bright = 13 + rng.random() ** 2.3 * 137
        dot_ink.point((x, y), fill=int(bright))
        if bright > 115 and rng.random() < .50:
            dot_ink.point((x + 1, y), fill=int(bright * .55))
            dot_ink.point((x, y - 1), fill=int(bright * .36))

    # A handful of slightly out-of-focus grains carry the plane into the dark.
    bokeh = layer()
    dust = ImageDraw.Draw(bokeh)
    for _ in range(165):
        a = rng.uniform(0, TAU)
        r = rng.uniform(1.05, 2.0)
        x, y = project(a, r)
        size = rng.uniform(.45, 2.5)
        dust.ellipse((x - size, y - size, x + size, y + size), fill=int(rng.uniform(3, 32)))
    glow = np.asarray(bokeh.filter(ImageFilter.GaussianBlur(1.4)), dtype=float)
    grains = np.asarray(dots, dtype=float)
    exposure = np.maximum(body + grains + glow, 0)
    halation = np.asarray(Image.fromarray(np.uint8(np.clip(exposure, 0, 255)))
                          .filter(ImageFilter.GaussianBlur(4)), dtype=float)
    exposure = exposure * .92 + halation * .32
    exposure += 2.4 * gaussian(rho - 1, .50)
    # Hand-toned film palette. The high end gradually loses saturation.
    levels = [0, 4, 15, 33, 58, 95, 140, 210, 300]
    gold = [(7, 13, 14), (13, 19, 17), (34, 35, 22), (78, 65, 31),
            (138, 108, 44), (189, 154, 65), (231, 191, 82), (251, 221, 140), (255, 247, 201)]
    teal = [(7, 13, 14), (9, 20, 20), (16, 38, 37), (32, 72, 63),
            (56, 124, 103), (93, 160, 133), (145, 205, 171), (195, 230, 194), (224, 246, 216)]
    palette = np.array(gold if cycling else teal)
    film = rng.normal(0, .85, (H, W)) + .46 * broad
    channels = [np.interp(exposure, levels, column) + film for column in palette.T]
    return Image.fromarray(np.uint8(np.clip(np.stack(channels, axis=-1), 0, 255)))


if __name__ == '__main__':
    OUTPUT.mkdir(parents=True, exist_ok=True)
    for key, program in SPECIMENS.items():
        paint(key, program).save(OUTPUT / f'{key}.webp', quality=91, method=6)
