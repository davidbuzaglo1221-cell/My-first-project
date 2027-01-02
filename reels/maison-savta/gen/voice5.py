"""Cast recordings for v5: two takes of each part, free quota, one request at a time."""
import base64,json,os,time,urllib.request,urllib.error,wave
for x in json.load(open('reels/maison-savta/gen/lines5.json')):
    for take in (1,2):
        for m in ('gemini-3.1-flash-tts-preview','gemini-2.5-flash-preview-tts'):
            b={'contents':[{'parts':[{'text':x['style']+'\n\n'+'\n\n'.join(x['say'])}]}],'generationConfig':{'responseModalities':['AUDIO'],'speechConfig':{'voiceConfig':{'prebuiltVoiceConfig':{'voiceName':x['voice']}}}}}
            try:
                r=json.load(urllib.request.urlopen(urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{m}:generateContent',json.dumps(b).encode(),{'Content-Type':'application/json','x-goog-api-key':os.environ['GEMINI_API_KEY']}),timeout=200))
                a=next(p['inlineData'] for p in r['candidates'][0]['content']['parts'] if 'inlineData' in p)
                w=wave.open(f"v5_{x['k']}_{take}.wav",'wb');w.setnchannels(1);w.setsampwidth(2);w.setframerate(24000);w.writeframes(base64.b64decode(a['data']));w.close();print('ok',x['k'],take,m);break
            except urllib.error.HTTPError as e: print(x['k'],take,m,e.code,e.read().decode()[:150])
            except Exception as e: print(x['k'],take,m,type(e).__name__)
        time.sleep(15)
