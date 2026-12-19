---
name: typography
description: Typography for Hebrew-first design and video — font choice (Hebrew + Latin pairs), sizes for phone screens, RTL kinetic type rules, captions, covers and ads. Use whenever text goes on a video, cover, post, ad or page.
---
# Typography (Hebrew first)
**Fonts (free, commercial OK, via @fontsource / Google Fonts):**
| Role | Hebrew | Latin pair |
|---|---|---|
| Editorial headline (brand default) | Frank Ruhl Libre 900 | Playfair Display / Cormorant |
| Clean UI / captions | Heebo 800 / 400 | Inter |
| Bold, modern ads | Rubik 700–900 | Rubik |
| Statement / street | Karantina 700 | Bebas Neue |
| Elegant body | David Libre | EB Garamond |
**Video sizes (1080×1920):** headline 130–170 px serif, caption 64–80 px sans bold, kicker 36–44 px. Max 3 words per headline, 1 line of caption at a time.
**Safe zones:** keep key text out of the top 250 px and bottom 400 px (app UI); captions sit ~430 px from the bottom.
**RTL rules:** `dir="rtl"` on every Hebrew block; animate per word, never per letter; punctuation stays with the last word; mixed Hebrew/English lines: wrap the Latin run in its own span.
**Hierarchy:** one serif headline + one sans caption + one gold accent. No letter-spacing on Hebrew. No exclamation marks or emojis on screen.
**Legibility:** text shadow `0 3px 18px rgba(0,0,0,.85)` or a 30–55% gradient behind it — never a solid black bar over the photo.
