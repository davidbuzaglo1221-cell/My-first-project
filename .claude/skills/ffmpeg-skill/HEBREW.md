# Setup and Hebrew captions (house notes, not part of the upstream skill)

Per container, once (nothing persists between sessions):

    npx -y ffmpeg-skill@5.5.2 setup --project --no-ffmpeg && npx -y ffmpeg-skill@5.5.2 setup speech

Hebrew: whisper small mishears words (tested 28.12.2026 on David's own voice), so never burn `--captions auto` into a video for David.
1. `ffmpeg-skill edit IN -o subs.srt --captions auto` on the already cut video.
2. Correct the text in subs.srt, keep the times. Ask David about any word that is not certain.
3. `ffmpeg-skill edit CUT -o OUT --frame 9:16 --captions subs.srt --lufs -14`
