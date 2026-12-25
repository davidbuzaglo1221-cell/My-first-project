"""Records the narration with Gemini TTS (free key), one request per voice, falling back over the free models."""
import base64, json, os, re, sys, time, urllib.error, urllib.request, wave
L = [l.split('|||')[1].strip() for l in open('reels/maison-01/script.txt') if '|||' in l]
os.makedirs('voice-out', exist_ok=True)
MODELS = ['gemini-3.1-flash-tts-preview', 'gemini-2.5-flash-preview-tts', 'gemini-2.5-pro-preview-tts']
JOBS = {
 'narrator': ('Charon', 'Read this Hebrew text as the narrator of a prestigious investigative documentary: deep, low male voice, grave, authoritative and completely deadpan, never amused, crisp pace, with a clear one-second pause between lines. Native Israeli accent. Read only the text itself.', '\n\n'.join(L[:9] + [L[11]])),
 'barber': ('Orus', 'Say this Hebrew line as a relaxed, charismatic young Israeli barber greeting an exhausted friend: warm, dry humour, street-smart, slightly amused, natural conversation. Native Israeli accent. Read only the text itself.', L[10]),
}
for name, (voice, style, text) in JOBS.items():
    for m in MODELS:
        body = {'contents': [{'parts': [{'text': f'{style}\n\n{text}'}]}], 'generationConfig': {'responseModalities': ['AUDIO'], 'speechConfig': {'voiceConfig': {'prebuiltVoiceConfig': {'voiceName': voice}}}}}
        rq = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent', data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': os.environ['GEMINI_API_KEY']})
        try:
            r = json.load(urllib.request.urlopen(rq, timeout=300))
            p = next(p['inlineData'] for p in r['candidates'][0]['content']['parts'] if 'inlineData' in p)
            rate = int(re.search(r'rate=(\d+)', p['mimeType']).group(1))
            w = wave.open(f'voice-out/{name}.wav', 'wb'); w.setnchannels(1); w.setsampwidth(2); w.setframerate(rate); w.writeframes(base64.b64decode(p['data'])); w.close()
            print(name, m, 'ok'); break
        except urllib.error.HTTPError as e: print(name, m, e.code, e.read().decode(errors='replace')[:200])
        except Exception as e: print(name, m, repr(e)[:200])
        time.sleep(3)
