# Lifts the line art out of the old app icon: lines.png (flat mint lines)
# blender -b --factory-startup -P extract.py
import bpy, os
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
im = bpy.data.images.load(os.path.join(here, 'old-icon.png'))
im.colorspace_settings.name = 'Non-Color'
w, h = im.size
px = np.array(im.pixels[:], dtype=np.float64).reshape(h, w, 4)
inside = px[..., 3] > .99
yy, xx = np.mgrid[0:h, 0:w]
g = px[..., 1] * inside
# the white corners outside the rounded icon
white = (px[..., 0] > .6) & ((np.minimum(xx, w - xx) < 110) & (np.minimum(yy, h - yy) < 110))
g[white] = 0
g[(np.minimum(xx, w - 1 - xx) < 5) | (np.minimum(yy, h - 1 - yy) < 5)] = 0

K = 4
def upscale(a, sigma):
    # band limited zoom with a slight blur, so the threshold below gives clean curves
    f = np.fft.fftshift(np.fft.fft2(a))
    fy, fx = np.mgrid[-(h // 2):h - h // 2, -(w // 2):w - w // 2]
    f *= np.exp(-2 * (np.pi * sigma) ** 2 * ((fy / h) ** 2 + (fx / w) ** 2))
    out = np.zeros((h * K, w * K), complex)
    y0, x0 = h * K // 2 - h // 2, w * K // 2 - w // 2
    out[y0:y0 + h, x0:x0 + w] = f
    return np.fft.ifft2(np.fft.ifftshift(out)).real * K * K

def save(name, rgb, alpha):
    H, W = alpha.shape
    a = np.empty((H, W, 4), np.float32)
    a[..., :3] = rgb
    a[..., 3] = alpha
    o = bpy.data.images.new(name, W, H, alpha=True)
    o.colorspace_settings.name = 'Non-Color'
    o.alpha_mode = 'CHANNEL_PACKED'
    o.pixels.foreach_set(a.ravel())
    o.filepath_raw = os.path.join(here, name)
    o.file_format = 'PNG'
    o.save()

def window(a, r, fn):
    for axis in (0, 1):
        a = fn(np.stack([np.roll(a, k, axis) for k in range(-r, r + 1)]), axis=0)
    return a

# local glow without the lines (opening); the threshold rises where the glow is bright
glow = np.minimum(window(window(g, 7, np.min), 7, np.max), .6)
lines = np.clip((upscale(g, .75) - .50 - .5 * upscale(glow, 2)) / .07 + .5, 0, 1)
save('lines.png', np.array([0, 168, 132]) / 255, lines)
