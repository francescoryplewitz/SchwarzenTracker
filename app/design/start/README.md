# Start image and app icon

Both are made from the drawing of the old web app icon (`old-icon.png`). Run with Blender (tested with the version in `/Applications`), from the repo root:

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/lines.py
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/scene.py -- 100 64
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/icons.py
```

- `lines.py`: old icon → `lines.png`
- `scene.py`: gym scene → `app/src/assets/start.webp`
- `icons.py`: app icons for iOS and Android

Font: Barlow Condensed SemiBold, SIL Open Font License (`OFL.txt`).
