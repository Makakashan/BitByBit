"""Reference computation of every answer shown on the site.

Reproduces the ImageJ steps with NumPy on the images in assets/img and prints
the numbers. With --save, the output images are written to results/.

Usage:
    python3 tools/reference_results.py [--save]
"""
import sys
from pathlib import Path

import numpy as np
from numpy.lib.stride_tricks import sliding_window_view
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
IMG = ROOT / "assets" / "img"
OUT = ROOT / "results"
SAVE = "--save" in sys.argv


def load(name):
    return np.array(Image.open(IMG / name))


def save(arr, name):
    if SAVE:
        OUT.mkdir(exist_ok=True)
        Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8)).save(OUT / name)


def hist(img):
    return np.bincount(img.ravel(), minlength=256)


def round_half_up(a):
    return np.floor(a + 0.5)


# --------------------------------------------------------------------------- task 4
def otsu_from_hist(h, lo=0):
    """Threshold l (class 0: g <= l) minimising the within-class variance.

    Minimising sigma_w^2 = w0*s0^2 + w1*s1^2 equals maximising the
    between-class variance w0*w1*(mu0 - mu1)^2, because their sum is constant.
    """
    h = h.astype(np.float64)
    g = np.arange(lo, lo + len(h), dtype=np.float64)
    n = h.sum()
    w0 = np.cumsum(h)
    w1 = n - w0
    s0 = np.cumsum(h * g)
    with np.errstate(divide="ignore", invalid="ignore"):
        sb = w0 * w1 * (s0 / w0 - (s0[-1] - s0) / w1) ** 2 / n ** 2
    sb[(w0 == 0) | (w1 == 0)] = -1
    total = (h * (g - s0[-1] / n) ** 2).sum() / n
    sw = total - np.where(sb < 0, np.nan, sb)
    return int(g[np.argmax(sb)]), sw


def otsu_pixels(px):
    lo, hi = int(px.min()), int(px.max())
    return otsu_from_hist(np.bincount(px.ravel() - lo, minlength=hi - lo + 1), lo)[0]


def triclass(img, eps=2):
    """Iterative tri-class Otsu: fix pixels outside [mu0, mu1], repeat on the rest."""
    out = np.zeros(img.shape, np.uint8)
    tbd = np.ones(img.shape, bool)
    steps, prev = [], None
    while True:
        px = img[tbd]
        T = otsu_pixels(px)
        mu0, mu1 = px[px <= T].mean(), px[px > T].mean()
        steps.append((T, mu0, mu1, int(tbd.sum())))
        if prev is not None and abs(T - prev) < eps:
            break
        out[tbd & (img > mu1)] = 255
        tbd &= (img >= mu0) & (img <= mu1)
        prev = T
    out[tbd & (img > T)] = 255
    return out, steps


def local_otsu(img, size=11, global_t=None):
    """Local Otsu in a size x size window with symmetric border reflection."""
    r = size // 2
    windows = sliding_window_view(np.pad(img, r, mode="symmetric"), (size, size))
    windows = np.sort(windows.reshape(*img.shape, -1), axis=-1).astype(np.float64)
    n = windows.shape[-1]
    k = np.arange(1, n)
    cs = np.cumsum(windows, axis=-1)
    mu0 = cs[..., :-1] / k
    mu1 = (cs[..., -1:] - cs[..., :-1]) / (n - k)
    sb = k * (n - k) * (mu0 - mu1) ** 2
    sb[windows[..., 1:] == windows[..., :-1]] = -1  # split only between different values
    T = np.take_along_axis(windows[..., :-1], np.argmax(sb, axis=-1)[..., None], -1)[..., 0]
    uniform = windows[..., 0] == windows[..., -1]
    out = np.where(img > T, 255, 0).astype(np.uint8)
    if global_t is not None:  # a uniform window has no split: use the global threshold
        out[uniform] = np.where(img[uniform] > global_t, 255, 0)
    return out, uniform


