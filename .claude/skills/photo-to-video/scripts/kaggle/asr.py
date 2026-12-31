import glob
from faster_whisper import WhisperModel
m=WhisperModel('/root/.local/share/gvi/models/ivrit-turbo',compute_type='int8',cpu_threads=2)
for f in sorted(glob.glob('/root/kg/vo/*.wav')):
    import soundfile as sf,librosa;a,r=sf.read(f);a=librosa.resample(a.astype('f4'),orig_sr=r,target_sr=16000);s,_=m.transcribe(a,language='he'); print(f[-12:-4],' '.join(x.text for x in s))
