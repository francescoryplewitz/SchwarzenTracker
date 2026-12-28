# Puts the people of people.webp into the gym (start.webp) and makes the app icons for iOS and Android
import bpy, os, sys
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
from layout import SCALE, LEFT, TOP
app = os.path.join(here, '../..')
ios = os.path.join(app, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
res = os.path.join(app, 'android/app/src/main/res')

def load(name):
    # rows from top to bottom
    im = bpy.data.images.load(os.path.join(here, name))
    w, h = im.size
    return np.array(im.pixels[:], np.float32).reshape(h, w, 4)[::-1].copy()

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

# start image: the original photo over its place in the rendered gym
start = load('build/start.png')[..., :3]
h, w = start.shape[:2]
k = w / 1206
layer = place(load_people('people-full.webp'), w, h, SCALE * k, -LEFT / SCALE, -TOP / SCALE)
alpha = layer[..., 3:]
rows = np.arange(h)[:, None, None] / k
# contact shadow below the soles, less light towards the floor
soles = np.where(rows > 1735, alpha, 0)[..., 0]
shadow = blur(np.roll(soles, round(14 * k), 0), 9 * k) * .75 + blur(np.roll(soles, round(26 * k), 0), 30 * k) * .55
start *= 1 - np.clip(shadow, 0, .92)[..., None]
light = 1 - np.array([.30, .20, .22]) * smooth((rows - 1000) / 800)
start = start * (1 - alpha) + layer[..., :3] * light

def image_from(rgb, name, alpha=None):
    h, w = rgb.shape[:2]
    a = np.ones((h, w, 4), np.float32)
    a[..., :3] = rgb
    if alpha is not None:
        a[..., 3] = alpha
    o = bpy.data.images.new(name, w, h, alpha=alpha is not None)
    o.colorspace_settings.name = 'Non-Color' if alpha is not None or name != 'start' else 'sRGB'
    o.alpha_mode = 'CHANNEL_PACKED'
    o.pixels.foreach_set(a[::-1].ravel())
    return o

scene = bpy.context.scene
scene.view_settings.view_transform = 'Standard'
settings = scene.render.image_settings
settings.file_format, settings.color_mode, settings.quality = 'WEBP', 'RGB', 94
image_from(start, 'start').save_render(os.path.join(app, 'src/assets/start.webp'), scene=scene)

# icons: the images are 1.5 times as wide as the icon, icon-round has more space for the cut into a circle
N = 1536
square, circle = load('build/icon.png')[..., :3], load('build/icon-round.png')[..., :3]

def icon(image, size, part):
    # the middle part of the image, box filtered to the target size
    n = round(N * part)
    a = image[(N - n) // 2:(N + n) // 2, (N - n) // 2:(N + n) // 2]
    edges = np.linspace(0, n, size + 1)
    lo = np.floor(edges).astype(int)
    for _ in range(2):
        c = np.concatenate([np.zeros((1, *a.shape[1:])), np.cumsum(a, 0, dtype=np.float64)])
        v = c[lo] + (edges - lo)[:, None, None] * (c[np.minimum(lo + 1, n)] - c[lo])
        a = (np.diff(v, axis=0) * size / n).transpose(1, 0, 2)
    return a

def save(path, rgb, alpha=None):
    o = image_from(rgb, 'icon', alpha)
    o.filepath_raw, o.file_format = path, 'PNG'
    o.save()

save(ios, icon(square, 1024, 2 / 3))
for name, dpi in (('mdpi', 1), ('hdpi', 1.5), ('xhdpi', 2), ('xxhdpi', 3), ('xxxhdpi', 4)):
    folder = f'{res}/mipmap-{name}'
    save(f'{folder}/ic_launcher_foreground.png', icon(circle, int(108 * dpi), 1))
    n = int(48 * dpi)
    yy, xx = np.mgrid[0:n, 0:n] - (n - 1) / 2
    q = n * .22
    d = np.hypot(np.maximum(np.abs(yy) - (n / 2 - q), 0), np.maximum(np.abs(xx) - (n / 2 - q), 0))
    save(f'{folder}/ic_launcher.png', icon(square, n, 2 / 3), np.clip(q - d + .5, 0, 1))
    save(f'{folder}/ic_launcher_round.png', icon(circle, n, 2 / 3), np.clip(n / 2 - np.hypot(yy, xx) + .5, 0, 1))