def task4():
    print("== Task 4: roses ==")
    img = load("roses.png")
    T, sw = otsu_from_hist(hist(img))
    glob = np.where(img > T, 255, 0).astype(np.uint8)
    print(f"(a) global Otsu T = {T} (min sigma_w^2 = {np.nanmin(sw):.1f}), white {(glob == 255).mean() * 100:.1f}%")
    tri, steps = triclass(img)
    for i, (t, mu0, mu1, count) in enumerate(steps):
        print(f"(b) k={i}: T={t}, mu0={mu0:.1f}, mu1={mu1:.1f}, TBD pixels={count}")
    print(f"(b) T = {steps[-1][0]}, white {(tri == 255).mean() * 100:.1f}%")
    loc, uniform = local_otsu(img, 11, global_t=T)
    print(f"(c) local 11x11: uniform windows {uniform.mean() * 100:.1f}% use T = {T}")
    save(glob, "task4a_global.png")
    save(tri, "task4b_triclass.png")
    save(loc, "task4c_local.png")


# --------------------------------------------------------------------------- task 7
def task7():
    print("== Task 7: Metropolis ==")
    img = load("metropolis-8bit.png")
    h = hist(img)
    hs = np.cumsum(h)
    Hs = hs / img.size
    heq = round_half_up(255 * Hs).astype(int)
    hhyp = round_half_up(255 * Hs ** (1 / (1 - 1 / 3))).astype(int)  # alpha = -1/3 -> power 1.5
    print(f"MN = {img.shape[1]}x{img.shape[0]} = {img.size}")
    for g in (30, 35, 40):
        print(f"g={g}: h={h[g]}, hs={hs[g]}, Hs={Hs[g]:.5f}, H_equal={heq[g]}, H_hyper={hhyp[g]}")
    eq = heq[img].astype(np.uint8)
    save(eq, "task7b_equalized.png")
    save(hhyp[img], "task7c_hyperbolized.png")
    return eq


# --------------------------------------------------------------------------- task 9
def lut(points):
    xs, ys = zip(*points)
    return round_half_up(np.interp(np.arange(256), xs, ys)).astype(np.uint8)


LUT_R = lut([(0, 0), (31, 0), (95, 255), (159, 255), (223, 0), (255, 0)])
LUT_G = lut([(0, 0), (95, 0), (159, 255), (223, 255), (255, 128)])
LUT_B = lut([(0, 128), (31, 255), (95, 255), (159, 0), (255, 0)])


def task9(eq):
    print("== Task 9: colour mapping of 7b ==")
    for g in (0, 31, 63, 95, 127, 159, 191, 223, 255):
        print(f"g={g:3d} -> ({LUT_R[g]}, {LUT_G[g]}, {LUT_B[g]})")
    if SAVE:
        OUT.mkdir(exist_ok=True)
        Image.fromarray(np.stack([LUT_R[eq], LUT_G[eq], LUT_B[eq]], -1)).save(OUT / "task9_colour.png")


# --------------------------------------------------------------------------- task 10
def task10():
    print("== Task 10: shroud ==")
    img = load("shroud.png")
    print(f"input {img.min()}..{img.max()}, mean {img.mean():.1f}, contrast {(int(img.max()) - int(img.min())) / 255:.2f}")
    inv = (255 - img).astype(np.uint8)
    lo, hi = np.percentile(inv, [0.5, 99.5]).round().astype(int)
    stretched = np.clip(round_half_up((inv - lo) * 255.0 / (hi - lo)), 0, 255).astype(np.uint8)
    gamma = round_half_up(255 * (stretched / 255) ** 1.5).astype(np.uint8)
    print(f"inversion -> {inv.min()}..{inv.max()}, clipping 0.5%/99.5% at {lo}..{hi}, gamma 1.5 mean {gamma.mean():.1f}")
    save(inv, "task10_1_inverted.png")
    save(stretched, "task10_2_stretched.png")
    save(gamma, "task10_3_gamma.png")


