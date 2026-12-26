from pathlib import Path
import re,shutil,json,os
base=Path(__file__).resolve().parent
repo=Path(os.environ.get('TULIP_UPSTREAM',base/'arcode-opensource'))
dest=Path(os.environ.get('TULIP_OUTPUT',base/'TULIPCODE'))
src=repo/'app/desktop-pkg'
pkg=dest/'desktop-pkg'
web=pkg/'out/renderer'
for f in ['LICENSE','THIRD_PARTY_NOTICES.md']:shutil.copy(repo/f,dest/f)
meta=json.loads((src/'package.json').read_text('utf8'))
meta.update(name='tulipcode-desktop',productName='TULIPCODE')
(pkg/'package.json').write_text(json.dumps(meta,indent=2))
# Keep identifiers, routes, file names and storage keys stable.
for p in [src/'out/main/index.js',*list((src/'out/renderer/assets').glob('*.js'))]:
 s=p.read_text('utf8')
 if 'arcode' not in s.lower():continue
 t=re.sub(r'(?<![\w./:-])(?:arcode|Arcode)(?=[\s`",!?)<]|\.(?:\s|`))','TULIPCODE',s)
 t=t.replace('ai.arcode.desktop','ai.tulipcode.desktop').replace('arcode-specific','TULIPCODE-specific').replace('arcode-splash-done.flag','tulipcode-splash-done.flag')
 if t!=s:
  (pkg/p.relative_to(src)).write_text(t,'utf8')
  print(p.name,t.count('TULIPCODE'))
html=(src/'out/renderer/index.html').read_text('utf8')
html=re.sub('<nav id="arcode-community".*?</nav>','',html,flags=re.S).replace('>arcode</title>','>TULIPCODE</title>')
html=html.replace('</head>','<link rel="stylesheet" href="./tulip.css"></head>')
(web/'index.html').write_text(html,'utf8')
bridge=Path('resources/bridge-app/package.json')
(pkg/bridge).write_text((src/bridge).read_text().replace('arcode-bridge','tulipcode-bridge').replace('Arcode Bridge','TULIPCODE Bridge'))

# Install the editable studio layer after staging the original bundle.
studio=base/'studio'
shutil.copy(studio/'studio.css',web/'tulip.css')
shutil.copy(studio/'studio.js',web/'studio.js')
(web/'index.html').write_text(html.replace('</body>','<script defer src="./studio.js"></script></body>'),'utf8')
main,=(web/'assets').glob('main-*.js')
text=main.read_text('utf8').replace('AC Deny (Default)','Default chime').replace('MAKE YOURSELF AT HOME','TULIPCODE').replace('A workspace that feels like you.','Appearance').replace('Find your palette…','Search themes').replace('Permission deny sound','Permission sound').replace('Custom MP3/WAV or preset played when clicking Deny','Choose the sound that plays when you deny a request.')
main.write_text(text,'utf8')
# Compact lowercase wordmark. Coordinates share a 234 by 42 grid with the host.
glyphs=[
(2,'M5 4H11V12H20V17H11V30H20V36H5V17H0V12H5Z'),
(27,'M0 12H6V30H17V12H23V36H0Z'),
(57,'M0 3H6V30H11V36H0Z'),
(76,'M0 3H6V9H0ZM0 12H6V36H0Z'),
(91,'M0 12H23V36H6V42H0ZM6 18V30H17V18Z'),
(121,'M0 12H22V18H6V30H22V36H0Z'),
(149,'M0 12H23V36H0ZM6 18V30H17V18Z'),
(179,'M17 3H23V36H0V12H17ZM6 18V30H17V18Z'),
(209,'M0 12H23V26H6V31H23V36H0ZM6 16V22H17V16Z')]
lower='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 234 42">'+''.join(f'<path fill-rule="evenodd" transform="translate({x} 0)" d="{d}"/>' for x,d in glyphs)+'</svg>'
(web/'lower.svg').write_text(lower)
for p in [pkg/'out/main/index.js',pkg/'package.json',web/'index.html',pkg/bridge,*list((web/'assets').glob('*.js'))]:
 s=p.read_text('utf8')
 if 'TULIPCODE' in s:p.write_text(s.replace('TULIPCODE','tulipcode'),'utf8')
import time
version=str(time.time_ns())
p=web/'index.html'
p.write_text(p.read_text('utf8').replace('studio.js','studio.js?v='+version).replace('tulip.css','tulip.css?v='+version),'utf8')
from install_studio import install
install()

