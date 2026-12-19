---
name: ai-visual-workflows
description: AI image and AI video workflows for the studio — when to generate vs. use real photos, local generation on David's Mac (ComfyUI, Wan 2.2 5B), free licensed photo sources, Canva/Picsart/fal only with approval, prompts and honest labelling. Use for any request involving generated images or generated video clips.
---
# AI images and video
**Order of preference:** David's real photos → licensed real photos (Unsplash free license, Openverse/Wikimedia Commons CC0/CC BY) → local generation → paid generation (only with David's OK on cost).
**Local, free (Mac, M2 16 GB):** `~/Documents/AI-VIDEO-STUDIO`: `engine/wan.py` (Wan 2.2 TI2V-5B GGUF, ≈11 min for 2 s at 704×608 in fast mode; screen at 127.0.0.1:7871); ComfyUI for stills in `--quality max`. No new model downloads without David's OK (disk ≈14 GB free).
**Connected, may cost credits (ask first):** Canva (generate-image, create-video), Picsart Media Studio, fal-ai (skill library `ecc/fal-ai-media`).
**Prompts (English for models):** subject + action + setting + light + lens + mood, e.g. "barber's hands fading a client's hair, dark shop, single warm practical light, 85mm, shallow depth, film grain". Negative: text, watermark, extra fingers, plastic skin.
**Honesty:** a generated person never poses as David or a real client; generated clips are labelled AI in credits; check hands, faces and text at 100% before use. Code animation is never presented as generative video.
