# Engines: what renders, what it costs, what is connected

Checked 30.12.2026. Prices are US dollars before any tax or card fee. Recheck the source page on the day of gate 4. "Per clip" is one 5 second clip that worked on the first try; double it for one failed take.

## Route by job
| Job | First choice, zero cost | Paid choice if he approves |
|---|---|---|
| David talking | Film him on the iPhone | Lip repair on real footage only: Sync Lipsync 2.0. Hebrew quality not verified |
| Silent action | Phone on a tripod | Kling 4.0, or Kling 3 Pro motion control copying a move he films |
| Camera move over the place | Phone, slow walk. From a photo: `photo-to-video` | Wan 3.0 for a draft, Kling 4.0 for the final |
| Chase, impossible motion | Phone low, fast cuts, `free-vfx.md` | Seedance 2.5 or 2.6 |
| Product or tool close up | Phone macro, one warm light | None needed |
| Anchor still, cover | A phone photo | Nano Banana 2.1 |

## Table
| Route | Good for | Input | How paid | Real cost | Commercial use | Connected |
|---|---|---|---|---|---|---|
| iPhone 17 Pro | Everything with his face, voice, client, place | Tripod, light | None | 0 | His own footage. Client needs written permission | Yes, his phone |
| CapCut free | Overlay, mask, feather, keyframes, freeze | Clips | None | 0. Exports up to 1080p; Pro items block export or add a mark (third party reviews) | He owns his footage, and gives CapCut a broad license to what he uploads. CapCut music, stickers and templates have a separate license, so do not use them in ads | Works by hand. Install status: `~/DAVID-VIDEO-STUDIO/logs/tools.md` |
| DaVinci Resolve 21 free | Fusion, color, sound | 8 bit clips | None | 0. Up to Ultra HD 60 fps, almost all 8 bit formats | His own footage | Works by hand. Same log |
| FFmpeg and `scripts/clone.py` | Clone join, cuts, export | Clips | None | 0 | His own footage | Yes in the cloud. Mac: same log |
| `photo-to-video` (house skill) | Small camera move on a still | One photo | None | 0 | Yes | Yes in the cloud |
| Canva create-video | Generated clip up to 15 s | Prompt, first frame | His Canva plan's monthly AI allowance | 0 extra inside the allowance. It was used up until 1.1.2027. Never yet tested here | Check Canva AI terms at gate 4 | Yes |
| Picsart | Scenes, generation | Clips, photos | Credits | Rejected on 28.12.2026 for lack of credits. Check the balance at gate 4 | Check terms at gate 4 | Yes |
| Seedance 2.5 | Motion, chase, 4 to 30 s | Still or references | Per run, fal.ai | 720p about 0.473 per second, 2.37 per clip. 1080p 1.164 per second, 5.82 per clip | fal marks it commercial use | No |
| Seedance 2.6 | Newer, same jobs | Still | Per run, fal.ai | 720p 0.0234 per 1000 tokens, about 0.505 per second, 2.53 per clip | fal marks it commercial use | No |
| Seedance 2.6 Flash | Cheaper chase drafts, 4 to 30 s | Still | Per run, fal.ai | 720p about 0.203 per second, 1.02 per clip | fal marks it commercial use | No |
| Kling 4.0 | Character motion, camera, 3 to 30 s | Still, end frame | Per run, fal.ai | 720p 0.157, 1080p 0.235, 4K 0.549 per second. 1080p 1.18 per clip | fal marks it commercial use | No |
| Kling 3 Pro motion control | Copy a filmed move | Photo and a video of the move | Per run, fal.ai | 0.168 per second, 0.84 per clip | fal marks it commercial use | No |
| Kling membership | Same, by subscription | Same | Monthly credits | Not verified on Kling's own page. Third party guides: about 8.80 a month for 660 credits | Guides say the free tier is not commercial | No |
| Wan 3.0 | Drafts, backgrounds | Still or text | Per run, fal.ai | 480p 0.05, 720p 0.10, 1080p 0.20 per second. 720p 0.50 per clip | fal marks it commercial use | No |
| Happy Wan | Drafts | Still, last frame | Per run, fal.ai | Same list price, 50% off until 14.1.2027 | fal marks it commercial use | No |
| Wan 2.2 open weights | Free model files | Strong graphics card | None | 0, but not practical on a 16 GB MacBook Air | Apache 2.0 | No |
| Nano Banana 2.1 | Anchor stills, covers | Photos and text | Per image, Google API | 1K 0.0336, 2K 0.0504, 4K 0.113. No free API tier | Check Google's terms at gate 4 | No |
| Nano Banana 3 | Hard stills, up to 8K | Same | Per image, Google API | Same price at 1K to 4K, 8K 0.3402 | Same | No |
| Nano Banana Pro | Older, dearer | Same | Per image, Google API | 1K and 2K 0.134, 4K 0.24 | Same | No |
| Sync Lipsync 2.0 | Fit lips on real footage | Video and audio | Per run, fal.ai | 3.00 per minute | fal marks it commercial use | No |
| Kling Avatar v2 Pro | Talking photo | Photo and audio | Per run, fal.ai | 0.115 per second | Last resort: David's rule is his real filmed face | No |
| Higgsfield Plus | Many models in one place | Same | 47 first month, then 59. Yearly 360 at once. 1,200 credits, no rollover | Seedance 2.5 at 720p, 5 s: 35 credits, about 1.72 at 59 | Paid plans include it. The company says it may train on what you upload | Started, never finished |

Tokens for Seedance: width x height x 24 / 1024 per second, so 720x1280 is 21,600 tokens a second.

## Aggregators
An aggregator (fal.ai, Replicate) is one account that rents many models and charges per run. That is the honest version of "many models, no monthly fee": every run costs. There may be a minimum top up. A platform fee can differ from the model maker's own price.

## Known limits
- Some engines refuse real faces or change them. For a paid shot prefer David from behind, far away or in silhouette, and film the face for real.
- BytePlus (Seedance), Alibaba and Kling membership pages were not read directly. Prices above for those models are fal.ai's own pages.
- Uploading David's face sends it to an outside company. It needs its own yes, separate from the price.

## Before connecting anything new
Show David first: who publishes it, official address, what it may read and do, price, what happens to his photos, how to disconnect. Higgsfield check: publisher Higgsfield, Inc., official connector `mcp.higgsfield.ai/mcp`, sign in through its site, needs a paid plan for real use, uploads may be used for training on personal plans. Decision: not needed for the first videos.

## Claims we do not repeat
- "One skill connects 16 models." A skill is a text file. Each model still needs a connection and payment.
- "No monthly fee, no markup." Not verified, and generation still costs per run.

## Sources
fal.ai model pages and pricing, ai.google.dev pricing, higgsfield.ai/pricing.md, higgsfield.ai terms and pricing guide, blackmagicdesign.com DaVinci Resolve page, CapCut terms (United States version, 15.4.2026), Wan-AI on Hugging Face. CapCut export limits come from third party reviews.
