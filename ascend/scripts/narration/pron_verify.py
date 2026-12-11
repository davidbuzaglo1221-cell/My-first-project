"""Second pass for homographs: which reading did the voice actually choose? For every candidate word (a word the
library reads in more than one way), the sentence is recorded as the app sends it and once per possible reading,
with only that word vowel-marked. The plain word is compared with each marked one; the closest is what the voice
said. Usage: pron_verify.py <shard> <shards>  (reads pron/cands.json, writes $OUT/verify-<shard>.jsonl)"""
import asyncio, json, os, re, sys
from pron_scan_lib import NAMES, record, pcm, distance
from masc import masc

SHARD, SHARDS = int(sys.argv[1]), int(sys.argv[2])
OUT = os.environ.get('OUT', 'verify-out'); os.makedirs(OUT, exist_ok=True)
cands = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'pron/cands.json')))[SHARD::SHARDS]
TOK = re.compile(r'^([^א-ת]*)(.*?)([^א-ת]*)$')

def with_word(text, i, form):
    toks = masc(text).split(' ')
    pre, _, post = TOK.match(toks[i]).groups()
    toks[i] = pre + form + post
    return ' '.join(toks)

async def one(sem, voice, c, plain_cache, fh):
    async with sem:
        key = (voice, c['text'])
        if key not in plain_cache: plain_cache[key] = asyncio.ensure_future(record(voice, masc(c['text'])))
        res = await asyncio.gather(plain_cache[key], *[record(voice, with_word(c['text'], c['i'], v)) for v in c['variants']])
    (a, wa), rest = res[0], res[1:]
    n = len(c['text'].split(' '))
    if a is None or len(wa) != n: fh.write(json.dumps({'voice': voice, **c, 'skip': 'plain'}, ensure_ascii=False) + '\n'); return
    A = pcm(a); s, e = wa[c['i']]; pa = A[int(s * 16000): int(e * 16000)]
    ds = []
    for b, wb in rest:
        if b is None or len(wb) != n: ds.append(None); continue
        B = pcm(b); s2, e2 = wb[c['i']]
        ds.append(round(distance(pa, B[int(s2 * 16000): int(e2 * 16000)]), 2))
    fh.write(json.dumps({'voice': voice, **c, 'd': ds}, ensure_ascii=False) + '\n')

async def main():
    sem = asyncio.Semaphore(int(os.environ.get('CONC', '6')))
    fh = open(f'{OUT}/verify-{SHARD}.jsonl', 'w'); cache = {}
    jobs = [one(sem, v, c, cache, fh) for c in cands for v in NAMES]
    for k in range(0, len(jobs), 100):
        await asyncio.gather(*jobs[k:k + 100]); fh.flush(); print(f'{min(k + 100, len(jobs))}/{len(jobs)}', flush=True)
asyncio.run(main())
