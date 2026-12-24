# Bullzeye sound brief

> Written before the sound refresh of 24 December 2026, so its lists show the old sounds. For the sounds in the game now, see `scripts/sound/sources/CREDITS.md`.

For an agent finding better sounds. It lists every sound in the game now, where it came from, how it is played, and the moments that are still silent.

## The game

Bullzeye is a web game, played mostly on phones. Players estimate a number against a 30-second clock. Bully, a cartoon bull archer, then shoots an arrow at a target, and the closer the guess, the closer the arrow lands to the centre. A small bird sits on the target and flies off when he shoots. A round is five questions, so **every sound here is heard several times a session, every day**. Short and pleasant beats impressive.

Tone: warm, funny, hand-painted cartoon. The better the shot, the bigger the sound. Only a bullseye gets the full celebration. A miss is funny, never a telling-off.

## What to deliver

- **Licence:** CC0 preferred, since everything now is CC0. Flag anything else, with its exact terms. No non-commercial licences.
- **For each candidate:** page URL, title, author, licence, the start and end seconds to use, any suggested speed change, and why it beats the current sound. Give 2 or 3 options per sound.
- **Format:** WAV or the best quality available. The build turns everything into mono 44.1 kHz AAC (`.m4a`, 96 kbps).
- **Recording:** clean and dry, with little background noise or reverb, and a sharp start on impacts. It has to read on a phone speaker, so don't rely on deep bass.
- **Length:** stay near the current lengths below. The next question cuts off anything still playing.

## How playback works

- Final volume = the clip's gain x a master volume of **0.8**, then a browser compressor with default settings.
- Clips are levelled to about the same loudness (loudest 50 ms near -13 to -14 dBFS; `bellow` is about 1 dB louder), so **gain sets the balance**. Gain runs from 0 to 1.
- Speed changes pitch too. 1 is normal; 0.8 is slower and lower.
- Every sound except the three tunes (`win`, `nice`, `lose`) also gets a random speed change of up to 4% either way on each play.
- Where a sound has several takes (`hit-1`, `hit-2`, `hit-3`), one is picked at random, never the same one twice running.

## Sounds in the game now

Finished clips are in `src/client/sound/clips/`. "Cut" is the part of the source used, in seconds. "Built at" is a speed change already baked into the clip, before any speed change in the game.

### Bow, arrow and target

