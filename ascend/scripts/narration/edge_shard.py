"""Record one shard of the book sentences with Microsoft's native Hebrew voices, for CI runners (each its own IP).
Usage: python edge_shard.py <voice> <shard> <shards>. Writes out/<voice>/<sha1(rate|text)>.mp3, the cache key render_edge.py uses."""
import asyncio, hashlib, json, os, sys
import edge_tts
VOICE, SHARD, SHARDS = sys.argv[1], int(sys.argv[2]), int(sys.argv[3])
NAMES = {'hila': 'he-IL-HilaNeural', 'avri': 'he-IL-AvriNeural'}
RATE = os.environ.get('RATE', '+5%')
HERE = os.path.dirname(os.path.abspath(__file__))
books = json.load(open(os.path.join(HERE, '../../voice-lab/books.json')))
texts = list(dict.fromkeys(s for bk in books for tr in bk['tracks'] for p in tr['paras'] for s in p))
mine = texts[SHARD::SHARDS]
out = os.path.join('out', VOICE); os.makedirs(out, exist_ok=True)
key = lambda t: os.path.join(out, hashlib.sha1(f'{RATE}|{t}'.encode()).hexdigest() + '.mp3')
ok = fail = 0
async def one(t):
    global ok, fail
    for attempt in range(6):
        try:
            c = edge_tts.Communicate(t, NAMES[VOICE], rate=RATE)
            data = b''.join([ch['data'] async for ch in c.stream() if ch['type'] == 'audio'])
            if len(data) > max(600, len(t) * 95):
                open(key(t), 'wb').write(data); ok += 1; return
        except Exception: pass
        await asyncio.sleep(2 + attempt * 3)
    fail += 1
async def main():
    q = iter(mine)
    async def worker():
        for t in q: await one(t)
    await asyncio.gather(*[worker() for _ in range(int(os.environ.get('CONC', '8')))])
asyncio.run(main())
print(f'{VOICE} shard {SHARD}: {ok} ok, {fail} failed of {len(mine)}')
