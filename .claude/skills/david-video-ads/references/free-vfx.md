# Free phone effects

The system: a visual effect the eye catches in the first two seconds, then one simple idea, then the chair, the place and the booking call. One effect per video. The original bundle was not bought and its content was not seen; these are standard, long known camera tricks written for a barbershop.

## Setup for every recipe (iPhone 17 Pro, alone)
1. Rear camera, lens wiped, vertical, on a tripod. Weight on the tripod, tape around its feet.
2. Settings, Camera, Record Video: 4K at 30 fps, HDR Video off (DaVinci Resolve free wants 8 bit). ProRes off. Action mode off. Macro control off, or the lens may jump.
3. If the shop lights flicker or show bands in a test: turn on Show PAL Formats and film at 25 fps, every take the same.
4. Press and hold on the subject until AE/AF LOCK appears. Pull exposure down a little so skin and black clothes keep detail.
5. Close the door, stop fans, hide clocks and screens, keep the same lamps on. Daylight changes, so film both takes within minutes.
6. Look for the phone in the mirror. Turn the phone or the chair until it is gone.
7. **Best trick when alone: record both takes in one long clip.** Touch the phone once to start and once to stop. Cut the walking out later. Nothing can move between takes.
8. Film a 10 second test, watch it full size, then do the real one. Leave 3 still seconds before and after every action.
9. Record the real sound of the clipper and the chair on its own for 10 seconds.

## CapCut on the iPhone: names used below
Names come from public guides, not from his screen, and they move between versions. If a button is missing, ask for one screenshot and answer with one tap.
New project (פרויקט חדש), Split (פיצול), Overlay (שכבה), Add overlay (הוספת שכבה), Mask (מסכה), Feather (ריכוך), Freeze (הקפאה), Keyframe (נקודת מפתח, the diamond), Speed (מהירות), Volume (עוצמה), Text (טקסט), Export (ייצוא).
Every export: 1080p, 30 fps (25 if filmed at 25). Do not use items marked Pro, and no CapCut music or templates in an ad.

---

## 1. Clone barber
**Hook, 0 to 2 s:** חיפשתי ספר שמבין אותי. Both Davids are already in the first frame.
**Tripod:** 2.5 m from the chair, lens at 1.2 m, level, 1x lens. Chair a little right of center, turned slightly to camera. Full bodies with space above.
**Light:** one steady main light from the side of the camera, same in both takes. No window in frame.
**Middle line:** a thin tape on the floor between the standing place and the chair, 25 cm clear on both sides. Nothing crosses it: not the clipper, not a knee, not a shadow if possible. Remove the tape before filming, remember it by a mark on the wall.
**Identical between takes:** phone, focus and exposure lock, lamps, chair angle and height, tools on the shelf, outfit, hair.
**Take 1:** David stands left in frame with the clipper, looks at the empty chair at the height where his own eyes will be.
**Take 2:** David sits in the chair, looks up to where he stood.
**CapCut:**
1. New project, choose the long clip, Add.
2. Move the playhead to the end of take 1, Split. Move to the start of take 2, Split. Delete the walking part between them.
3. Tap the take 2 piece, tap Overlay in its tools (it may be called Switch to overlay). Drag it to start under the same moment as take 1.
4. With the overlay selected, spread it with two fingers until it fills the frame exactly.
5. Overlay still selected: Mask, Split. Turn the line with two fingers until it is vertical. Drag it to the gap between the two figures.
6. If the wrong half shows, tap Invert, or turn the line half a circle.
7. Pull the Feather arrow a little, until the line disappears. Too much makes a foggy strip.
8. Slide the overlay a few frames until the answers feel natural.
9. Tap each piece, Volume: keep the sound of whoever speaks, lower the other to 0.
10. Export, 1080p.
**No CapCut:** send the long clip, `scripts/clone.py` does steps 2 to 7.
**Resolve instead:** Fusion page, two MediaIn nodes into one Merge, Rectangle mask on the top one, Soft Edge up slightly.
**Ending:** a new shot, David beside the chair to camera: התור הבא שלך, אצלי. שלח לי הודעה. Title: brand, place.

