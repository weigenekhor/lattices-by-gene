"""Export hover strips from the current desktop painter at native speed.

Usage: python scripts/export-panel-motion.py <desktop-source> <output-folder>
Repeat --key to limit the export to specific panels. Desktop source stays read-only.
"""
import argparse
import json
import os
from pathlib import Path
import sys

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('output', type=Path)
parser.add_argument('--key', action='append')
args = parser.parse_args()
site = Path(__file__).resolve().parents[1]
source = args.source.resolve()
output = args.output.resolve()
output.mkdir(parents=True, exist_ok=True)
os.environ['QT_QPA_PLATFORM'] = 'offscreen'
sys.dont_write_bytecode = True
sys.path.insert(0, str(source))
os.chdir(source)
import application_code
from PIL import Image
from PySide6.QtGui import QFont, QFontDatabase
from PySide6.QtWidgets import QApplication
from widgets.edition_theme import application_stylesheet
from widgets.home_widget import ModuleMotionStrip
from desktop_panel_motion import render_panel_motion
exec((site / 'scripts/desktop-export-style.py').read_text(encoding='utf-8'), globals())

app = QApplication([])
for font in ('segoeui.ttf', 'seguisb.ttf', 'segoeuib.ttf', 'seguisym.ttf'):
    QFontDatabase.addApplicationFont('C:/Windows/Fonts/' + font)
app.setFont(QFont('Segoe UI', 9))
references = json.loads((site / 'content/panel-reference.json').read_text(encoding='utf-8'))
if args.key and (unknown := set(args.key) - references.keys()):
    parser.error(f"Unknown panel keys: {', '.join(sorted(unknown))}")
manifest = {}
rendered = {}
for key, ref in references.items():
    if args.key and key not in args.key:
        continue
    theme, _, tab = key.split('-', 2)
    appearance = {'diafano': 'diafano', 'imprimatura': 'original',
                  'tenebrismo': 'void', 'pentimento': 'pentimento'}[theme]
    shape = ref['motion']
    identity = (theme, tab, shape['width'], shape['height'])
    path = output / f'{key}-motion.webp'
    if identity in rendered:
        previous_key = rendered[identity]
        path.write_bytes((output / f'{previous_key}-motion.webp').read_bytes())
        manifest[key] = manifest[previous_key]
    else:
        app.setProperty('lattices_appearance', appearance)
        app.setProperty('lattices_pentimento', appearance == 'pentimento')
        app.setStyleSheet(application_stylesheet())
        motion = ModuleMotionStrip()
        motion.setPaused(True)
        motion.set_module(tab)
        motion.resize(shape['width'], shape['height'])
        motion.ensurePolished()
        manifest[key] = render_panel_motion(motion, path, appearance)
        motion.deleteLater()
        rendered[identity] = key
    if tab == 'aix_recipe_tab':
        # Recipe Analyzer's reduced-motion still uses its opening pose.
        with Image.open(site / 'assets/native/panels' / f'{key}.webp') as source_panel:
            panel = source_panel.convert('RGBA')
        with Image.open(path) as movie:
            panel.alpha_composite(movie.convert('RGBA'), (2 * shape['x'], 2 * shape['y']))
        panel.save(output / f'{key}.webp', lossless=True, method=6)
    entry = manifest[key]
    print(f'{key}: {entry["duration_ms"]} ms, {entry["frames"]} encoded frames', flush=True)

(output / 'motion-manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
