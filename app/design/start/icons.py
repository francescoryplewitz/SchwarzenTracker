# App icons from lines.png: blender -b --factory-startup -P icons.py
import bpy, os
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
app = os.path.join(here, '../..')
ios = os.path.join(app, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
res = os.path.join(app, 'android/app/src/main/res')
NAVY, MINT, TUBE = (np.array(c) / 255 for c in ([4, 13, 22], [0, 168, 132], [214, 255, 242]))

im = bpy.data.images.load(os.path.join(here, 'lines.png'))
w, h = im.size
lines = np.array(im.pixels[:], np.float32).reshape(h, w, 4)[..., 3]

def blur(a, sigma):
    fy, fx = np.fft.fftfreq(a.shape[0])[:, None], np.fft.rfftfreq(a.shape[1])[None]
    return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2)), a.shape)

def drawing(width):
    # the drawing centered on a square of 2048, scaled to width; lines slightly thicker so small icons stay readable
    n = 2048
    ys, xs = np.nonzero(lines > .5)
    # the row 0 is the bottom: heads keep some room, the legs run off the lower edge
    cx, cy = (xs.min() + xs.max()) / 2, ys.max() - .37 * (xs.max() - xs.min())
    k = (xs.max() - xs.min()) / (width * n)
    g = (np.arange(n) - n / 2) * k
    yy, xx = np.clip((g + cy).round().astype(int), 0, h - 1), np.clip((g + cx).round().astype(int), 0, w - 1)
    inside = ((g + cy >= 0) & (g + cy < h))[:, None] & ((g + cx >= 0) & (g + cx < w))[None]
    a = lines[yy][:, xx] * inside
    thick = np.clip((blur(a, 9) - .2) / .12, 0, 1)
    glow = np.clip(.45 * blur(thick, 16) + .95 * blur(thick, 80), 0, 1)
    return thick, glow

def shrink(a, size):
    # box filter to the target size
    n = a.shape[0]
    edges = np.linspace(0, n, size + 1)
    for _ in range(2):
        c = np.concatenate([np.zeros((1, a.shape[1])), np.cumsum(a, 0)])
        lo = np.floor(edges).astype(int)
        v = c[lo] + (edges - lo)[:, None] * (c[np.minimum(lo + 1, n)] - c[lo])
        a = (np.diff(v, axis=0) * size / n).T
    return a

def save(path, rgb, alpha=None):
    n = rgb.shape[0]
    a = np.ones((n, n, 4), np.float32)
    a[..., :3] = rgb
    if alpha is not None:
        a[..., 3] = alpha
    o = bpy.data.images.new('icon', n, n, alpha=alpha is not None)
    o.colorspace_settings.name = 'Non-Color'
    o.alpha_mode = 'CHANNEL_PACKED'
    o.pixels.foreach_set(a.ravel())
    o.filepath_raw, o.file_format = path, 'PNG'
    o.save()

def icon(size, width):
    thick, glow = (shrink(x, size)[..., None] for x in drawing(width))
    rgb = NAVY * (1 - glow) + MINT * glow
    return rgb * (1 - thick) + TUBE * thick, np.maximum(thick, glow)[..., 0]

save(ios, icon(1024, .98)[0])
for name, dpi in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    folder = f'{res}/mipmap-{name}'
    # adaptive layer: 108dp, launchers show at most the middle 72dp
    save(f'{folder}/ic_launcher_foreground.png', icon(int(108 * dpi), .6)[0])
    n = int(48 * dpi)
    square, _ = icon(n, .98)
    yy, xx = np.mgrid[0:n, 0:n] - (n - 1) / 2
    circle = np.clip(n / 2 - np.hypot(yy, xx) + .5, 0, 1)
    q = n * .22
    d = np.hypot(np.maximum(np.abs(yy) - (n / 2 - q), 0), np.maximum(np.abs(xx) - (n / 2 - q), 0))
    save(f'{folder}/ic_launcher.png', square, np.clip(q - d + .5, 0, 1))
    save(f'{folder}/ic_launcher_round.png', icon(n, .9)[0], circle)
