# Start image and app icon

The two people are a generated photo with transparent background (`people-full.webp`, made with ChatGPT, fictional persons). The gym around them is modelled in Blender (tested with 5.3.1 in `/Applications`). Run from the repo root:

```bash
mkdir -p app/design/start/build
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/scene.py -- start 1809 128
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/compose.py -- start
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/scene.py -- menu 792 128
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/compose.py -- menu
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/icon.py -- icon 1.1
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/icon.py -- icon-round 1.2
```

```bash
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P app/design/start/icons.py
```

- `layout.py`: size and position of the people, part of the room that each image shows
- `scene.py`: wall, name, barbell and floor, the people as a flat picture for shadow and reflection → `build/start.png` (not in git); `menu` is the image behind the side menu without the name, with more wall above → `build/menu.png`; shared parts in `gym.py`
- `icon.py`: dumbbell with a neon heartbeat → `build/icon.png`, with more space around it `build/icon-round.png`
- `compose.py`: puts the original photo over the rendered gym → `app/src/assets/start.webp` or `menu.webp`
- `icons.py`: makes the app icons for iOS and Android

Font: Barlow Condensed SemiBold, SIL Open Font License (`OFL.txt`).