## 2. Package teleport
**Hook, 0 to 2 s:** החבילה הזאת לא הייתה פה לפני שנייה. The package vanishes on the snap inside the first two seconds.
**Tripod:** 2 m from the chair, 1 m high, floor and chair both in frame, does not move for the whole effect.
**Light:** steady and the same. Watch the package shadow: it must disappear with it.
**Identical:** phone, light, David's feet, shoulders and raised hand. Mark his feet. Hold the hand after the snap like a statue.
**Take, one long clip:** package on the floor, snap, freeze for 3 s. Leave the feet, lean and remove the package (a helper is easier; alone, step out, remove it, return to the marks). Snap and freeze again. Put the package on the chair, return, snap and freeze.
**CapCut:**
1. New project, add the clip.
2. Playhead on the exact frame the fingers click, Split. Delete until the frame where the package is gone and the pose matches.
3. Move to the next snap click, Split, delete until the package is on the chair.
4. Step frame by frame over each cut. If the body jumps, trim one or two frames each side.
5. Put the real snap sound on each cut.
6. Export.
**Ending:** he opens the package on the chair, tools inside. לתור, שלח לי הודעה. Place.

## 3. Before and after snap
**Hook, 0 to 2 s:** ככה הוא נכנס. The hand already moves toward the lens.
**Tripod:** 80 cm from the client's head, lens at his eye height, 2x lens. Tape for the tripod feet and the chair. It stays there for the whole haircut, or is photographed and put back exactly.
**Light:** same lamp, same side, no daylight, because an hour passes.
**Identical:** head position, chair height, distance, cape or no cape, expression. Real client, written permission.
**Take 1:** before. David's palm comes from the right and covers the whole lens, hold 1 s.
**Take 2:** after. Palm already covers the lens, hold 1 s, leave to the left at the same speed.
**CapCut:**
1. Add take 1, then take 2.
2. Playhead where the palm covers everything in take 1, Split, delete what follows.
3. In take 2 find the first fully covered frame, Split, delete what comes before.
4. Tap the join and choose no transition.
5. If the wipe feels slow, select both pieces, Speed, Normal, 1.2x.
6. Export.
**Safety:** no filter or hair retouch on one side.
**Ending:** ככה הוא יצא. Client stands up, empty chair, place, רוצה כזה? שלח לי הודעה.

## 4. Giant clipper
**Hook, 0 to 2 s:** היום באתי מוכן. The clipper fills the frame and David is tiny behind it.
**Tripod:** phone on the floor or a low shelf, upside down so the lens is near the ground, tilted up. 1x or 0.5x lens. Clipper 15 to 20 cm from the lens, standing safely or held by a clamp.
**Light:** bright, so more stays in focus. One light on the clipper, one on David.
**Identical:** one take, nothing to match. David stands 3 to 4 m behind and lines up his hand so he seems to push or lift the clipper.
**Focus:** lock on the clipper. If David is too soft, move the clipper back to 30 cm.
**Take:** David pretends to pull it with a rope or push it with two hands. Real clipper sound recorded close.
**CapCut:**
1. Add the clip, cut to the best 3 s with Split and Delete.
2. At the first frame tap Keyframe. Move 2 s on, enlarge the picture a little with two fingers. A second diamond appears by itself.
3. Add the clipper recording: Audio, Extracted or Files. Align it with the switch on.
4. Export.
**Resolve instead:** only if the clipper and David need separate takes. Same as recipe 1 with a horizontal mask.
**Ending:** cut to a normal clipper in his hand by the chair. הכלי רגיל. התור אצלי. שלח הודעה. Place.

