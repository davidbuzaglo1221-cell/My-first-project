"""Round 2 of the Gemini voice samples (18.12.2026). David: the first round sounded American; he wants native Israelis,
alive, with a real laugh, like a friend who came to help. Each voice reads the same passage twice:
  he - director's notes written in Hebrew; en - structured English notes (profile, scene, notes) that insist on the accent.
Both ask for languageCode he-IL (dropped if the model refuses it) and carry one [laughs] tag in the text.
Output: ascend/voice-lab/gemini-israeli/<voice>-<variant>.mp3 and index.json."""
import json, os, subprocess
import numpy as np
import render_gemini as rg

PLAN = {'gemini-3.8-flash-tts': ['Achird', 'Laomedeia', 'Puck', 'Sulafat', 'Charon'],
        'gemini-3.8-flash-lite-tts': ['Kore', 'Sadachbia', 'Fenrir', 'Leda', 'Zubenelgenubi']}
HE = ('קְרָא אֶת הַטֶּקְסְט הַבָּא בְּעִבְרִית, כְּמוֹ יִשְׂרְאֵלִי שֶׁנּוֹלַד וְגָדַל בְּתֵל אָבִיב. מִבְטָא יִשְׂרְאֵלִי טִבְעִי לְגַמְרֵי: '
      'רֵישׁ גְּרוֹנִית, הַהַטְעָמוֹת וְהַמַּנְגִּינָה שֶׁל דִּבּוּר יִשְׂרְאֵלִי יוֹמְיוֹמִי, בְּלִי שׁוּם מִבְטָא אֲמֵרִיקָאִי אוֹ אַנְגְּלִי. '
      'אַתָּה חָבֵר קָרוֹב שֶׁבָּא לַעֲזֹר לִי בַּחַיִּים: חַם, חַי, מְחַיֵּךְ, קְצָת שׁוֹבָב, מְדַבֵּר אֵלַי יָשָׁר וְלֹא מַקְרִיא. '
      'קֶצֶב טִבְעִי שֶׁל שִׂיחָה, עִם הַפְסָקוֹת קְטַנּוֹת. אֵיפֹה שֶׁכָּתוּב [laughs] צוֹחֲקִים צְחוֹק קָצָר וְאֲמִתִּי. קְרָא רַק אֶת הַטֶּקְסְט.')
EN = ("# AUDIO PROFILE: A native Israeli, born and raised in Tel Aviv. Hebrew is their mother tongue; they never lived abroad.\n"
      "## THE SCENE: Late evening on a Tel Aviv balcony. They are talking to a close friend who is stuck, helping him turn his life around.\n"
      "### DIRECTOR'S NOTES\n"
      "Accent: native Israeli Hebrew - guttural Israeli R, Israeli vowels, the melody and stress of everyday Israeli speech. "
      "Absolutely no American or English accent.\n"
      "Style: warm, alive, smiling, a little playful. Talking to him, not reading to him. A short real laugh where [laughs] appears.\n"
      "Pacing: the natural pace of an Israeli conversation, short pauses, never slow.\n"
      "#### TRANSCRIPT")
STYLES = {'he': HE, 'en': EN}
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../voice-lab/gemini-israeli')


def passage():
    tr = next(b for b in rg.books() if b['book'] == 'atomic-habits')['tracks'][0]
    sents, n = [], 0
    for s in (s for p in tr['paras'] for s in p):
        sents.append(rg.voice_text(s)); n += len(s)
        if len(sents) == 3:
            sents.append('[laughs]')  # after "you end up close to zero"
        if n >= 260:
            break
    return ' '.join(sents)


def main():
    os.makedirs(OUT, exist_ok=True)
    ip = os.path.join(OUT, 'index.json')
    idx = json.load(open(ip)) if os.path.exists(ip) else {}
    text = passage()
    print('passage:', text, flush=True)
    for model, voices in PLAN.items():
        rg.CUR = model
        lang = 'he-IL'
        try:
            for v in voices:
                rg.VOICES[v.lower()] = v
                for var, style in STYLES.items():
                    k = f'{v.lower()}-{var}'
                    if k in idx:
                        continue
                    try:
                        w, rate = rg.tts(text, v.lower(), style, lang)
                    except RuntimeError as e:
                        if lang and '400' in str(e):
                            print(model, 'refused languageCode, retrying without it:', str(e)[:160], flush=True)
                            lang = None
                            w, rate = rg.tts(text, v.lower(), style, lang)
                        else:
                            raise
                    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-f', 'f32le', '-ar', str(rate), '-ac', '1', '-i', '-',
                                    '-af', 'highpass=f=60,loudnorm=I=-16:TP=-1.5', '-ar', '24000', '-c:a', 'libmp3lame', '-b:a', '96k',
                                    os.path.join(OUT, k + '.mp3')], input=w.astype(np.float32).tobytes(), check=True)
                    idx[k] = {'voice': v, 'variant': var, 'model': model, 'lang': lang, 'sec': round(len(w) / rate, 1)}
                    json.dump(idx, open(ip, 'w'), indent=1)
                    print('SAMPLE', k, model, lang, idx[k]['sec'], flush=True)
        except rg.DailyQuota as e:
            print(model, 'daily quota:', str(e)[:120], flush=True)
        except (rg.Refused, RuntimeError) as e:
            print(model, 'failed:', str(e)[:300], flush=True)
    print('DONE', len(idx), flush=True)


if __name__ == '__main__':
    main()
