from faster_whisper import WhisperModel
import soundfile as sf
m=WhisperModel("ivrit-ai/whisper-large-v3-turbo-ct2",device="cpu",compute_type="int8",cpu_threads=4)
for i in(1,2):
    s,_=m.transcribe(sf.read(f"d{i}.wav",dtype="float32")[0],language="he",word_timestamps=True,beam_size=5)
    print("==",i)
    for x in s:
        print(x.text); print(" ".join(f"{w.word.strip()}[{w.start:.2f}-{w.end:.2f}]" for w in x.words))
