"""Listens to finished recordings with Hebrew Whisper and checks that the captions follow the voice: every sentence's start
time in the book's .json is compared with the moment that sentence is actually heard in the .m4a.
Usage: verify_sync.py <voice>[,<voice>...]   env: AUDIO_OUT, TTS_DIR, BOOKS, PART/PARTS, REPORT; exits 1 when a chapter is off."""
import json, os, sys
import numpy as np
from render_gemini import OUT, SR, align, books, decode


def verdict(starts, heard, q):
    """Off when many words are not the script's, or the captions sit away from the voice."""
    diff = np.abs(np.array(starts) - np.array(heard))
    med, p90 = float(np.median(diff)), float(np.percentile(diff, 90))
    return {'matched': q['matched'], 'median': round(med, 2), 'p90': round(p90, 2), 'max': round(float(diff.max()), 2),
            'ok': q['matched'] >= 0.75 and q['heard_ratio'] <= 1.2 and med <= 0.5 and p90 <= 1.2}


def main():
    text = {t['id']: [s for p in t['paras'] for s in p] for b in books() for t in b['tracks']}
    only = [b for b in os.environ.get('BOOKS', '').split(',') if b]
    jobs = [(v, f[:-5]) for v in sys.argv[1].split(',') for f in sorted(os.listdir(f'{OUT}/{v}')) if f.endswith('.json')]
    jobs = [j for j in jobs if not only or j[1] in only][int(os.environ.get('PART', '0'))::int(os.environ.get('PARTS', '1'))]
    report = []
    for v, bid in jobs:
        meta = json.load(open(f'{OUT}/{v}/{bid}.json'))
        audio = decode(f'{OUT}/{v}/{bid}.m4a')
        for tid, t in meta['tracks'].items():
            sents = text.get(tid)
            if not sents or len(sents) != len(t['s']):
                r = {'ok': False, 'why': f"text has {len(sents or [])} sentences, the recording {len(t['s'])}"}
            else:
                w = audio[int(t['o'] * SR): int((t['o'] + t['d']) * SR)]
                heard, _, q = align(w, SR, sents)
                r = verdict(t['s'], heard, q)
            report.append({'voice': v, 'id': tid, **r})
            print('ok ' if r['ok'] else 'OFF', v, tid, {k: x for k, x in r.items() if k != 'ok'}, flush=True)
    json.dump(report, open(os.environ.get('REPORT', 'sync-report.json'), 'w'), ensure_ascii=False)
    bad = [r for r in report if not r['ok']]
    print(f'{len(report)} chapters heard, {len(bad)} off', flush=True)
    return 1 if bad or not report else 0


if __name__ == '__main__':
    q = {'matched': 0.95, 'heard_ratio': 1.0}
    assert verdict([0, 2, 5], [0.1, 2.1, 5.2], q)['ok']
    assert not verdict([0, 2, 5], [0, 4, 9], q)['ok'] and not verdict([0, 2], [0, 2], {**q, 'matched': 0.4})['ok']
    sys.exit(main())
