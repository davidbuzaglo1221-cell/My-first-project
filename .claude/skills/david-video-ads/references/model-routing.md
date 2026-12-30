# Model routing

**Checked 30.12.2026.** Prices in US dollars before tax. They move: re-open the provider page on the day of Gate 4 and update this file and `scripts/prices.json`.
Source grade: **A** read from the provider's own page. **B** third party report or search excerpt. Never quote B as confirmed.

## Route by job
| Job | First choice, zero cost | When filming is impossible | Needs | Why |
|---|---|---|---|---|
| David talking | Real phone footage, his recorded voice | None. No synthetic David. Drawn character if the idea needs one | phone, 2 m, window light | a real mouth is always in sync |
| David in silent action | Real phone footage, or `photo-to-video` on a real photo | Hands, shoes, silhouette, stand in from behind | outfit, clean shoes | likeness stays his |
| Chase or stunt, no David | Phone at night, runner from behind | Seedance 2.5, 4 to 30 s | anchor still, direction of movement | motion and many references, 480p draft mode |
| Fictional character, camera control, dialogue | A friend on camera | Kling 4.0, 3 to 30 s | anchor stills, up to 10 images | one long take, lip sync for fictional people |
| Camera move over a place | Phone, slow walk, or `photo-to-video` | Kling, or Wan 3.0 for less | real photo of the place, not mirrored | real place first, it is his address |
| Background, insert, draft | Phone, or licensed stock | Wan 3.0 | first frame | lowest listed price here |
| Product or tool close up | Phone macro and one warm lamp | Wan or Kling, generic object only | anchor still | never pass a generated tool as his own |
| Anchor stills, covers | Frame from real footage | Nano Banana 3 for props, places, fictional people | references | 2K still costs about five cents |
| Titles, captions, colour, mix | ffmpeg, Remotion, HyperFrames | no paid route needed | the cut | edit work |

## Prices and limits
| Family | Current names found | Price | Limits | Grade |
|---|---|---|---|---|
| Seedance (ByteDance) | 2.5, 2.5 Flash, 2.0 | 2.5 on fal: about 0.2205 per second at 480p, 0.4730 at 720p, 1.164 at 1080p. Flash: 0.1345 at 480p, 0.3024 at 720p | 4 to 30 s, up to 50 references. **fal says faces may need separate approval** | A |
| Kling (Kuaishou) | 4.0, 4.5 Preview, v3, avatar v2, lipsync | 4.0 on fal: 0.157 per second at 720p, 0.235 at 1080p (the default), 0.549 at 4K | 3 to 30 s | A |
| Kling v3 pro | v3 | 0.112 per second without sound, 0.168 with sound (sound is on by default, switch it off) | up to 15 s | A |
| Wan (Alibaba) | 3.0, 3.0 Prime, 2.7 | 3.0 on fal: 0.05 at 480p, 0.10 at 720p, 0.20 at 1080p. Prime: 0.068, 0.14, 0.28 | up to 30 s, default 5 s and 1080p | A |
| Wan 2.2, open | TI2V-5B | no fee, Apache 2.0, commercial use allowed | needs a GPU with 24 GB. Will not run in this cloud or usefully on his M2 with 16 GB | A |
| Nano Banana (Google) | 3, 2.1, 2, 2 Lite, Pro | 3: 0.0336 for 1K, 0.0504 for 2K, 0.113 for 4K. Pro: 0.134 for 2K, 0.24 for 4K. No free tier in the API | per image | A |
| Higgsfield subscription | Starter, Plus, Ultra | Starter 19 a month, 270 credits. Plus 1,200 credits: 47 first month then 59, or 360 paid yearly. Ultra 3,000 credits: 79 first month then 129, or 540 paid yearly | unused credits expire every month. Starter opens selected models only (Seedance 2.0 Fast and Mini, not 2.5) | A |
| Higgsfield per clip | | official page gives no credits per clip. One outside report: 90 credits for 10 s at 1080p, so Starter would cover about 3 clips | see the cost shown on the generate button before Gate 4 | B |

**Billing on fal (aggregator, grade A):** prepaid, API needs no subscription, minimum purchase 10 dollars, not refundable, tax extra, credits expire after 365 days. Server errors are not charged. Invalid input may still be charged. **A take that rendered but looks bad is charged in full.**
**Commercial use:** fal marks models with a Commercial use badge (seen for Wan 3.0 and Seedance 2.5) and prohibits violating anyone's publicity or privacy rights. Higgsfield terms: claims no ownership of outputs and does not restrict their commercial use; you must hold consent for any likeness. Kling's own site restricts commercial use of outputs in some cases, so read its terms 4 and 7 before buying there directly. Check the badge for the exact model at Gate 4.

**Still unverified on 30.12.2026:** prices on kling.ai (page needs a browser), byteplus.com, credits per clip on Higgsfield. Replicate confirmed only that it bills per use, some models by time and some by input and output.

## Connected for David? (30.12.2026)
| Engine | State |
|---|---|
| Phone footage + ffmpeg, Remotion, `photo-to-video` | Ready, no generation fee |
| Mac video studio (`~/Documents/AI-VIDEO-STUDIO`) | Exists, usable when the Mac is on |
| Canva video | Connected. Monthly AI allowance was used up, renews 1.1.2027. Never tested for video. Collect the job into one call |
| Picsart | Connected, about 5 credits seen on 28.12.2026, not enough for a video plan |
| Higgsfield | Connection not completed |
| fal, Replicate, Kling direct, BytePlus, Google image API | Not connected, no account or key found |
| Metricool | Connected for scheduling and statistics. Not a renderer |

State goes stale. Look at the live tool list before writing "connected".

## Voice and music
- Narrator, free: BlueTTS voices already used in his project (Yonatan, Eitan, deep). MIT code, CC BY 4.0 voices, so keep the credit. Good default for F1: Eitan.
- ElevenLabs is reachable from the cloud session, his plan is free and he decided not to pay. Confirm commercial rights before using it in an ad.
- Music: a producer's track with a license that covers ads (CC BY or CC0), credit saved. Never a trending song in a paid ad without a license.
