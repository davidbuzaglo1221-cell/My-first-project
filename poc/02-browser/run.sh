#!/usr/bin/env bash
# Runs the visible browser on a virtual screen (:77) and records it to run.mp4. On a computer with a screen: python agent.py
cd "$(dirname "$0")"
Xvfb :77 -screen 0 1280x860x24 & X=$!
sleep 1
ffmpeg -loglevel error -y -f x11grab -framerate 4 -video_size 1280x860 -i :77 -pix_fmt yuv420p run.mp4 & F=$!
DISPLAY=:77 .venv/bin/python agent.py; RC=$?
kill -INT $F; wait $F; kill $X
exit $RC