# --------------------------------------------------------------------------- task 14
def task14():
    print("== Task 14: edges ==")
    g = load("bacteria.png").astype(np.int32)
    e = load("bacteria-edges.png").astype(np.int32)
    red = np.stack([np.clip(g + e, 0, 255), np.clip(g - e, 0, 255), np.clip(g - e, 0, 255)], -1)
    rgb = load("bacteria-rgb.png").astype(np.uint8)
    e3 = np.repeat(e[..., None], 3, -1).astype(np.uint8)
    cyan = (rgb & ~e3) | (e3 & np.array([0, 255, 255], np.uint8))
    ok = (cyan[e == 255] == [0, 255, 255]).all() and (cyan[e == 0] == rgb[e == 0]).all()
    print(f"(a) R = g + e, G = B = g - e (clipped); (b) (RGB AND NOT e) OR (e AND cyan), check: {ok}")
    if SAVE:
        OUT.mkdir(exist_ok=True)
        Image.fromarray(red.astype(np.uint8)).save(OUT / "task14a_red.png")
        Image.fromarray(cyan).save(OUT / "task14b_cyan.png")


# --------------------------------------------------------------------------- task 17
def mean3(img):
    """3x3 mean with edge replication (ImageJ Process > Smooth), floating point."""
    return sliding_window_view(np.pad(img.astype(np.float64), 1, mode="edge"), (3, 3)).mean(axis=(-1, -2))


def task17():
    print("== Task 17: birds ==")
    img = load("birds.png")
    M, N = img.shape
    w = np.sin(np.pi * np.arange(M)[:, None] / M) * np.sin(np.pi * np.arange(N)[None, :] / N)
    a = img * w
    b = mean3(a)
    target = img.mean()
    lo, hi = 0.05, 1.0
    for _ in range(60):  # bisection: the mean falls as gamma grows
        mid = (lo + hi) / 2
        lo, hi = (mid, hi) if (255 * (b / 255) ** mid).mean() > target else (lo, mid)
    gamma = round((lo + hi) / 2, 3)
    c = 255 * (b / 255) ** gamma
    d = round_half_up(mean3(img))
    print(f"mean {target:.2f}, window mean {w.mean():.3f}")
    print(f"(a) {a.mean():.2f}  (b) {b.mean():.2f}  (c) gamma {gamma}: {c.mean():.2f}  (d) {d.mean():.2f}")
    for arr, name in ((a, "a_window"), (b, "b_mean"), (c, "c_gamma"), (d, "d_mean_original")):
        save(round_half_up(arr), f"task17{name}.png")


# --------------------------------------------------------------------------- task 19
def task19():
    print("== Task 19: steganography ==")
    img = load("room.png")[..., :3]
    for ch, name in enumerate("RGB"):
        share = " ".join(f"{((img[..., ch] >> b) & 1).mean():.2f}" for b in range(8))
        print(f"channel {name}, share of ones in bits 0..7: {share}")
    save((img[..., 1] & 1) * 255, "task19a_hidden.png")

    h, w = img.shape[:2]
    msg = Image.new("L", (w, h), 0)
    draw = ImageDraw.Draw(msg)
    try:
        font = ImageFont.truetype("DejaVuSans-Bold.ttf", 64)
    except OSError:
        font = ImageFont.load_default()
    draw.text((w // 2, h // 2), "Image processing, set 3", fill=255, font=font, anchor="mm")
    bits = (np.array(msg) > 127).astype(np.uint8)
    out = img.copy()
    out[..., 1] = (out[..., 1] & 0b11111110) | bits
    diff = np.abs(out.astype(int) - img.astype(int))
    print(f"(b) new message in G bit 0: max difference {diff.max()}, changed pixels {(diff.sum(-1) > 0).mean() * 100:.2f}%")
    if SAVE:
        OUT.mkdir(exist_ok=True)
        Image.fromarray(out).save(OUT / "task19b_new_message.png")


if __name__ == "__main__":
    task4()
    equalized = task7()
    task9(equalized)
    task10()
    task14()
    task17()
    task19()
