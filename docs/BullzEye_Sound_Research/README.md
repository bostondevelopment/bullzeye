# BullzEye — sound design and source handoff
**24 December 2026 · Candidate research, not a finished audio pack**

## Recommended identity
A tactile, warm, slightly mischievous woodland archery game, not a combat game or a slot machine. The wooden interface, gold trim, painted forest and friendly bull suggest small physical sounds: timber, leather, bowstring, darting air, soft earth and feathers. Use a modest plucked-string musical palette; save the full celebratory flourish for the bullseye and a great round. Silence is part of the design. No background music by default, no piercing beeps, no punishment buzzer. Keep sessions comfortable on phone speakers and in public.

Audience assumption: broad casual/daily trivia and estimation players (not an established demographic study). The five-question, 30-second loop means short motifs will repeat often. Optimize for the tenth play, not just the first impression.

## What I would audition first

| Moment | First candidate | Runner-up / rationale |
|---|---|---|
| Actual arrow flight | [saturdaysoundguy — arrow whoosh](https://freesound.org/s/388036/) | [Ali_6868 Arrow Whoosh 1](https://freesound.org/s/384908/); replace the melee swing with actual arrow passage. |
| Letting go | [Arrow Loose](https://freesound.org/s/394185/) | [Longbow Release 1](https://freesound.org/s/394178/); same recorder as flight; try an unlayered release. |
| Target | [JoeDinesSound fabric target 02](https://freesound.org/s/534945/) | [Fabric target 08](https://freesound.org/s/534949/); test in mixed game against current real arrow hit. |
| Bullseye accent | [Wood impact](https://freesound.org/s/534956/) | [Short thump](https://freesound.org/s/380641/); separate from stomps. |
| Hoof stomp | [Horse steps on grass](https://freesound.org/s/813383/) | [Dirt foley](https://freesound.org/s/813621/); verify hoof weight by ear; the latter is shoe foley, not a real hoof. |
| Arrow in dirt | [Stick into soft dirt](https://freesound.org/s/319216/) | [Sticks in dirt 2](https://freesound.org/s/319214/); much closer to the action than a generic layered footstep. |
| Bully voice | [Cow breath 1](https://freesound.org/s/233138/), [moan 1](https://freesound.org/s/233141/), [moo 2](https://freesound.org/s/233129/) | JarredGibb's 96 kHz/24-bit cow recordings. Same bank across reactions; no heavy pitch warping/distortion. |
| Hoof impatience | [Dirt drag](https://freesound.org/s/813533/) | [Gravel scrape](https://freesound.org/s/828864/); sync to toe contact. |
| Bird | [Bird Wings](https://freesound.org/s/832945/) | [Landing flutter](https://freesound.org/s/405552/), [natural chirps](https://freesound.org/s/525271/); different energy for flight, landing and idle. |
| Ten-second warning | [Soft woodblock](https://freesound.org/s/692828/) | [Small bell](https://freesound.org/s/452371/); one understated signal. |
| Countdown | [Antique clock tick sequence](https://freesound.org/s/790019/) | [Clock tick/tock](https://freesound.org/s/403001/); select two short distinct alternating samples. |
| Lock answer | [Wooden click 2](https://freesound.org/s/220196/) | [Physical clack](https://freesound.org/s/51133/); primary satisfying button. |
| Ordinary UI | [Wooden Click (86 ms)](https://freesound.org/s/321083/) | [Wood tick (40 ms)](https://freesound.org/s/652615/); consistent and economical. |
| Music | Existing authorized [Kenney Music Jingles](https://kenney.nl/assets/music-jingles) pack | A/B single PIZZI family vs STEEL family. Do not mix until tested; results candidates are duration-based, not confirmed melodic matches. |

## Priority
- **P1 — meaningful changes:** three distinct arrow-flight cues, hoof/ground and bullseye separation, Bully voice, 10/5/0-second cues, lock-in confirmation and round-finished stinger.
- **P2 — deepen and refine:** existing bow, target and bird A/B alternatives, matching tune family, points/ruler and ordinary buttons, impatience and bird return.
- **P3 — optional:** idle birds, confetti, copied/settings cues, separately controlled ambient loop. Skip any that add noise; share sounds across small UI interactions.

Do not download every file or replace every cue. For P1, choose a primary and one strong alternate (third only if needed), compare with the live baseline and retain the winner. Reuse the same sources for related sounds and budget for only the best variants.

## Contents
- `CANDIDATES.md`: readable source links, title, author, license, documented audition bounds, proposed edit and fit.
- `CANDIDATES.csv`: machine-readable catalog covering every current cue family and every silent moment from Claude's brief. Variants grouped, not duplicated wholesale.
- `IMPLEMENTATION_PROMPT.md`: copy to Claude Code with this folder.
- `QA_CHECKLIST.md`: audition criteria, integration tests, mix acceptance.
- `ORIGINAL_SOUND_BRIEF.txt`: Claude’s provided inventory and timing, preserved for reference.
- `SOURCE_NOTES.md`: licensing, provenance and research limitations.

## Important limitations
Source quality is ranked by documented recording details, subject, format and suitability; I did not hear or download the clips. Sound quality and exact sample cut times for multi-take recordings are therefore not confirmed. The catalog provides explicit full-source audition ranges and onset-relative edit windows; where Claude already supplied a cut, it is preserved. Never claim those windows are verified cuts. Claude needs authorized original audio files and a listening pass to fill the final manifest. If audio access is unavailable, make an audition lab using existing local files and ask for the missing originals, rather than inventing final edits.

No raw audio is included. Existing audio quality cannot be assessed directly because the project and audio were not supplied in this chat. No claim that new candidates automatically beat the current clips.
