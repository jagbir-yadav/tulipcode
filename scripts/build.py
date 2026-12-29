"""Build only from the verified upstream Windows release. Keep editor state out."""
import time, os, re, subprocess, json, zipfile, sys, shutil, tempfile, hashlib, argparse
from urllib.parse import urlparse
from pathlib import Path
root=Path(__file__).resolve().parents[1]
lock=json.loads((root/'engine/lock.json').read_text())
parser=argparse.ArgumentParser()
parser.add_argument('--archive',type=Path,default=root/'arcode-opensource/release'/lock['archive'])
parser.add_argument('--version',default='1.0.0')
parser.add_argument('--channel',choices=['stable','beta'],default='stable')
parser.add_argument('--production',action='store_true',help='Use the Tulipcode production catalog and public release key')
parser.add_argument('--origin')
parser.add_argument('--public-key',type=Path)
parser.add_argument('--team-preview',action='store_true',help='Separate private installer with the legacy reset stack disabled')
parser.add_argument('--skip-installer',action='store_true')
parser.add_argument('--stage',action='store_true',help='Keep a portable copy in a new TULIPCODE folder')
args=parser.parse_args()
if args.stage and (root/'TULIPCODE').exists():parser.error('Stage requires a fresh checkout to protect your working copy')
if not re.fullmatch(r'(0|[1-9]\d{0,5})(\.(0|[1-9]\d{0,5})){2}',args.version): parser.error('Use X.Y.Z')
if args.production:
    if args.origin or args.public_key:parser.error('Choose --production or a custom origin and key')
    args.origin='https://tulipcode.opentulip.in'
if not args.production and bool(args.origin)!=bool(args.public_key):parser.error('Production needs both --origin and --public-key')
if args.origin and not re.fullmatch(r'https://[a-z0-9][-a-z0-9.]*[a-z0-9]',args.origin):parser.error('Expected an HTTPS origin')
key='-----BEGIN PUBLIC KEY-----\nMCowBQYDK2VwAyEASROiuswQIQ6s7qMbQLDQxmanz9Xrnh3NUglc4ecD3nU=\n-----END PUBLIC KEY-----' if args.production else None
if args.public_key:key=args.public_key.read_text().strip()
if key is not None:
    if not key.startswith('-----BEGIN PUBLIC KEY-----') or 'PRIVATE' in key:parser.error('Public PEM only')
    subprocess.run(['node','-e',"if(require('node:crypto').createPublicKey(process.argv[1]).asymmetricKeyType!=='ed25519')process.exit(1)",'--',key],check=True)
config=dict(origin=args.origin or 'http://127.0.0.1:47321',key=key,channel=args.channel,version=args.version)
def digest(path):
    with path.open('rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()
if digest(args.archive)!=lock['sha256']:raise SystemExit('Upstream checksum mismatch')
build=root/'build'
build.mkdir(exist_ok=True)
with tempfile.TemporaryDirectory(dir=build) as folder:
    repo=Path(folder)
    app=repo/'app'
    dest=repo/'package'
    with zipfile.ZipFile(args.archive) as z:
        for item in z.infolist():
            if item.filename.removeprefix('./').split('/')[0] in ('desktop-pkg','freebuff','deps','electron'):
                rel=item.filename.removeprefix('./')
                original=rel.startswith('desktop-pkg/') and not rel.startswith('desktop-pkg/node_modules/')
                z.extract(item,app if original else dest)
    if digest(app/'desktop-pkg/resources/opencode-cli.exe')!=lock['engineSha256']:raise SystemExit('Engine checksum mismatch')
    for name in ['LICENSE','THIRD_PARTY_NOTICES.md']:shutil.copyfile(root/'engine'/name,repo/name)
    shutil.copytree(app/'desktop-pkg',dest/'desktop-pkg',dirs_exist_ok=True)
    env=dict(os.environ,TULIP_UPSTREAM=str(repo),TULIP_OUTPUT=str(dest),TULIP_BUILD_CONFIG=json.dumps(config))
    subprocess.run([sys.executable,root/'brand.py'],env=env,check=True,cwd=root)
    shutil.copyfile(root/'LICENSE',dest/'TULIPCODE-LICENSE.txt')
    if args.team_preview:
        out=dest/'desktop-pkg/out'
        (out/'main/reset-engine.js').write_text('export function arcBoot() {}\n','utf8')
        shutil.copyfile(root/'studio/usage-footer.js',out/'renderer/reset-toolbar.js')
        usage=out/'renderer/assets'/lock['chunks']['usage']
        usage.write_text(usage.read_text('utf8').replace('if(at===undefined)return',"localStorage.setItem('tulip.usage.next',String(at||0));window.dispatchEvent(new Event('tulip:usage-time'));if(at===undefined||localStorage.getItem('tulip.usage.watch')!=='true')return"),'utf8')
    for name in ['main/team.mjs','main/team-install.mjs','main/index.js','preload/index.cjs','renderer/personas.js','renderer/studio.js','renderer/reset-toolbar.js','main/runtime.mjs','main/reset-engine.js']:
        subprocess.run(['node','--check',dest/'desktop-pkg/out'/name],check=True)
    for script in (dest/'desktop-pkg/out/renderer/assets').glob('dropzone-*.js'):
        subprocess.run(['node','--check',script],check=True)
    if not (dest/'tulipcode.exe').exists(): raise SystemExit('Launcher compiler missing')
    if not args.skip_installer:
        iscc=os.environ.get('ISCC') or shutil.which('ISCC.exe') or r'C:\Program Files (x86)\Inno Setup 6\ISCC.exe'
        name='tulipcode-Setup-'+args.version+'-'+(args.channel if key else 'local')+'-win-x64'
        recipe=root/'installer/tulipcode.iss'
        output=root/'dist'
        if args.team_preview:
            name='tulipcode-TeamPreview-'+args.version+'-win-x64'
            output=root/'private'
            output.mkdir(exist_ok=True)
            iss=recipe.read_text('utf8').replace('F68C1231-EF95-4CC1-A27B-E55D350AA470','A364E92D-2B61-49C7-8DB0-22BD42D9BC31').replace('AppName=tulipcode','AppName=tulipcode Team Preview').replace(r'Programs\tulipcode',r'Programs\tulipcode-team-preview').replace(r'}\tulipcode"; Filename',r'}\tulipcode Team Preview"; Filename').replace(r'OutputDir=..\dist','OutputDir='+str(output))
            recipe=repo/'preview.iss'
            recipe.write_text(iss,'utf8')
        # Windows may hold a newly extracted dependency open during scanning.
        for attempt in range(3):
            try:
                subprocess.run([iscc,'/Qp','/DStaging='+str(dest),'/DReleaseVersion='+args.version,'/DOutputName='+name,recipe],check=True)
                break
            except subprocess.CalledProcessError:
                if attempt==2:raise
                time.sleep(8)
        installer=output/(name+'.exe')
        installer.with_suffix('.sha256').write_text(digest(installer)+'  '+installer.name+'\n',encoding='utf8')
        print('Built',installer)
    if args.stage:dest.rename(root/'TULIPCODE')

