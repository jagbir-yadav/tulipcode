"""Package the generated Tulip Code PNG for the desktop app and its launcher."""
import base64
import os
from desktop.engine import integrate
from pathlib import Path
import re
import shutil
import struct
import subprocess
import tempfile
import time
from studio.network_ui import patch_ui

base = Path(__file__).resolve().parent
studio = base / 'studio'
dest = Path(os.environ.get('TULIP_OUTPUT',base / 'TULIPCODE'))
pkg = dest / 'desktop-pkg'
web = pkg / 'out/renderer'
icons = pkg / 'resources/icons'
source = studio / 'tulipcode.png'


def png_size(path):
    with path.open('rb') as f:
        header = f.read(24)
    if not header.startswith(b'\x89PNG\r\n\x1a\n'):
        raise ValueError(f'Expected a PNG at {path}')
    return struct.unpack('>II', header[16:24])


def install():
    if png_size(source)[0] != png_size(source)[1]:
        raise ValueError('The application icon must be square')
    patch_ui(web / 'assets')
    # One generated master. ffmpeg supplies the native pixel sizes only.
    targets = {path: png_size(path)[0] for path in icons.rglob('*.png')}
    for pattern in ['favicon*.png', 'apple-touch-icon*.png', 'web-app-manifest*.png',
                    'social-share*.png']:
        for path in web.glob(pattern):
            targets[path] = png_size(path)[0]
    targets[web / 'tulipcode-mark.png'] = 96
    win_sizes = (256, 128, 96, 64, 48, 40, 32, 24, 20, 16)
    mac_types = {'icp4':16, 'icp5':32, 'icp6':64, 'ic07':128, 'ic08':256,
                 'ic09':512, 'ic10':1024, 'ic11':32, 'ic12':64, 'ic13':256, 'ic14':512}
    with tempfile.TemporaryDirectory() as tmp:
        frames = {}
        for size in sorted(set(targets.values()) | set(win_sizes) | set(mac_types.values())):
            frame = Path(tmp) / f'{size}.png'
            subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', source,
                            '-vf', f'scale={size}:{size}:flags=lanczos', '-frames:v', '1',
                            '-pix_fmt', 'rgba', frame], check=True)
            frames[size] = frame.read_bytes()
        # Both file formats store standard PNGs in a platform-specific container.
        toc = struct.pack('<HHH', 0, 1, len(win_sizes))
        payload = b''
        for size in win_sizes:
            data = frames[size]
            toc += struct.pack('<BBBBHHII', size % 256, size % 256, 0, 0, 1, 32,
                               len(data), 6 + 16 * len(win_sizes) + len(payload))
            payload += data
        ico = toc + payload
        for path in [studio / 'tulipcode.ico', dest / 'TULIPCODE.ico',
                     icons / 'icon.ico', *web.glob('favicon*.ico')]:
            path.write_bytes(ico)
        chunks = b''.join(struct.pack('>4sI', key.encode(), 8 + len(frames[n])) + frames[n]
                          for key, n in mac_types.items())
        (icons / 'icon.icns').write_bytes(struct.pack('>4sI', b'icns', len(chunks)+8) + chunks)
        for path, size in targets.items():
            path.write_bytes(frames[size])
        data = base64.b64encode(frames[256]).decode()
        for path in web.glob('favicon*.svg'):
            path.write_text('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256">'
                            f'<image width="256" height="256" href="data:image/png;base64,{data}"/></svg>')
    for emblem in ['shield.png', 'mask.png']:
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', studio / emblem,
                        '-vf', 'scale=128:128:flags=lanczos', '-pix_fmt', 'rgba',
                        '-frames:v', '1', web / emblem], check=True)
    for name in ['qoder.svg', 'freebuff.png', 'tulipcode.png', 'studio.js', 'replies.css', 'eclipse.png',
                 'fracture.js', 'fracture.css', 'agent.js', 'agent.css', 'reset-toolbar.js',
                 'guardian.js', 'storm.png', 'activation.mp3']:
        shutil.copyfile(studio / name, web / name)
    for target, extension in [('tulip.css', 'css'), ('studio.js', 'js')]:
        parts = [(studio / f'{name}.{extension}').read_text('utf8') for name in ['studio','settings']]
        (web / target).write_text(('\n;\n' if extension=='js' else '\n').join(parts), 'utf8')
    html = web / 'index.html'
    version = str(time.time_ns())
    markup = html.read_text('utf8')
    if './fracture.css' not in markup:
        markup = markup.replace('</head>', '<link rel="stylesheet" href="./fracture.css"></head>')
    if './replies.css' not in markup:
        markup = markup.replace('</head>', '<link rel="stylesheet" href="./replies.css"></head>')
    if './agent.css' not in markup:
        markup = markup.replace('</head>', '<link rel="stylesheet" href="./agent.css"></head>')
    if './agent.js' not in markup:
        markup = markup.replace('</body>', '<script defer src="./agent.js"></script></body>')
    if './fracture.js' not in markup:
        markup = markup.replace('</body>', '<script defer src="./fracture.js"></script></body>')
    if './guardian.js' not in markup:
        markup = markup.replace('<script defer src="./fracture.js',
                                '<script defer src="./guardian.js"></script><script defer src="./fracture.js')
    if './reset-toolbar.js' not in markup:
        markup = markup.replace('</body>', '<script defer src="./reset-toolbar.js"></script></body>')
    html.write_text(re.sub(r'(tulip\.css|studio\.js|replies\.css|agent\.css|agent\.js|guardian\.js|fracture\.js|fracture\.css|reset-toolbar\.js)(?:\?v=\d+)?(?=")',
                           r'\1?v=' + version, markup), 'utf8')
    integrate(pkg)
    print(f'Installed {len(targets)} PNGs and {len(win_sizes)} Windows icon sizes.')
    compiler = Path('C:/Windows/Microsoft.NET/Framework64/v4.0.30319/csc.exe')
    if compiler.exists():
        subprocess.run([compiler, '/nologo', '/target:winexe', f'/out:{dest / "tulipcode.exe"}',
                        f'/win32icon:{studio / "tulipcode.ico"}', base / 'Launcher.cs'], check=True)
        print('Rebuilt tulipcode.exe with the new icon.')


if __name__ == '__main__':
    install()
