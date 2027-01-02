"""Narrator sample: Charon (Gemini TTS), the voice David chose by ear. One request on the free quota."""
import base64,json,os,urllib.request,urllib.error,wave
T=open('reels/maison-savta/gen/vo.txt').read().strip()
S='Read this Hebrew text as a dry, deadpan Israeli comedian telling friends a true ridiculous story from a phone video: fast, natural, conversational, completely serious, tiny pauses before each punchline, never like an announcer. Read only the text itself.'
for m in ('gemini-3.1-flash-tts-preview','gemini-2.5-flash-preview-tts'):
    b={'contents':[{'parts':[{'text':S+'\n\n'+T}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'prebuiltVoiceConfig':{'voiceName':'Charon'}}}}}
    try:
        r=json.load(urllib.request.urlopen(urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent',json.dumps(b).encode(),{'Content-Type':'application/json','x-goog-api-key':os.environ['GEMINI_API_KEY']}),timeout=300))
        a=next(p['inlineData'] for p in r['candidates'][0]['content']['parts'] if 'inlineData' in p)
        w=wave.open('vo.wav','wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(24000);w.writeframes(base64.b64decode(a['data']));w.close();print('ok',m);break
    except urllib.error.HTTPError as e: print(m,e.code,e.read().decode()[:200])
    except Exception as e: print(m,type(e).__name__)