## 5. Flying tools
**Hook, 0 to 2 s:** הכלים שלי יודעים לאן ללכת. A comb hangs in the air in the first second.
**Safety:** comb, brush, neck duster, a clipper switched off without its blade or a plastic guard. No open scissors and no razor is ever thrown. Blades point away from camera and people. Nobody else in frame. Soft towel where it lands.
**Tripod:** 2 m, chest height, side view, plain dark wall behind the path.
**Light:** strong, so the flying tool is sharp. Film at 60 fps for this one shot if the light allows, all takes the same.
**Identical:** phone, light, David's place, height of the hand.
**Take 1:** toss the comb gently from left across the frame, David looks at it.
**Take 2:** the tool is already in his other hand, he catches it with a small move.
**CapCut:**
1. Add take 1 and take 2.
2. In take 1 stop on the sharpest frame with the comb in the air. Tap the clip, Freeze.
3. Shorten the still picture to 0.3 or 0.5 s.
4. Split after the freeze and delete until just before the tool leaves the frame. Cut to take 2.
5. Add a slow zoom on the still with two Keyframes.
6. Real catch sound on the cut. Export.
**Ending:** the tool lands beside the chair. הכול במקום. חסר רק אתה. שלח הודעה לתור. Place.

## 6. Freeze clone
**Hook, 0 to 2 s:** עצרתי לרגע. מישהו צריך לעבוד. One David is frozen while the other walks past.
**Tripod:** 2.5 to 3 m, chest height, locked.
**Light:** same lamps. The walker must not throw a shadow on the frozen place.
**Identical:** phone, light, outfit, chair, everything on the shelves.
**Take 1:** David stops in a clear pose with the clipper up, away from the walls. Hold 3 s, step out.
**Take 2:** David walks through the frame, in front of or beside where he froze, not behind it, and glances at that spot.
**CapCut:**
1. New project with take 1. On the pose tap Freeze, stretch the still to 5 s, delete the rest.
2. Overlay, Add overlay, take 2. Spread it to fill the frame exactly.
3. Overlay selected: Mask, Split, turned vertical, a little Feather, edge just ahead of the walker so his side comes from the overlay.
4. At the first frame of the walk tap Keyframe. Move half a second, open Mask, drag the line so it stays between the two bodies. Repeat until he reaches the frozen David.
5. While he passes in front, the two bodies overlap: use Mask, Rectangle around the walker with more Feather, or cut to a close up at that moment. The easy version: he walks up to the frozen David, stops beside him, and never crosses.
6. Export.
**Resolve instead:** for a true crossing use Fusion: Merge, a Polygon mask around the walker, keyframes every few frames.
**Ending:** the walker reaches the chair and taps it. אחד עוצר, אחד עובד. התור שלך? שלח הודעה. Place.

## 7. Chair spin reveal
**Hook, 0 to 2 s:** סיבוב אחד. The chair already spins in the first frame, back of the head to camera.
**Tripod:** 1.5 m, at head height, chair exactly in the center. Mark the base and the tripod.
**Light:** one steady side light, same before and after. Mirror covered or out of frame.
**Identical:** chair height, spin direction, spin speed, distance. Real client, written permission.
**Take 1, before the cut:** David spins the chair one full turn at a steady speed and his hand leaves the frame.
**Take 2, finished cut:** same turn, same speed, stops facing the camera. Spin gently, feet on the footrest, client holds the arms.
**CapCut:**
1. Add take 1, then take 2.
2. In take 1 stop when the back of the head or the chair back fills the most of the frame. Split, delete the rest.
3. In take 2 find the same angle while moving. Split, delete what comes before.
4. If the speed differs, select the slower one, Speed, Normal, adjust until they match.
5. No transition on the join. Real chair sound across the cut.
6. Export.
**Ending:** the chair stops on the finished haircut, hold 1.5 s. ככה קמים מפה. שלח לי הודעה. Place.
