"""Record a short product video of the live demo (landing page + real popup UI).
Output: launch/tabtidy-demo.mp4 (needs ffmpeg) and .webm. Serve site/ on :4174 first."""
import pathlib, shutil, subprocess, sys, tempfile
from playwright.sync_api import sync_playwright

root = pathlib.Path(__file__).resolve().parent.parent
out = root / 'launch'
out.mkdir(exist_ok=True)
tmp = pathlib.Path(tempfile.mkdtemp())
chrome = sys.argv[1] if len(sys.argv) > 1 else None
with sync_playwright() as p:
    b = p.chromium.launch(executable_path=chrome) if chrome else p.chromium.launch()
    ctx = b.new_context(viewport={'width': 1280, 'height': 720}, record_video_dir=str(tmp), record_video_size={'width': 1280, 'height': 720})
    pg = ctx.new_page()
    pg.goto('http://localhost:4174/index.html')
    pg.wait_for_timeout(2400)                       # hero
    pg.evaluate("document.querySelector('#strip').scrollIntoView({block: 'center'})")
    pg.wait_for_timeout(3200)                       # the strip sorts itself into groups
    pg.evaluate("document.querySelector('#try .frame').scrollIntoView({block: 'center'})")
    pg.wait_for_timeout(1800)
    f = pg.frame_locator('#try iframe')
    f.get_by_role('button', name='Preview').click()
    pg.wait_for_timeout(2600)
    f.get_by_role('button', name='Cancel').click()
    pg.wait_for_timeout(600)
    f.get_by_role('button', name='Tidy my tabs').click()
    pg.wait_for_timeout(3200)                       # chips cluster, tab strip turns into groups
    f.get_by_role('button', name='Done').click()
    pg.wait_for_timeout(700)
    f.get_by_role('button', name='Search tabs').click()
    for ch in 'gossip':
        pg.keyboard.type(ch)
        pg.wait_for_timeout(110)
    pg.wait_for_timeout(1400)
    pg.keyboard.press('Enter')
    pg.wait_for_timeout(1600)
    pg.evaluate("document.querySelector('#private').scrollIntoView()")
    pg.wait_for_timeout(1800)
    ctx.close()
    b.close()
webm = next(tmp.glob('*.webm'))
shutil.copy(webm, out / 'tabtidy-demo.webm')
if shutil.which('ffmpeg'):
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', str(out / 'tabtidy-demo.webm'), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', str(out / 'tabtidy-demo.mp4')], check=True)
print('video written to', out)
