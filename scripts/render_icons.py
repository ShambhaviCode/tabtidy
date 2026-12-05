"""Rasterize assets/icon*.svg to the PNG sizes Chrome needs, using headless Chrome."""
import sys, pathlib
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
svg_big = (root / 'assets/icon.svg').read_text()
small_path = root / 'assets/icon-small.svg'
svg_small = small_path.read_text() if small_path.exists() else svg_big
out = root / 'public/icons'
out.mkdir(parents=True, exist_ok=True)
exe = sys.argv[1] if len(sys.argv) > 1 else None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=exe) if exe else p.chromium.launch()
    for size in (16, 32, 48, 128):
        svg = svg_small if size <= 32 else svg_big
        page = b.new_page(viewport={'width': size, 'height': size}, device_scale_factor=1)
        page.set_content(f'<html><body style="margin:0;background:transparent">{svg.replace("<svg ", f"<svg width=\"{size}\" height=\"{size}\" ", 1)}</body></html>')
        page.screenshot(path=str(out / f'icon-{size}.png'), omit_background=True, clip={'x': 0, 'y': 0, 'width': size, 'height': size})
        page.close()
    b.close()
print('icons written to', out)
