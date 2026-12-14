"""Pronunciation sweep. 14.12.2026, David: 'the narrator reads without niqqud, the pronunciation comes out wrong'.
Every sentence Hila and Avri recorded is heard by Hebrew Whisper (ivrit-ai). Where the words heard differ from the script,
the sentence is re-recorded in niqqud variants (Phonikud vowels on the whole sentence, or only on the misheard words) and
the take Whisper hears best wins. A variant replaces the current take only when it is heard strictly better and its word
timings still line up with the screen words, so no sentence gets worse by this measure and the captions stay in sync.
Runs on GitHub's runners (nikud-sweep.yml); needs TTS_DIR with books.json and edge_cache_v2/.
  sweep.py scan <shard> <shards> <out-dir>   -> <out-dir>/best.json + stats, and the winning recordings under <out-dir>/cache
  sweep.py merge <in-dir> <nikud_best.json>  -> one table for nikud.py, and the summary of all shards"""
import asyncio, difflib, glob, json, os, re, shutil, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import nikud
import render_edge as R

HEB = re.compile('[א-ת]+')


def tokens(text):
    """Hebrew words without vowel marks, each with the index of the script word it came from (maqaf/hyphen split)."""
    out = []
    for i, w in enumerate(text.split(' ')):
        for part in re.split('[-־]', nikud.plain(w)):
            out += [(t, i) for t in HEB.findall(part)]
    return out


def errors(ref, heard):
    """Word errors (substitutions + deletions + insertions) and the script word indices that were misheard."""
    a, b = [t for t, _ in ref], [t for t, _ in tokens(heard)]
    n, bad = 0, set()
    for op, i1, i2, j1, j2 in difflib.SequenceMatcher(None, a, b, autojunk=False).get_opcodes():
        if op == 'equal': continue
        n += max(i2 - i1, j2 - j1)
        bad |= {ref[i][1] for i in range(i1, i2)} or ({ref[min(i1, len(ref) - 1)][1]} if ref else set())
    return n, bad


_pk = None


def full(text):
    """The whole sentence in Phonikud's vowels (from nikud.json, or the model when the sentence is newer than the table)."""
    global _pk
    if text not in nikud.table():
        if _pk is None:
            from huggingface_hub import hf_hub_download
            from phonikud_onnx import Phonikud
            _pk = Phonikud(hf_hub_download('Phonikud/phonikud-onnx', 'phonikud-1.0.int8.onnx'))
        nikud.table()[text] = nikud.standard(_pk.add_diacritics(text))
    mode, nikud.MODE = nikud.MODE, 'full'
    try: return nikud.voice_text(text)
    finally: nikud.MODE = mode


def candidates(text, cur, bad):
    f = full(text)
    out = [f]
    fw, cw = f.split(' '), cur.split(' ')
    if len(fw) == len(cw):
        out.append(' '.join(fw[i] if i in bad else w for i, w in enumerate(cw)))
    return [c for c in dict.fromkeys(out) if c != cur]


def scan(k, n, outdir):
    from faster_whisper import WhisperModel
    import numpy as np
    m = WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device='cpu', compute_type='int8', cpu_threads=4)

    def hear(path):
        raw = subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', path, '-f', 's16le', '-ac', '1', '-ar', '16000', '-'], capture_output=True).stdout
        segs, _ = m.transcribe(np.frombuffer(raw, np.int16).astype(np.float32) / 32768, language='he', beam_size=1, condition_on_previous_text=False)
        return ' '.join(s.text for s in segs)

    words = lambda p: len(json.load(open(p + '.w.json')))
    texts = list(dict.fromkeys(s for bk in R.books for tr in bk['tracks'] for p in tr['paras'] for s in p))[k::n]
    res, stats = {}, {}
    os.makedirs(f'{outdir}/cache', exist_ok=True)
    for v in R.NATIVE:
        st = stats[v] = {'sentences': 0, 'words': 0, 'err_before': 0, 'err_after': 0, 'flagged': 0, 'changed': 0}
        flagged = []
        for i, t in enumerate(texts):
            path = R.key(v, t, R.RATE)
            ref = tokens(t)
            if not ref or not os.path.exists(path): continue
            e, bad = errors(ref, hear(path))
            st['sentences'] += 1; st['words'] += len(ref); st['err_before'] += e; st['err_after'] += e
            if e: flagged.append((t, e, bad, path))
            if i % 100 == 0: print(v, i, len(texts), st, flush=True)
        st['flagged'] = len(flagged)
        jobs = [(t, c) for t, _, bad, _ in flagged for c in candidates(t, R.spoken_text(v, t), bad)]
        asyncio.run(R.synth_all({v: [(t, R.RATE, c) for t, c in jobs]}))
        for t, e, bad, path in flagged:
            best, best_e = None, e
            for c in candidates(t, R.spoken_text(v, t), bad):
                p = R.key(v, t, R.RATE, c)
                if not os.path.exists(p) or words(p) != words(path): continue  # timings must still match the screen words
                ce, _ = errors(tokens(t), hear(p))
                if ce < best_e: best, best_e = c, ce
            if best:
                res.setdefault(v, {})[t] = best
                st['changed'] += 1; st['err_after'] -= e - best_e
                p = R.key(v, t, R.RATE, best)
                os.makedirs(f'{outdir}/cache/{v}', exist_ok=True)
                for f in (p, p + '.w.json'): shutil.copy(f, f'{outdir}/cache/{v}/')
        print('DONE', v, st, flush=True)
    json.dump({'best': res, 'stats': stats}, open(f'{outdir}/best.json', 'w', encoding='utf-8'), ensure_ascii=False)


def merge(indir, table_path):
    table = json.load(open(table_path, encoding='utf-8')) if os.path.exists(table_path) else {}
    total = {}
    for f in sorted(glob.glob(f'{indir}/**/best.json', recursive=True)):
        d = json.load(open(f, encoding='utf-8'))
        for v, rows in d['best'].items(): table.setdefault(v, {}).update(rows)
        for v, st in d['stats'].items():
            for x, y in st.items(): total.setdefault(v, {}).setdefault(x, 0); total[v][x] += y
    json.dump(table, open(table_path, 'w', encoding='utf-8'), ensure_ascii=False, indent=0, sort_keys=True)
    for v, st in total.items():
        st['wer_before'] = round(st['err_before'] / max(1, st['words']), 4); st['wer_after'] = round(st['err_after'] / max(1, st['words']), 4)
        print(v, st, flush=True)
    return total


if __name__ == '__main__':
    if sys.argv[1] == 'scan': scan(int(sys.argv[2]), int(sys.argv[3]), sys.argv[4])
    elif sys.argv[1] == 'merge': print(json.dumps(merge(sys.argv[2], sys.argv[3]), ensure_ascii=False))
    elif sys.argv[1] == 'selftest':
        n, bad = errors(tokens('הוא קָרָא את הספר'), 'הוא קרע את ספר')
        assert n == 2 and bad == {1, 3}, (n, bad)
        assert errors(tokens('אי-ודאות גדולה'), 'אי ודאות גדולה')[0] == 0
        print('selftest ok')
