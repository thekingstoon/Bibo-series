# GRUMBO'S VERY QUIET NIGHT

[![GRUMBO'S VERY QUIET NIGHT — 3D Animated Short by TheKings Toons](assets/grumbo-thumbnail-1920x1080.jpg)](https://thekingstoon.github.io/Bibo-series/grumbos-very-quiet-night/)

[**🎬 Run Interactive 3D Film in Browser**](https://thekingstoon.github.io/Bibo-series/grumbos-very-quiet-night/grumbo.html) · [**🔥 Showcase Page**](https://thekingstoon.github.io/Bibo-series/grumbos-very-quiet-night/) · [**📖 The Script**](SCRIPT.md) · [**🐣 Watch Episode 1 — BIBO'S VERY SMALL ROAR**](https://thekingstoon.github.io/Bibo-series/bibos-very-small-roar/) · [**X (@thekingstoons)**](https://x.com/thekingstoons)

---

***Grumbo's Very Quiet Night*** is a **9-minute original 3D animated short film** by **TheKings Toons** — drawn live in **WebGL2** inside a single self-contained `.html` file (`grumbo.html`) you can pause, scrub, zoom and look around in 3D. It is **Episode 2 of the Bibo series**, after [*Bibo's Very Small Roar*](../bibos-very-small-roar/), and it opens on the **TheKings Toons** studio card and closes on the end credits.

> *Big monsters don't go to bed. Grumbo is in bed.*
>
> *And once the little lights go out, every drip, creak and whistle in Monster Valley turns into something with teeth — until Bibo takes him out to meet them.*
>
> ***"The quiet isn't empty, Grumbo. It's full of friends."***

---

## The film

| | |
|---|---|
| **Runtime** | 9:49 — studio card 0:09, story 9:24, credits 0:16 |
| **Chapters** | 9 |
| **Spoken lines** | 77 |
| **Cast** | Bibo, Grumbo, the Moon, the Narrator |
| **Player** | Chapter menu, subtitles (`cc`), scrubber, mute, fullscreen, 3D orbit |
| **File** | `grumbo.html`, single file, no video downloaded |

The player accepts a time deep link: `grumbo.html?t=372` opens on Moon Hill.

### Chapters

| # | Chapter | Starts | Summary |
|---|---|---|---|
| 1 | Monster Valley | 0:09 | The Sun pulls up his blanket; the goodnights begin. |
| 2 | Bedtime | 0:41 | Grumbo insists big monsters don't go to bed. He is in bed. |
| 3 | Too Quiet | 1:17 | A drip, a creak, and a monster who knows what none of it is. |
| 4 | Into the Night | 3:03 | One lantern, two cousins, and the reeds that turn out to be a ghost you can play. |
| 5 | The Giant Shadow | 4:01 | A giant behind Bibo — giant eyes, giant knees. It is a very small frog. |
| 6 | The Echo Cave | 4:53 | Something with a very loud voice says hello back. |
| 7 | Moon Hill | 6:12 | Somebody else is still awake, and offers to keep watch. |
| 8 | Goodnight | 7:33 | The walk home, one goodnight for everyone they met. |
| 9 | Morning | 8:42 | The valley wakes up. One monster sleeps straight through it. |

---

## How It Works

Every frame and sound cue comes from code. The voice lines are the only recordings.

- **Deterministic clock** — each frame is a function of film time, so seeking to any moment gives the same pose.
- **Procedural monsters & valley** — toon-shaded bodies, faces, horns and tails built from geometry at load time, with a big-horned Grumbo and a one-horned Bibo from the same character system as Episode 1.
- **Voice-driven mouths** — every mouth follows the loudness envelope stored with its own line in `window.VOICES`.
- **WebAudio score & foley** — the drip, the creak, the reed whistle, the frog, the cave echo and the Moon's hum are synthesised in the browser and ducked under speech.
- **Studio card & credits** — the TheKings Toons intro, its brass tune and the end-credits pass, carried over from *MANTHER* and *Bibo's Very Small Roar*.

---

## Repository Layout

```
grumbos-very-quiet-night/
├── grumbo.html          # The whole film: engine, story, characters, voices, player
├── index.html           # Showcase page: chapters, cast, full script, credits
├── SCRIPT.md            # 9-chapter screenplay with numbered line tables
├── assets/
│   ├── grumbo-thumbnail-1920x1080.jpg          # cover (16:9)
│   └── grumbo-thumbnail-vertical-1080x1920.jpg # cover (9:16, for socials)
├── LICENSE              # MIT — the engine and player
└── LICENSE-ASSETS.md    # All Rights Reserved — story, characters, voices, artwork
```

There is no build step and no `node_modules`: `grumbo.html` is the film.

The covers keep the Episode 1 recipe: art that matches the film's flat cel-shaded look — drawn with stills from *Bibo's Very Small Roar* fed in as the character and style reference — then graded for night, vignetted, and lettered with the title in **Fredoka One** (the same font embedded in `grumbo.html`), outlined cream on purple, with the **TheKings Toons** lockup bottom-left. Swap the art whenever a frame from the new cut is available: the type layer is independent of the picture.

---

## Licensing

The **engine** (WebGL2 rendering, toon shading, rigging helpers, procedural WebAudio, player) is [MIT licensed](LICENSE). The **story, characters, 77 voice lines, artwork and TheKings Toons branding** are [All Rights Reserved](LICENSE-ASSETS.md), © 2026 **TheKings Toons**.
