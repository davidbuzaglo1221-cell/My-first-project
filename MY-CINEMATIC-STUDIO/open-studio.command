#!/bin/bash
# Double-click on a Mac: opens the studio control panel in the browser.
cd "$(dirname "$0")"
[ -x .venv/bin/python ] || ./setup.sh
./.venv/bin/python studio.py ui
