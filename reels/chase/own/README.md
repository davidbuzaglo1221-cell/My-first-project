# The chase, built from zero
No libraries, models, footage, samples or connectors: geometry from formulas, own ray tracer, own water drops, own sound.
- `core.h` vectors, noise, BVH, mesher · `models.h` car, driver, helicopter · `render.cpp` road, light, motion, camera, finish · `sound.py` all sound
- Build: `g++ -Ofast -march=native -fopenmp -o rt render.cpp`
- Frames: `./rt <from> <to> <step> <width> <samples> <folder>` (324 frames, 720 wide, 10 samples, about 50 minutes on 4 cores; resumes where it stopped)
- Film: `bash finish.sh <folder> out.mp4`
- Look from any side: `DBG=x,y,z,ax,ay,az,fov` in car space (`DH=1` for the helicopter).
