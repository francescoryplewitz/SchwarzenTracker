# Makes the app icons for iOS and Android
import bpy, os, sys
import numpy as np
here = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, here)
from compose import app, load, image_from
ios = os.path.join(app, 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')
res = os.path.join(app, 'android/app/src/main/res')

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