| Clip                      | Length             | Used for                                                         | Gain                                    | Game speed                 | Source                                                                                                                                              | Cut and processing                                                                                       |
| ------------------------- | ------------------ | ---------------------------------------------------------------- | --------------------------------------- | -------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| `creak`                   | 0.54 s             | Drawing the bow                                                  | 0.45                                    | 1                          | [Arrow - Bow manipulation & tree branch](https://freesound.org/s/734609/), Vrymaa                                                                   | 1.36-1.95, built at 1.1                                                                                  |
| `release-1`               | 0.43 s             | Letting the arrow go                                             | 0.8                                     | 1                          | [Longbow Release 2](https://freesound.org/s/394179/), saturdaysoundguy + [Bow Release (Bow and Arrow) 3](https://freesound.org/s/384918/), Ali_6868 | 0.09-end at mix 1 + 0.075-0.5 at mix 0.5                                                                 |
| `release-2`               | 0.43 s             | Second take of the same                                          | 0.8                                     | 1                          | Same two                                                                                                                                            | First built at 0.92, mix 0.6 + second at mix 0.9                                                         |
| `whoosh`                  | 0.34 s             | Arrow in flight, 30 ms after release                             | 0.5                                     | 1 (1.25 when time ran out) | [Strong Melee Swing](https://freesound.org/s/420670/), SypherZent                                                                                   | 0.05-end, built at 0.9                                                                                   |
| `whoosh`                  | same               | Arrow flying over the target (guess far too high)                | 0.35                                    | 0.75                       | same                                                                                                                                                | same                                                                                                     |
| `whoosh`                  | same               | Arrow falling back down (time ran out)                           | 0.5                                     | 0.8                        | same                                                                                                                                                | same                                                                                                     |
| `hit-1`, `hit-2`, `hit-3` | 0.57, 0.53, 0.50 s | Arrow hitting the target                                         | 1 bullseye, 0.9 normal, 0.7 outer rings | 1 (0.88 outer rings)       | [arrow_.hits_target](https://freesound.org/s/521242/), cyoung510 + [arrow hitting target](https://freesound.org/s/321129/), dleigh                  | First: 0.325-0.75, 2.93-3.35, 6.22-6.65 at mix 0.8. Second: 0.235-0.8 at mix 0.9, built at 1, 1.06, 1.12 |
| `thump`                   | 0.57 s             | Extra weight under a bullseye hit                                | 0.9                                     | 1                          | [Kenney Impact Sounds](https://kenney.nl/assets/impact-sounds), `impactSoft_heavy_001`                                                              | Whole file                                                                                               |
| `thump`                   | same               | Bully's two celebration stomps after a bullseye                  | 0.8                                     | 1                          | same                                                                                                                                                | same                                                                                                     |
| `dirt`                    | 0.68 s             | Arrow landing in the ground (guess far too low, or time ran out) | 0.9                                     | 1                          | Kenney Impact Sounds, `impactSoft_heavy_003` + `footstep_grass_001`                                                                                 | Mix 1 + 0.7, second 10 ms later                                                                          |

### Bird

| Clip    | Length | Used for                                      | Gain | Game speed | Source                                                      | Cut and processing     |
| ------- | ------ | --------------------------------------------- | ---- | ---------- | ----------------------------------------------------------- | ---------------------- |
| `wings` | 0.65 s | Startled off the target, 150 ms after release | 0.35 | 1          | [bird_flapping_8](https://freesound.org/s/543118/), Clusman | 0.19-0.9, built at 1.1 |
| `chirp` | 0.62 s | Its alarm call, 60 ms after the wings         | 0.25 | 1          | [Great Tit](https://freesound.org/s/607242/), D4XX          | 0-0.7, built at 1.12   |

### Bully's voice

All real cattle and bison. One plays after each landing; the delay is from the moment the arrow lands.

| Clip      | Length | Used for                                      | Gain       | Delay        | Game speed | Source                                                                            | Cut and processing                                           |
| --------- | ------ | --------------------------------------------- | ---------- | ------------ | ---------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------ |
| `bellow`  | 1.01 s | Bullseye (accuracy 100)                       | 1          | 460 ms       | 1          | [Kuh-Bulle-Agressiv 19](https://freesound.org/s/610801/), JakobGille              | 0.08-1.3, built at 1.12 rising to 1.3, some distortion added |
| `snort-1` | 0.61 s | So close (90-99) and Nice shot (80-89)        | 0.9 / 0.85 | 380 / 340 ms | 1.08 / 1   | [Cows lowing and snorting](https://freesound.org/s/513560/), spurioustransients   | 15.24-15.85                                                  |
| `snort-2` | 0.38 s | Second take of the same                       | same       | same         | same       | [American Bison; Nasal Huffs](https://freesound.org/s/867549/), TheKingOfGeeks360 | 1.74-2.12                                                    |
| `grunt`   | 0.37 s | On the board (50-79)                          | 0.7        | 360 ms       | 1          | Kuh-Bulle-Agressiv 19                                                             | 0.3-0.72, built at 1.25 falling to 1.05                      |
| `groan`   | 1.72 s | Way wide (10-49)                              | 0.65       | 320 ms       | 1          | Cows lowing and snorting                                                          | 8.45-9.85, built at 0.95 falling to 0.68                     |
| `sigh`    | 1.11 s | Missed the target (below 10), or time ran out | 0.9        | 420 ms       | 1          | Cows lowing and snorting                                                          | 15.2-15.95, built at 0.8 falling to 0.55                     |

### Tunes

All from [Kenney Music Jingles](https://kenney.nl/assets/music-jingles). Replace them as a matching set: same instrument, compatible keys.

| Clip   | Length | Used for                                 | Gain | Delay  | Files                                               |
| ------ | ------ | ---------------------------------------- | ---- | ------ | --------------------------------------------------- |
| `win`  | 0.91 s | Bullseye: rises D E F# G                 | 0.8  | 200 ms | `jingles_STEEL10` + `jingles_PIZZI10`, mix 0.8 each |
| `nice` | 0.57 s | So close: D to E                         | 0.6  | 180 ms | `jingles_PIZZI08`                                   |
| `lose` | 1.32 s | Missed, or time ran out: slides F E Eb D | 0.5  | 300 ms | `jingles_PIZZI07`                                   |

## Timing of a shot

| Time                                       | What happens                                                                     |
| ------------------------------------------ | -------------------------------------------------------------------------------- |
| 0 ms                                       | Bully raises the bow                                                             |
| 240 ms                                     | `creak`; the draw takes 480 ms, then he holds for 120 ms                         |
| 840 ms                                     | `release`, with `whoosh` at 870 ms                                               |
| 990 ms                                     | `wings`, with `chirp` at 1050 ms                                                 |
| 1180-1335 ms                               | The arrow lands (later on wider screens). `hit`, then the tune and Bully's voice |
| 1335-1555 ms                               | Same moment when the arrow flies over the target                                 |
| about 1.4 and 1.6 s after a bullseye lands | Two stomps                                                                       |

When time runs out with no answer, the arrow goes up out of the picture, comes back at 1720 ms (`whoosh`) and hits the dirt at 1980 ms.

## Silent moments that could use a sound

Nothing plays at these moments today. Lengths, gains and priorities are suggestions; each one also needs code.

### Most worth adding

| Moment                                          | What to look for                                                                                                                 | Length       | Gain    |
| ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------ | ------- |
| **10 seconds left** (clock turns amber)         | One soft wooden or bell tap                                                                                                      | under 0.4 s  | 0.3     |
| **Last 5 seconds** (clock turns red and pulses) | A wood-block or clock tick, once a second. Two alternating takes. Tense, not alarming                                            | under 0.15 s | 0.3-0.4 |
| **Time's up**                                   | A soft gong, wooden clack or sand running out, before the panicked shot                                                          | 0.4-0.8 s    | 0.6     |
| **Lock in answer**                              | A satisfying wooden clunk or latch: the main button of the game. Must end before `creak` at 240 ms                               | under 0.2 s  | 0.5     |
| **Round finished** (results screen)             | A short closing tune in the same family as `win`, `nice` and `lose`. Ideally 3 sizes: great, fine, poor. The poor one stays kind | 1.5-2.5 s    | 0.6     |

### Good to have

| Moment                                                                   | What to look for                                                      | Length       | Gain     |
| ------------------------------------------------------------------------ | --------------------------------------------------------------------- | ------------ | -------- |
| Points counting up after the arrow lands                                 | A quick run of light ticks. Must sit under the tune and Bully's voice | 0.42 s       | 0.2      |
| Dragging the ruler handle                                                | A tiny wooden ratchet tick as it passes marks. 2-3 takes, very quiet  | under 0.05 s | 0.1-0.15 |
| Start daily, Practice round, Continue, Next question                     | One soft wooden tap shared by all buttons                             | under 0.12 s | 0.25     |
| Bully scraping the dirt while he waits (about halfway through the clock) | A hoof dragging through dry dirt                                      | 0.5-1 s      | 0.3      |
| Bully rolling his shoulders, or glancing at the player, while he waits   | A small huff or impatient snort                                       | under 0.5 s  | 0.25     |
| The bird flying back to the target at the next question                  | Soft flutter and a light landing, calmer than `wings`                 | 0.6-1 s      | 0.2      |

### Optional

| Moment                                | What to look for                                                                                                   | Length      | Gain     |
| ------------------------------------- | ------------------------------------------------------------------------------------------------------------------ | ----------- | -------- |
| The bird chirping while it sits there | 2-3 short, gentle chirps, calmer than the alarm call                                                               | under 0.4 s | 0.1-0.15 |
| Confetti on a bullseye                | A small paper pop                                                                                                  | under 0.5 s | 0.3      |
| Result copied                         | A light confirming tick                                                                                            | under 0.2 s | 0.25     |
| Settings opening and closing          | Soft wooden or paper movement                                                                                      | under 0.2 s | 0.2      |
| Background                            | A quiet outdoor meadow loop, with a separate night version (crickets). Seamless. Would need its own on/off setting | 30-60 s     | 0.05-0.1 |

## Current sounds to look at first

These are guesses from how the clips were made, not from listening to them:

1. `whoosh` is a melee weapon swing standing in for an arrow, and one recording covers three moments. An arrow passing close by, plus a separate falling whistle, would fit better.
2. `thump` is both the bullseye hit and the hoof stomp. A real hoof on dirt would set them apart.
3. `sigh` and `groan` are cow recordings slowed down a lot, which can sound artificial.
4. `creak`, `wings`, `chirp`, `bellow`, `grunt`, `groan`, `sigh`, `dirt` and the tunes have only one take each. A second take would help the ones heard on every shot: `creak`, `wings` and `chirp`.

## For whoever adds the new sounds

- Sources and credits: `scripts/sound/sources/` and its `CREDITS.md`
- Cutting and mixing: `scripts/sound/build-clips.py`. Run it to rebuild; don't edit the finished clips by hand.
- Gain, delay and speed: `src/client/sound/cues.ts`
- Master volume and playback: `src/client/sound/player.ts`
- The current Freesound files are the site's high-quality MP3 previews, not the original uploads.
