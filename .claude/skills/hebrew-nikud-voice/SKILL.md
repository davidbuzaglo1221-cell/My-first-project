---
name: hebrew-nikud-voice
description: David's standing rule for every Hebrew voice — video narration, Reels, ads, app lessons, audiobooks, voice messages, any TTS or voice-over in Hebrew. The voice always reads a fully vocalized text (niqqud on every word, masculine address, correct Israeli pronunciation of ג׳ ז׳ צ׳ and loanwords), while captions and on-screen text stay without niqqud. Includes a checker that refuses to render unvowelled or mismatched lines. Use whenever anything in Hebrew is about to be spoken, even if the user only says "קריינות", "הקראה", "קול", "סרטון", "רילס".
---

# Hebrew niqqud voice (David's rule, 13.12.2026)

> David: "Every Hebrew reading, at the highest level: the narrator works from niqqud and sounds vocalized, but the captions are written without niqqud. 'בפיג׳מה' must not come out with a hard G."

This skill runs **before every Hebrew render**, in every project (video studio on the Mac, `ascend` books, ads, voice messages). It sits on top of `global-voice-intelligence`; where that skill says "niqqud only on ambiguous words", **this rule wins: every spoken word is vocalized.**

## The two texts
Every Hebrew line exists twice:

| Field | Who reads it | Rules |
|---|---|---|
| `narration` (the text) | the viewer, in captions and on screen | plain Hebrew, **no niqqud**, normal punctuation, ׳ for foreign sounds |
| `say` | the voice only | the same words, **every word vocalized** by hand by Claude, plus the fixes below |

The letters must match word for word (checker enforces it), so the word timings from the voice line up with the captions. Captions always come from `narration`, never from `say`.

## How to vocalize `say` (Claude writes it, no model)
1. **Every word gets full niqqud.** Claude knows Hebrew; vocalize by meaning in context, not by the most common form. Watch the classic traps: ספר (סַפָּר barber / סֵפֶר book / סָפַר counted / סִפֵּר told), ישן (יָשֵׁן asleep / יָשָׁן old / יָשַׁן slept), שבע (שֶׁבַע / שָׂבֵעַ), ער (עֵר), נראה (נִרְאֶה / נֵרָאֶה), חלק, עבר, דבר, מלך, קרא.
2. **Spoken modern Hebrew, not biblical:** no doubling dagesh except on ב כ פ (בּ כּ פּ = b k p) and the shuruk וּ; qamats qatan written as holam (כׇּל → כֹּל); vav with holam/shuruk written וֹ / וּ (full spelling).
3. **Masculine second person** (David is a man): לְךָ, שֶׁלְּךָ, אוֹתְךָ, אַתָּה — never the feminine readings.
4. **Foreign sounds with geresh** — this is where voices fail. In `say` write the letter, its vowel, then an **ASCII apostrophe** `'` (how Israelis type it, which the voice's text normalizer knows), never the Hebrew geresh ׳ (U+05F3), which the voice ignores and reads ג as a hard G:
   - ג' = j (פִּיגָ'מָה, גִ'ינְס, גָ'ז), ז' = zh (ז'ָקֵט → write זָ'קֵט), צ' = ch (צִ'יפְּס, צֶ'ק).
   - The checker converts ׳ → ' automatically and flags any ג/ז/צ that had no geresh but is a known loanword.
5. **Loanwords and brands** spelled for the ear: סְטוּדְיוֹ, בַּרְבֶּרְשׁוֹפ, אִינְסְטָגְרָם, קְלִיק. Stress on the right syllable where the voice errs (add a comma or split, never change the caption).
6. **Numbers and times** written as words in both fields when spoken (חָמֵשׁ חֲמִישִׁים וָתֵשַׁע), digits only in headlines.
7. **Punctuation for breath** is identical in both fields (comma = short pause, period = full stop).

## Before rendering (mandatory)
```bash
python3 .claude/skills/hebrew-nikud-voice/scripts/nikud_voice.py check projects/<id>/plan.json   # or a .txt with "plain ||| vocalized" per line
```
It fails (exit 1) when: a `say` is missing; letters differ from `narration`; a Hebrew word in `say` has no vowel mark; a Hebrew geresh ׳ is left in `say`; a doubling dagesh appears on a non-בכפ letter (warning); a known trap word (ספר, ישן, ...) appears without niqqud. Fix every line, then render.

In code, always send the voice `nikud_voice.voice_text(narration, say)` — it validates, normalizes (geresh → ', spoken dagesh rules) and returns the text for TTS; captions use `narration`.

## After rendering
- Listen-equivalent check: read the word boundaries the voice returns; every word must align 1:1 with `narration` words (the engines already enforce this).
- Any word David says sounds wrong → add it to `references/pronunciation.md` (plain → vocalized, why), and to the trap list in `scripts/nikud_voice.py`. Never ask David to fix text himself.

## Where it is wired
- Mac video studio: `~/Documents/AI-VIDEO-STUDIO/engine/nikud_voice.py`, used by `make_video.py` (`say` per scene; studio `CLAUDE.md` tells the producer to write it).
- `ascend` books: `ascend/scripts/narration/nikud.py` (`voice_text` turns ׳ into ').
