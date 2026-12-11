"""Rank the words of pron_scan.py output: per voice, how far each word's plain reading is from the vowel-marked one,
compared with all words of similar length. Writes report.json (grouped by word) and top.tsv (instances in context).
Usage: pron_report.py <dir with scan-*.jsonl>"""
import collections, glob, json, re, sys, numpy as np
D = sys.argv[1]
rows = [json.loads(l) for f in sorted(glob.glob(f'{D}/scan-*.jsonl')) for l in open(f)]
ok = [r for r in rows if 'd' in r]
print('sentences scanned', len(ok), 'skipped', len(rows) - len(ok), collections.Counter(r['skip'][:8] for r in rows if 'skip' in r).most_common(5))
strip = lambda w: re.sub(r'[^א-ת]', '', w)
inst = []
for r in ok:
    for i, (p, v) in enumerate(zip(r['text'].split(' '), r['voc'].split(' '))):
        d, ratio = r['d'][i]
        inst.append(dict(voice=r['voice'], id=r['id'], w=strip(p), voc=re.sub(r'[^ְ-ׇא-ת]', '', v), d=d, ratio=ratio, i=i, text=r['text']))
# normalise by word length band and voice: a short word's DTW cost is noisier
for voice in {x['voice'] for x in inst}:
    for band in range(0, 20):
        grp = [x for x in inst if x['voice'] == voice and min(len(x['w']), 8) == band]
        if len(grp) < 30: continue
        a = np.array([x['d'] for x in grp]); med, mad = np.median(a), np.median(np.abs(a - np.median(a))) * 1.4826 + 1e-6
        for x in grp: x['z'] = round(float((x['d'] - med) / mad), 2)
inst = [x for x in inst if 'z' in x and x['w']]
by = collections.defaultdict(list)
for x in inst: by[(x['w'], x['voc'])].append(x)
groups = []
for (w, voc), xs in by.items():
    zs = [x['z'] for x in xs]
    groups.append(dict(w=w, voc=voc, n=len(xs), med_z=round(float(np.median(zs)), 2), high=sum(z > 4 for z in zs),
                       voices=dict(collections.Counter(x['voice'] for x in xs if x['z'] > 4)),
                       example=max(xs, key=lambda x: x['z'])['text']))
# recurring problems first: words that sound different in most of their sentences
groups.sort(key=lambda g: (-(g['high'] >= 2 and g['med_z'] > 3), -g['med_z'] * min(g['n'], 6)))
json.dump(groups[:1500], open(f'{D}/report.json', 'w'), ensure_ascii=False, indent=0)
top = sorted(inst, key=lambda x: -x['z'])[:3000]
with open(f'{D}/top.tsv', 'w') as fh:
    for x in top: fh.write('\t'.join(map(str, [x['z'], x['voice'], x['id'], x['w'], x['voc'], x['ratio'], x['text']])) + '\n')
print('words', len(inst), 'groups', len(groups), 'z>4', sum(x['z'] > 4 for x in inst))
