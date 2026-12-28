# Setup and Hebrew captions (house notes, not part of the upstream skill)

Per container, once (nothing persists between sessions):

    npx -y ffmpeg-skill@5.5.2 setup --project --no-ffmpeg && npx -y ffmpeg-skill@5.5.2 setup speech

Hebrew: whisper small mishears words (tested 28.12.2026 on David's own voice), so never burn `--captions auto` into a video for David.
1. `ffmpeg-skill edit IN -o subs.srt --captions auto` on the already cut video.
2. Correct the text in subs.srt, keep the times. Ask David about any word that is not certain.
3. Shape without captions: `ffmpeg-skill edit CUT -o cut.mp4 --frame 9:16 --lufs -14`
4. Burn with the bundled font (the default Hebrew font has broken letter spacing; ignore the "does not cover Hebrew" warning):

       ffmpeg-skill caption cut.mp4 --srt subs.srt -o OUT.mp4 --fonts-dir .claude/skills/ffmpeg-skill/fonts --font "Heebo ExtraBold" --platform reels --outline 1

5. Look at a frame before delivery.
