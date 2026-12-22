# BIBO'S VERY SMALL ROAR

[![BIBO'S VERY SMALL ROAR — 3D Animated Short by TheKings Toons](assets/bibo-thumbnail-1920x1080.jpg)](https://thekingstoon.github.io/Bibo-series/bibos-very-small-roar/)

[**🎮 Run Interactive 3D Film in Browser**](https://thekingstoon.github.io/Bibo-series/bibos-very-small-roar/bibo.html) · [**🔥 Showcase Page**](https://thekingstoon.github.io/Bibo-series/bibos-very-small-roar/) · [**🚪 Watch THE LEGEND OF AJAX (Film II)**](https://www.youtube.com/watch?v=GRC8pOPCvtQ) · [**🐾 Watch MANTHER (Film I)**](https://www.youtube.com/watch?v=mTYBWR33YmQ) · [**X (@thekingstoons)**](https://x.com/thekingstoons)

---

***Bibo's Very Small Roar*** is a **5-minute original 3D animated short film** by **TheKings Toons** — drawn live in **WebGL2** inside a single self-contained `.html` file (`bibo.html`) you can pause, scrub, zoom and look around in 3D. It opens on the **TheKings Toons** studio card (the crown dropping onto the i) and closes on the end credits.

> *In Monster Valley every monster has a roar. All Bibo has is a squeak.*
>
> *Then one morning the Sun does not get up. Her big cousin Grumbo roars at him, the whole valley roars at him, and he only burrows deeper. So Bibo goes up the mountain to try something gentler.*
>
> ***"Because sometimes, the very best roar is a very small one."***

---

## How It Works

Every frame and sound cue comes from code. The voice lines are the only recordings.

- **Deterministic clock** — each frame is a function of film time, so seeking to any moment gives the same pose.
- **Procedural monsters & valley** (`src/chars.js`, `src/world.js`) — toon-shaded bodies, faces, horns and tails built from geometry at load time.
- **Voice-driven mouths** — Bibo's and Grumbo's mouths follow the loudness of their own lines (`voices/lines.json`).
- **WebAudio score & foley** (`src/audio.js`) — music and sound effects synthesized in the browser, ducked under speech.
- **Studio card & credits** (`src/studio*.js`) — the TheKings Toons intro, its brass tune and the end credits, carried over from *MANTHER*.

---

## Repository Layout

```
bibos-very-small-roar/
├── src/            # Film source: characters, valley, story, effects, sound, player, studio card and credits
├── voices/         # 31 voice lines with mouth envelopes (Reserved IP)
├── subtitles/      # Timed English subtitles (.srt, 31 cues)
├── vendor/         # Fonts (SIL OFL 1.1) and the Three.js licence
├── assets/         # Thumbnails, chapter stills, logos (Reserved IP)
├── SCRIPT.md       # 8-chapter screenplay with numbered line tables
├── index.html      # GitHub Pages showcase & scene launcher
└── bibo.html       # Pre-built 1.7 MB self-contained interactive 3D film
```

---

## Quickstart

### 1. Watch in 3D (Zero Install)
Open **`bibo.html`** in a desktop or mobile browser with WebGL2 (or launch the [hosted build](https://thekingstoon.github.io/Bibo-series/bibos-very-small-roar/bibo.html)):
- **Space** or **K** plays and pauses, **← / →** jump 5 seconds, and the chapter menu jumps between the studio card, the 8 chapters and the credits.
- **Drag** to look around, **scroll** or pinch to zoom, and press **R** to return to the director's camera.
- **C** toggles subtitles, **M** mutes, **F** goes full screen.

### 2. Rebuild From Source
```bash
cd bibos-very-small-roar
npm install
npm run build      # writes bibo.html
```

---

## Licensing (Open Engine Code · Reserved Creative IP)

| Part of Repository | License | Summary |
|---|---|---|
| **Animation code, shading, rigs, synth, player & build script** (`src/` engine code, `build.mjs`) | **[MIT License](LICENSE)** | Free to study, modify, fork, and use in your own original projects (including commercial ones). |
| **Story, Characters, Screenplay, Voice Lines, Artwork & Studio Branding** (`SCRIPT.md`, `voices/`, `subtitles/`, `assets/`, the studio intro and credits in `src/studio*.js`, *Bibo*, *Grumbo*, **TheKings Toons™**) | **[All Rights Reserved](LICENSE-ASSETS.md)** | © 2026 **TheKings Toons**. Personal local compilation & browser viewing permitted; re-uploading the film or derivative works requires written permission. |
| **Third-Party Libraries & Fonts** | **MIT** & **SIL OFL 1.1** | Three.js ([`LICENSE-THREE.txt`](vendor/LICENSE-THREE.txt)); *Fredoka One*, *Poppins* & *Titan One* ([`vendor/fonts/`](vendor/fonts/)). |

---

## Credits

- **Created & Directed by**: **TheKings Toons** ([YouTube](https://www.youtube.com/@thekingstoons) · [X](https://x.com/thekingstoons) · [TikTok](https://www.tiktok.com/@thekingstoons))
- **3D Animation, Procedural Sound & Engineering**: Built with AI tools (Arena.ai Agent)
- **Voices**: AI-generated speech
