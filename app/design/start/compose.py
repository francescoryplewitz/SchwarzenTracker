# Puts the people of people-full.webp into the gym: app/src/assets/<name>.webp. -- <start|menu>
import bpy, os, sys
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
from layout import SCALE, LEFT, TOP, FRAMES
app = os.path.join(here, '../..')

def load(name):
    # rows from top to bottom
    im = bpy.data.images.load(os.path.join(here, name))
    w, h = im.size
    return np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1].copy()

def image_from(rgb, name, alpha=None):
    h, w = rgb.shape[:2]
    a = np.ones((h, w, 4), np.float32)
    a[..., :3] = rgb
    if alpha is not None:
        a[..., 3] = alpha
    o = bpy.data.images.new(name, w, h, alpha=alpha is not None)
    o.colorspace_settings.name = 'Non-Color' if alpha is not None or name not in FRAMES else 'sRGB'
    o.alpha_mode = 'CHANNEL_PACKED'
    o.pixels.foreach_set(a[::-1].ravel())
    return o

def blur(a, sigma):
    # padded, so nothing wraps around the edges
    p = int(3 * sigma)
    b = np.pad(a, p, mode='edge')
    fy, fx = np.fft.fftfreq(b.shape[0])[:, None], np.fft.rfftfreq(b.shape[1])[None]
    return np.fft.irfft2(np.fft.rfft2(b) * np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2)), b.shape)[p:-p, p:-p]

def load_people(name):
    people = load(name)
    people[..., :3] *= people[..., 3:]
    return people

SHARPEN = .45

def lanczos(size, scale, offset, source):
    # weights of the source pixels (columns) for every target pixel (rows), sharp in both directions
    reach = max(1, 1 / scale)
    d = ((np.arange(size) + .5) / scale + offset - .5)[:, None] - np.arange(source)[None]
    k = np.sinc(d / reach) * np.sinc(d / reach / 3) * (np.abs(d) < 3 * reach)
    return (k / reach).astype(np.float32)

def place(people, w, h, scale, x, y):
    # the people (premultiplied) on a canvas, the point (x, y) of the photo at the top left
    rows, columns = lanczos(h, scale, y, people.shape[0]), lanczos(w, scale, x, people.shape[1])
    out = np.stack([rows @ people[..., c] @ columns.T for c in range(4)], -1)
    out = np.stack([out[..., c] + SHARPEN * (out[..., c] - blur(out[..., c], 1.1 * max(1, scale))) for c in range(3)] + [out[..., 3]], -1)
    out[..., 3] = np.clip(out[..., 3], 0, 1)
    return np.clip(out, 0, out[..., 3:])

def smooth(x):
    x = np.clip(x, 0, 1)
    return x * x * (3 - 2 * x)

def compose(name):
    # the original photo over its place in the rendered gym
    left, top, width, _ = FRAMES[name]
    image = load(f'build/{name}.png')[..., :3]
    h, w = image.shape[:2]
    k = w / width
    layer = place(load_people('people-full.webp'), w, h, SCALE * k, (left - LEFT) / SCALE, (top - TOP) / SCALE)
    alpha = layer[..., 3:]
    rows = np.arange(h)[:, None, None] / k + top
    # contact shadow below the soles, less light towards the floor
    soles = np.where(rows > 1735, alpha, 0)[..., 0]
    shadow = blur(np.roll(soles, round(14 * k), 0), 9 * k) * .75 + blur(np.roll(soles, round(26 * k), 0), 30 * k) * .55
    image *= 1 - np.clip(shadow, 0, .92)[..., None]
    light = 1 - np.array([.30, .20, .22]) * smooth((rows - 1000) / 800)
    return image * (1 - alpha) + layer[..., :3] * light

if __name__ == '__main__':
    name = sys.argv[-1]
    scene = bpy.context.scene
    scene.view_settings.view_transform = 'Standard'
    settings = scene.render.image_settings
    settings.file_format, settings.color_mode, settings.quality = 'WEBP', 'RGB', 94
    image_from(compose(name), name).save_render(os.path.join(app, f'src/assets/{name}.webp'), scene=scene)
