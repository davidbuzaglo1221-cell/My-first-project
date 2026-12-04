# Model catalogue and hardware tiers

Chosen on 04.12.2026 for quality first, then free and open licences. Each row says where it runs today.

## Where each job runs
| Job | Cloud container (4 CPU, 15 GB RAM, no GPU) | Free GPU (Hugging Face ZeroGPU) | David's own PC with NVIDIA GPU |
|---|---|---|---|
| Image / keyframe | **Z-Image-Turbo Q8 GGUF in local ComfyUI via comfy-mcp** (slow but free, no quota) | FLUX.1 Krea / Qwen-Image Space (needs host allowed + token) | Z-Image-Turbo bf16, Flux, Qwen-Image |
| Image → video | — (too heavy) | **Wan 2.2 14B I2V + Lightning, 4–8 steps** (`studio.py animate`) | `workflows/official/video_wan2_2_14B_i2v.json` (24 GB VRAM), `video_wan2_2_5B_ti2v.json` (8–12 GB) |
| Text → video | — | keyframe first, then I2V (gives control over the frame) | `video_wan2_2_14B_t2v.json`, `video_ltx2_3_t2v.json`, `video_ltx2_5_t2v.json` |
| First + last frame | — | `mcp-tools/wan-2-2-first-last-frame` Space | `video_wan2_2_14B_flf2v.json` |
| Character consistency | fixed seed + written character sheet | FLUX.1 Kontext / Qwen-Image-Edit Spaces | `flux_kontext_dev_basic.json`, `image_qwen_image_edit_2511.json`, `flux1_dev_uso_reference_image_gen.json`, `video_ltx2_3_id_lora.json` |
| Relight | ffmpeg grade | Qwen-Image-Edit relight LoRA Space | `image_qwen_image_edit_2509_relight.json` |
| Upscale video | **Real-ESRGAN x2 in ComfyUI** | — | same, or SeedVR2 (`utility_seedvr2_image_upscale.json`) |
| Smooth motion | **RIFE 4.7 x2 in ComfyUI** | — | same, or FILM (`utility_video_frame_interpolation.json`) |
| Stabilise, grade, grain, sharpen | **ffmpeg** (vidstab, curves, colorbalance, unsharp) | — | same |

Bold = installed and tested in this studio.

## Installed models (local ComfyUI)
| File | Folder | Licence | Source |
|---|---|---|---|
| z-image-turbo-Q8_0.gguf | diffusion_models | Apache-2.0 | unsloth/Z-Image-Turbo-GGUF |
| qwen_3_4b_fp8_mixed.safetensors | text_encoders | Apache-2.0 | Comfy-Org/z_image_turbo |
| ae.safetensors | vae | Apache-2.0 | Comfy-Org/z_image_turbo |
| RealESRGAN_x2.pth | upscale_models | BSD-3 | ai-forever/Real-ESRGAN |
| rife47.pth | custom_nodes/ComfyUI-Frame-Interpolation/ckpts/rife | MIT | marduk191/rife |

`setup.sh --gpu-video` adds Wan 2.2 (Apache-2.0): 5B TI2V fp16, 14B I2V fp8 high/low noise, Lightning 4-step LoRAs, umt5 fp8, both VAEs.

## Licences to watch
- Wan 2.2, Z-Image, Qwen-Image: Apache-2.0, commercial use allowed.
- FLUX.1 dev / Kontext dev / Krea dev: non-commercial licence for the weights; outputs may be used commercially per BFL terms, but check before a paid client job.
- LTX-2.x: LTX open-weights licence (free under a revenue threshold); check before client work.
- Paid partner nodes in ComfyUI (Kling, Veo, Runway, Topaz, etc.) spend Comfy credits: `studio.py` refuses any workflow where comfy-mcp reports `spends_credits`.

## Not chosen
- Comfy Cloud MCP (`cloud.comfy.org/mcp`): running generations needs an active paid subscription (5 free runs for new users). Host is allowed in the environment; connect only with David's approval.
- 4x-UltraSharp upscaler: CC BY-NC-SA (non-commercial).
- Fish Audio local models (checked 04.12.2026 on Hugging Face): `s1-mini` and `fish-speech-1.5` are CC BY-NC-SA 4.0 (non-commercial) and s1-mini lists no Hebrew; `s2-pro` (4.5B) and `drama-3` (36B) list Hebrew but carry a custom research licence and need a GPU. The free cloud model `s3-pro-free` (official API, proxy-injected key) is used instead.

## Voice
| Use | Engine | Where | Licence / cost |
|---|---|---|---|
| English narration, podcast quality | Fish Audio `s3-pro-free` | official API, `studio/voice/fish_voice.py`, ComfyUI node `FishAudioTTS` | free plan; commercial use unclear → paid plan for client work, with approval |
| Hebrew narration | Fish `s3-pro-free` (Tier 2) or the `global-voice-intelligence` engines | same | David approves the voice by ear first |
