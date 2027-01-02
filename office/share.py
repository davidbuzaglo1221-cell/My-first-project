"""Builds a stand-alone demo copy of the office (sample data, lighter textures) for a private link.
usage: python3 share.py SNAPSHOT.json OUT_DIR . Real logs never enter it."""
import io, json, shutil, struct, subprocess, sys
from pathlib import Path
from urllib.parse import unquote
from PIL import Image
src, out = Path(__file__).parent / 'public', Path(sys.argv[2])
if out.exists(): shutil.rmtree(out)
shutil.copytree(src, out, ignore=shutil.ignore_patterns('furniture'))
def shrink(p, side):
    im = Image.open(p); im.thumbnail((side, side)); b = io.BytesIO()
    if im.mode in ('RGBA', 'LA', 'P'): im.save(b, 'PNG', optimize=True); return b.getvalue(), 'image/png'
    im.convert('RGB').save(b, 'JPEG', quality=82); return b.getvalue(), 'image/jpeg'
for g in (src / 'models/furniture').glob('*/*.gltf'):  # one .glb per item
    d = json.loads(g.read_text()); blob = bytearray(); base = []
    for b in d['buffers']: base.append(len(blob)); blob += (g.parent / unquote(b['uri'])).read_bytes(); blob += b'\0' * (-len(blob) % 4)
    for v in d['bufferViews']: v['byteOffset'] = v.get('byteOffset', 0) + base[v['buffer']]; v['buffer'] = 0
    for i in d.get('images', []):
        data, mime = shrink(g.parent / unquote(i.pop('uri')), 512)
        i.update(bufferView=len(d['bufferViews']), mimeType=mime); d['bufferViews'].append({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data)})
        blob += data + b'\0' * (-len(data) % 4)
    d['buffers'] = [{'byteLength': len(blob)}]; j = json.dumps(d, separators=(',', ':')).encode(); j += b' ' * (-len(j) % 4)
    o = out / f'models/furniture/{g.stem}.glb'; o.parent.mkdir(parents=True, exist_ok=True)
    o.write_bytes(struct.pack('<4sII', b'glTF', 2, 28 + len(j) + len(blob)) + struct.pack('<I4s', len(j), b'JSON') + j + struct.pack('<I4s', len(blob), b'BIN\0') + blob)
subprocess.run(['node', 'share-slim.mjs', str((out / 'models/furniture').resolve())], cwd=Path(__file__).parent, check=True)
for p in (out / 'models/people').rglob('*'):
    if p.suffix in ('.jpg', '.webp', '.png'):
        im = Image.open(p)
        if max(im.size) > 1024: im.thumbnail((1024, 1024)); im.save(p, quality=82)
def sub(name, *pairs):
    p = out / name; s = p.read_text()
    for a, b in pairs: assert a in s, (name, a); s = s.replace(a, b)
    p.write_text(s)
cdn = 'https://cdn.jsdelivr.net/npm/three@0.188.0/'
sub('index.html', ('"/style.css"', '"style.css"'), ('"/main.js"', '"main.js"'), ('"/three/build/', f'"{cdn}build/'), ('"/three/examples/', f'"{cdn}examples/'),
    ('</title>', '</title>\n<meta name="claude:search" content="משרד תלת־ממדי שמציג צוותי סוכנים: חדר לכל פרויקט, דמויות שעובדות ליד שולחן או נחות בקפיטריה ובחדר המשחקים, תפריט וכרטיס לכל עובד. נתוני דוגמה.">'),
    ('<script type="importmap">', '<script>window.createImageBitmap = undefined</script>\n<script type="importmap">'),
    ('<p id="note"', '<p class="demo">הדגמה. המשימות והזמנים הם נתוני דוגמה</p>\n<p id="note"'))
sub('style.css', ('url(/fonts/', 'url(fonts/'))
for p in out.glob('models/*.md'): p.unlink()
with (out / 'style.css').open('a') as f: f.write('\n.demo{position:fixed;bottom:max(14px,env(safe-area-inset-bottom));left:16px;margin:0;font-size:13px;color:#cdbfae;pointer-events:none}.note{bottom:max(40px,calc(env(safe-area-inset-bottom) + 26px))}\n')
sub('kit.js', ('`/models/furniture/${n}/${n}.gltf`', '`models/furniture/${n}.glb`'), ("import { MeshoptSimplifier as Simple } from 'three/addons/libs/meshopt_simplifier.module.js';\n", ''), ('    await Simple.ready;\n', ''), ("if (n !== 'projector_screen') m.geometry = this.slim(m.geometry, /pachira/.test(n)); ", ''))
sub('people.js', ("'/models/", "'models/"), ('`/models/', '`models/'))
sub('main.js', ("new EventSource('/events')", 'new Demo()'), ('// ---- start ----', "import { Demo } from './demo.js';\nTHREE.DefaultLoadingManager.onProgress = (_, n, all) => { if (!document.body.classList.contains('ready')) note.textContent = `טוען את המשרד… ${n} מתוך ${all}`; };"))
snap = json.loads(Path(sys.argv[1]).read_text()); snap['limits'] = None
(out / 'demo.js').write_text('const SNAP = ' + json.dumps(snap, ensure_ascii=False) + ''';
// Sample data only. Every few seconds someone starts or finishes, so people get up and walk.
const STEPS = [['journey-lead', 'עורך קובץ'], ['site-developer', null], ['fitness-developer', 'כותב קובץ'], ['barber-tester', null], ['system-tester', 'מריץ פקודה'], ['journey-lead', null],
  ['site-developer', 'עורך קובץ'], ['fitness-developer', null], ['barber-tester', 'מריץ פקודה'], ['system-tester', null]];
export class Demo {
  constructor() {
    const shift = Date.now() - SNAP.at, all = SNAP.rooms.flatMap(r => r.people); let n = 0; SNAP.at = Date.now();
    for (const p of all) { for (const k of ['since', 'lastAt']) if (p[k]) p[k] += shift; for (const t of p.tasks) t.at += shift; }
    const send = () => this.onmessage?.({ data: JSON.stringify(SNAP) });
    setTimeout(send);
    setInterval(() => {
      if (!document.body.classList.contains('ready') || document.hidden) return;
      const [id, activity] = STEPS[n++ % STEPS.length], p = all.find(x => x.id === id), now = Date.now();
      Object.assign(p, { state: activity ? 'working' : 'idle', activity, since: activity ? now : null, lastAt: now, running: activity ? 1 : 0 }); SNAP.at = now; send();
    }, 9000);
  }
}
''')
