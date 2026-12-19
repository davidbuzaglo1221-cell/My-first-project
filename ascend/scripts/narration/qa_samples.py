"""Hebrew Whisper (ivrit-ai) hears every Gemini sample: did the voice read the whole passage, and nothing else?
Writes ascend/voice-lab/gemini-samples/heard.json (voice -> text heard, share of the passage's words heard)."""
import json, os, re, subprocess
import numpy as np
from faster_whisper import WhisperModel
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../voice-lab', os.environ.get('SAMPLES', 'gemini-samples'))
REF = ('ג׳יימס קליר פותח בחשבון פשוט: אם תשתפר באחוז אחד בכל יום, בסוף שנה תהיה טוב פי שלושים ושבעה. אם תיגרע באחוז אחד '
       'בכל יום, תגיע כמעט לאפס. הרגלים הם הריבית דריבית של השיפור העצמי. הבעיה היא שהתוצאות מגיעות באיחור.')
w = lambda t: re.findall(r'[א-ת]+', re.sub(r'[֑-ׇ]', '', t))
m = WhisperModel('ivrit-ai/whisper-large-v3-turbo-ct2', device='cpu', compute_type='int8')
out = {}
for k in sorted(json.load(open(f'{D}/index.json'))):
    pcm = np.frombuffer(subprocess.run(['ffmpeg', '-loglevel', 'error', '-i', f'{D}/{k}.mp3', '-f', 'f32le', '-ac', '1', '-ar', '16000', '-'], capture_output=True).stdout, np.float32)
    segs, _ = m.transcribe(pcm, language='he', beam_size=3)
    t = ' '.join(s.text for s in segs).strip()
    ref, heard = w(REF), set(w(t))
    out[k] = {'heard': t, 'ref_words_heard': round(sum(x in heard for x in ref) / len(ref), 2), 'words': len(w(t))}
    print(k, out[k]['ref_words_heard'], out[k]['words'], t[-60:], flush=True)
json.dump(out, open(f'{D}/heard.json', 'w'), ensure_ascii=False, indent=1)
