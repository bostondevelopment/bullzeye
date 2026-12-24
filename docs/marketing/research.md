# BullzEye market research (steps 1-4)

Researched 2026-12-24. Labels: **[Confirmed]** primary source or two independent ones, **[Claimed]** founder, company or single source, **[Inferred]** my reasoning. Source numbers like [S3] refer to section 9.

> **Correction, 2026-12-24:** the current `data/answers.json` has 60 source-only facts, not the 88 stated in sections 1 and 2.6. The [strategy](strategy.md) uses 60.

## 1. Summary

| #   | Finding                                                                                                                                                                                                                           | Confidence                   |
| --- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| 1   | **[Confirmed]** The live game has **no crowd and no median bonus**, unlike the brief and docs, so players cannot compare themselves with anyone [S1][S7]                                                                          | High                         |
| 2   | **[Confirmed]** "Five daily estimation questions" is **not unique**: Estimatle does it and also shows everyone's guesses [S4]                                                                                                     | High                         |
| 3   | **[Confirmed]** **Fix before promotion:** 88 of 450 reveals show a "Source: Wikidata..." line instead of a fact; rating names are left over from an older build; the intro never says "guess 5 numbers"; no privacy link [S1][S7] | High                         |
| 4   | **[Inferred]** BullzEye's edge is **presentation** (Bully, the archery shot, reactions) plus a free, ad-free, no-signup game [S1]                                                                                                 | Medium                       |
| 5   | **[Inferred]** Big jumps in comparable games mostly came from **people with audiences** (streamers, a creator's following, a newsletter), not ads [S10][S26][S27]                                                                 | Medium                       |
| 6   | **[Inferred]** Sharing inside friend and family circles is well attested; **the 18-34 age hypothesis is not** [S8][S12][S15]                                                                                                      | Medium / Low                 |
| 7   | **[Inferred]** BullzEye's share card carries a link and score but **no question or challenge**, so it is unlikely to intrigue a non-player on its own [S1]                                                                        | Medium (inference)           |
| 8   | **[Confirmed]** **Directories** are the cheapest first step: several list free [S40][S41][S42]                                                                                                                                    | High on cost, low on traffic |
| 9   | **[Inferred]** A Hacker News or Product Hunt launch is likely to be **small**: estimation games there have ranged from 1 to 52 points [S37][S39]                                                                                  | Medium                       |
| 10  | **[Confirmed]** Virality does not guarantee retention: Heardle, Digits, HQ Trivia, and an estimation daily (Fermi Questions) all ended [S31][S32][S34][S35]                                                                       | High                         |

Biggest unknown: who actually plays estimation games, and BullzEye's own numbers. No survey of this genre was found.

## 2. Step 1: What are we selling?

### 2.1 How I tested

- BullzEye: played the full daily on the live site as a first-time visitor at desktop width [S1]. At 375 px I checked the first screen and first question only.
- Krillion, MapTap, Estimatle and Far Out: played each daily to the results screen (random or poor answers, so scores mean nothing) [S2-S5]. Magnitudle: opened the hub only [S6].
- Taps and times are my own observation. Full-round times are estimates **[Inferred]**, not stopwatch measurements.

### 2.2 Corrections to the brief

- **There is no crowd and no median bonus.** The live game scores accuracy only, out of 500, and shows players no crowd at all. The crowd was removed in commit `ffbdb9d` (2026-12-22); `README.md` and `docs/BUILD_PLAN.md` still describe it. **[Confirmed]** [S1][S7]
- No accounts, leaderboards, archive, price or signup are visible on the live site. Daily, practice, streak, best, played, US/metric, sound and day/night are. **[Confirmed]** [S1]

### 2.3 Comparison

|                           | BullzEye                                                                                                                  | Krillion                                                                      | MapTap                                                                     | Estimatle                                         | Far Out                           | Magnitudle                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------- | --------------------------------- | ------------------------------------------------ |
| Live on 2026-12-24        | Yes (puzzle #9)                                                                                                           | Yes (#162)                                                                    | Yes (#916)                                                                 | Yes (#152)                                        | Yes                               | Yes                                              |
| Hook                      | Guess the number, hit the target                                                                                          | Rarer correct answer scores more                                              | Tap this day's history on a globe                                          | Guess the number, see everyone's guesses          | Guess, lose points by how far off | Judge the size of things                         |
| Items per day             | 5 numbers                                                                                                                 | 7 prompts, 25 s each                                                          | 5 places, harder ones worth more                                           | 5 numbers                                         | 3 numbers                         | Several separate daily games                     |
| First screen explains it? | Partly: headline says "Answer the question. Beat the clock. Points for accuracy." It does not say numbers, five, or daily | Yes, one line: "7 prompts · 25 seconds each · rarer answers sink deeper"      | Interactive tutorial on the globe                                          | No explanation; the first question is on screen   | Yes, three-step how-to            | Hub of modes                                     |
| Taps to first answer      | Start, drag or type, lock in (3)                                                                                          | Begin, type, enter (3)                                                        | Tutorial tap, "Let's go", tap, confirm                                     | Drag, lock in (2)                                 | "Let's go", type, submit (3)      | Choose a mode, then play                         |
| Full round **[Inferred]** | 1.5-3 min                                                                                                                 | 3-4 min                                                                       | 1-2 min                                                                    | 1-2 min                                           | under 1 min                       | varies                                           |
| How you compare           | Nothing                                                                                                                   | Percentile, score curve, how many chose your answer                           | Global average, leaderboards                                               | "Better than X%", guess distribution per question | Nothing seen                      | Leaderboards                                     |
| Reasons to return         | Streak, best, played, practice                                                                                            | Streak, archive, themed packs, unlimited, friends, live multiplayer, unlocks  | Streak, badges, friends, paid groups, versus, practice maps, daily stories | Streak, history, submit a question                | Countdown to next quiz            | Streaks, archive, survival, weekly, leaderboards |
| Price                     | Free                                                                                                                      | Free with ads; $5 one-time unlocks unlimited or a themed pack and removes ads | Free; MapTap+ $2.99/month or $14.99/year (groups, extras)                  | Free                                              | Free                              | Free                                             |
| Signup                    | None                                                                                                                      | None to play                                                                  | None to play (guest); account to save                                      | None (guest)                                      | None                              | Optional account                                 |
| Sources                   | [S1]                                                                                                                      | [S2]                                                                          | [S3][S8][S9]                                                               | [S4]                                              | [S5]                              | [S6]                                             |

Observed facts in this table are **[Confirmed]** by the linked page unless marked.

### 2.4 What sharing produces

Real output from my sessions.

BullzEye (copy button only):

```
www.BullzEye.gg 🐮🏹🎯
491/500 #9
🟨🎯🎯🎯🟨
Streak 1 🔥
```
Krillion (no link at all):

```
Krillion #162 🦐
10

🫧⬛⬛⬛⬛⬛⬛
```
MapTap:

```
www.maptap.gg December 24
0🪿 17😵 12😱 55🫣 10😭
Final score: 236
```
Estimatle:

```
Estimatle #152  282/500 · Better than 0%
Q1 🟩🟩🟩🟩⬛
... (one row per question)
Streak 1 🔥
estimatle.com/
```
Far Out:

```
🎯 FAR OUT — Dec 24
Q1: 🟢🟢🟢🟢🟢 Perfect
Q2: 🔴⚪⚪⚪⚪ 1974 under
...
Play at www.faroutquiz.com
```

Would a non-player get curious? **[Inferred]** None of these says what the game asks. BullzEye's card is compact and leads with a link, which is good, but reads as "someone scored 491 at something with archery". It names no question, no comparison and no challenge. Krillion spread widely without even a link, so the card is probably not what drives curiosity there; the talk around the answers is.

### 2.5 BullzEye's real differences

1. A character and a place: Bully, a drawn archery range, arrows landing on rings, reactions and sound. Krillion has a krill and a strong pixel ocean theme, but none of the five has a character who acts out your answer this way. **[Inferred]** from [S1-S6]
2. Precision feedback as a physical shot: ring colors and "Dead center" or "Nearly spot on" in place of a number only. **[Confirmed]** [S1]
3. Ruler or typed entry, US/metric, unlimited free practice, no ads, no account. **[Confirmed]** [S1]
4. A deep bank with many pop-culture and oddity questions (450 answers; daily calendar scheduled through 2027-03-19). **[Confirmed]** [S7]

**Not a difference:** "five daily number questions on a slider" is what Estimatle already does, and Estimatle also shows everyone's guesses, which BullzEye does not. **[Confirmed]** [S4]

### 2.6 Gaps to fix before promotion

1. **No comparison with other players.** Every strong comparable gives one. **[Confirmed]** [S2-S4]
2. **First screen and share card don't say what you do.** "Guess 5 numbers" appears in the page description, not on the intro screen. **[Confirmed]** [S1]
3. **88 of 450 answers have a "Source: Wikidata..." line where the fact should be**, including property codes like "(P2044)". I hit it on 2 of 5 questions. It loses the "tell a friend" moment. **[Confirmed]** [S1][S7]
4. **Leftover rating names** from the earlier "Half-Life" build: "Isotope grade", "Decayed". **[Confirmed]** [S7]
5. **No group or friend feature, no archive, no native share sheet on phones** (copy button only). **[Confirmed]** [S1][S7]
6. **Art can appear late on a phone.** At 375 px the scene box was still blank after 3 s and present by about 11 s, in one test. Re-check on a real phone. **[Claimed]** (single observation)
7. **No privacy link found**, though a Google tag loads. **[Confirmed]** by code search [S7]
8. Still open (excluded from this task): verify analytics before promoting.

### 2.7 15 questions for social hooks

Chosen for surprise, no specialist knowledge, US readability and no "as of" date that goes stale **[Inferred]**. None was in the "already asked" list. **Posting one before its daily date spoils it**, so use each after that date, or pull it from the calendar.

| id               | Daily date | Why it hooks                                                     |
| ---------------- | ---------- | ---------------------------------------------------------------- |
| `peanutbutter`   | 2026-12-26 | Everyone has a jar; everyone will guess and argue                |
| `cloudweight`    | 2026-12-27 | Intuition says "almost nothing", which sets up a reveal          |
| `upballoons`     | 2026-12-28 | Beloved image, instantly picturable                              |
| `antsperperson`  | 2026-12-30 | One-line question with a huge spread of guesses                  |
| `dominotower`    | 2027-01-04 | Exponential surprise, good on video                              |
| `wombatpoop`     | 2027-01-10 | Funny enough to forward unprompted                               |
| `monopolymoney`  | 2027-01-18 | Nostalgic, people think they should know                         |
| `sharedbirthday` | 2027-01-21 | Classic counterintuitive result; works in classrooms and offices |
| `hiccups`        | 2027-01-22 | Human-interest oddity                                            |
| `honeyflowers`   | 2027-01-30 | Simple setup, wildly variable guesses                            |
| `papermoon`      | 2027-02-07 | "That can't be right" reaction                                   |
| `sulleyhair`     | 2027-02-11 | Pixar trivia with a visual                                       |
| `shortestwar`    | 2027-02-12 | History hook in one sentence                                     |
| `tootsiepop`     | 2027-02-16 | US ad nostalgia                                                  |
| `doublingpenny`  | 2027-02-25 | Exponential growth; invites "you'll guess low"                   |

## 3. Step 2: Who plays?

### 3.1 What exists and what does not

I found **no published audience survey of daily estimation games**. Everything below is borrowed from nearby games. BullzEye's own audience is unknown.

| Dimension    | Best evidence                                                                                                                                                                                                                                                                                                                                      | Confidence                                   |
| ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Age          | **[Claimed]** Krillion draws heavily on Gen Z and Gen Alpha [S10][S12][S24]. Wordle in 2022: 26% of US millennials played, 18% Gen Z, 9% Gen X, 5% boomers [S13]; most who liked it were under 35, 93% under 55 [S14]. Puzzle games generally are played most by older people: 74% of US players aged 62-90, against 51% of Gen Z [S15, secondary] | Low for BullzEye                             |
| Gender       | **[Claimed]** Puzzle genre: 71% of female players vs 49% of male [S15]. Wordle 2022: two thirds women [S14]                                                                                                                                                                                                                                        | Low. Nothing on estimation games             |
| Country      | **[Claimed]** Sporcle, Nov 2026 estimate: US 48%, UK 11%, Canada 5.5%, Australia 4.4% [S16]                                                                                                                                                                                                                                                        | Medium for trivia, US-first looks reasonable |
| Device       | **[Claimed]** Sporcle is mostly desktop (73% of US visits) [S16]. MapTap, Krillion and others are built for phones; no measured split found                                                                                                                                                                                                        | Low                                          |
| Time of play | **[Claimed]** Evening rituals with friends or a partner [S12][S17]; morning habit [S18]                                                                                                                                                                                                                                                            | Low (anecdotes)                              |
| Motivation   | **[Claimed]** Beating people you know; learning something; a short break from feeds [S8][S12][S18]. In a Latvian Wordle survey (110 people) entertainment led and only about 9% named social competition [S19]                                                                                                                                     | Medium                                       |

Sporcle's figures are Semrush estimates, not Sporcle's own.

### 3.2 Ranked segments **[Inferred]**

**1. Score-comparing circles (friends, partners, families). Confidence: medium.**

- Who: people already in a chat where someone posts scores. Young adults are the most visible, but families span generations.
- Why they would play: a quick contest with a shared talking point.
- Where they are: group chats, TikTok, and whatever game they already share.
- How they share: paste the text card.
- Evidence: Krillion players aged 18-28 and a parent with two children in one feature [S12]; couples comparing after work [S17]; MapTap reviews describing sisters, spouses and a family chat that includes grandparents [S8]; TechCrunch's "competitive group chat" [S9]. These are press anecdotes and self-selected reviews.

**2. Daily-game stackers. Confidence: medium that they exist, low on size and age.**

- Who: people who play several "dles" each morning.
- Why: one more two-minute game, a streak, variety.
- Where: game directories, newsletters, short video by daily-game creators.
- How they share: habitually, several cards at once.
- Evidence: a 21-year-old creator clearing 11 games in under 3 minutes, and a creator with 740,000+ followers built on daily Wordle posts [S18]; NPR's columnist with a folder of daily games, found through Bluesky [S20]; a friend group running its own cross-game leaderboard [S12].

**3. Curious learners and trivia fans, including teachers. Confidence: low.**

- Who: adults who like a fact with their score; some bring it to class.
- Why: learning, being good at knowing things.
- Where: Sporcle-style sites, pub trivia, NPR-type media, classrooms.
- How they share: less by card, more by telling the fact.
- Evidence: MapTap reviewers praising the stories and one saying a teacher uses it in class [S8]; NPR on getting better at geography [S20]; Sporcle's 6 billion quiz plays [S21].

### 3.3 The hypothesis: "core is 18-34s sharing in group chats, trivia fans over 35 second"

**Verdict: unclear. The group-chat half is better supported than the age half.**

- For: Krillion's audience skews young [S10][S12]; Wordle's 2022 wave was led by millennials and under-35s [S13][S14].
- Against: puzzle play in general rises with age [S15]; MapTap's reviews and its classroom-friendly terms point to families and older adults [S8][S22]; the Latvian players were mostly not sharing for competition, and 64% were women of all ages [S19]; Krillion's youth skew likely comes from streamers and a slang-friendly mechanic that BullzEye does not have **[Inferred]**.
- What would settle it: age and referrer data from BullzEye's own analytics, or a one-question poll on the results screen.

## 4. Step 3: How did similar games grow?

In this section, "Documented" means a source states the cause; its row label says how strong that source is.

### 4.1 Cases

| Game                                                       | Launched                                              | Milestones                                                                                                                                 | What triggered jumps                                                                                                                  | What keeps players                                                      | Money                                                                              | Luck or timing                                                                  |
| ---------------------------------------------------------- | ----------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------- | ---------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| **Wordle** [Claimed; share-grid effect from one source]    | Public late 2021                                      | 90 players on 2021-11-01; 300,000+ on 2022-01-02; 2M+ a week later [S23]                                                                   | **Documented:** emoji share grid (Dec 2021) led to social spread [S23]                                                                | One a day, streaks                                                      | Sold to NYT, Jan 2022 [S23]                                                        | Holiday timing; press wave **[Inferred]**                                       |
| **Krillion** [Claimed; launch date and features Confirmed] | 2026-07-15 [S10]                                      | About 6M daily by late Nov, the creator's own figure [S24][S12]; 162,596 others had given one common answer on the day I played [S2]       | **Documented:** streamers; 1.5M+ TikTok clips [S10]. **Claimed** idea source: TikTok slideshows of _Pointless_ [S24]                  | Friend talk, packs, unlimited, live multiplayer                         | Ads, $5 unlock, merch link, Roblox version [S2]                                    | Summer timing, "AI gives the average answer" mood **[Inferred]** [S12]          |
| **MapTap** [Confirmed price and ratings; growth Claimed]   | About 2024 (creator's post roughly 2 years old) [S25] | 3,185,073 players over a month and 452,712 partway through 2026-12-24, site's own counters [S3]; 4.9 stars from 22K App Store ratings [S8] | **Unknown.** Press came in mid-2026 [S9][S20], but I cannot show it caused growth                                                     | Stories, badges, groups, versus, app                                    | MapTap+ $2.99/month or $14.99/year [S22]                                           | Slow build over 2+ years **[Inferred]**                                         |
| **GeoSports** [Claimed; newsletter lift Confirmed]         | May 2026                                              | Day 1: 79, day 2: 575, day 3: 4,000+ [S26]; peak 150,000 daily in week one; 1M unique users and about 95,000 weekdays within a month [S27] | **Documented:** creator's own audience (3.5M+ followers) [S27], then Kendall Baker's Yahoo Sports newsletter [S26][S27], then X [S27] | Daily five, share card, Pro                                             | Pro $5/month or $40/year [S27]; later "$40K a month", mostly ads, secondhand [S28] | Existing fame is the big factor                                                 |
| **Worldle** [Claimed]                                      | Jan 2022 [S29]                                        | No dated player counts found                                                                                                               | **Inferred:** rode the Wordle wave                                                                                                    | Bonus rounds; studio's other games                                      | Ads (studio works with an ad network) [S30]                                        | Timing                                                                          |
| **Sporcle** [Claimed]                                      | 2007-04-23 [S21]                                      | 500M plays 2011, 1B 2013, 3B 2019, 6B 2025 [S21]                                                                                           | **Unknown.** No single jump found                                                                                                     | Millions of user-made quizzes, badges; live pub quizzes from 2018 [S21] | Commercial; details not verified                                                   | Early to web quizzes **[Inferred]**                                             |
| **HQ Trivia** (caution) [Claimed]                          | Oct 2017 [S31]                                        | 2.3M+ concurrent at peak; 2M installs in Feb 2018, 67,000 in Jan 2020; shut Feb 2020 [S31]                                                 | Live shows, cash prizes                                                                                                               | Appointment time                                                        | Raised $15M+; sponsors [S31]                                                       | Novelty wore off; cheaters, copycats, bugs, a founder's death, infighting [S31] |

### 4.2 Stalled or shut down

| Game                | What happened                                                                                                                                       |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Heardle**         | [Confirmed] Peaked at 69M monthly visits (Mar 2022), 41M before Spotify bought it, shut May 2023 as visits kept falling (Similarweb via [S32][S33]) |
| **NYT Digits**      | [Confirmed] Math daily, beta April 2023, ended August 2023. NYT called it a limited test [S34]. Even NYT distribution did not guarantee a keeper    |
| **Fermi Questions** | [Confirmed] A daily estimation game in BullzEye's own niche; site now says "This daily game has come to an end" and points to a successor [S35]     |

### 4.3 Recurring patterns **[Inferred]**

1. **Someone with an audience starts the big jumps.** Streamers (Krillion), the creator's followers and a newsletter (GeoSports).
2. **The share artifact and a single daily puzzle make spread cheap** (Wordle, GeoSports).
3. **The mechanic is understood in one line** (Wordle, Krillion, GeoSports).
4. **Talk drives it:** games people argue about after playing.
5. **Retention adds layers later:** archive, unlimited, groups, versus.

### 4.4 Cases that contradict them

- Krillion's share card has no link, yet it spread [S2]. A link on the card is not necessary.
- MapTap appears to have grown over years without a known single trigger [S25][S3].
- GeoSports' creator had shipped earlier games that did not catch on despite the same audience [S27][S28]. Audience alone is not enough.
- Heardle had huge traffic and still faded [S32]. Virality is not retention.
- Sporcle grew with no daily puzzle at its core [S21].

## 5. Step 4: Which channels suit us?

### 5.1 Scorecard

5 is always best (best fit, cheapest, easiest, fastest). Scores are my judgment **[Inferred]**; reasons and examples follow.

| Channel                             | Fit | Cost | Effort | Speed | Total |
| ----------------------------------- | --- | ---- | ------ | ----- | ----- |
| Game directories and "dle" lists    | 4   | 5    | 5      | 3     | 17    |
| Short video (TikTok, Reels, Shorts) | 4   | 5    | 2      | 3     | 14    |
| Creators and streamers              | 4   | 3    | 2      | 4     | 13    |
| Niche newsletters                   | 4   | 4    | 3      | 4     | 15    |
| Reddit                              | 3   | 5    | 3      | 3     | 14    |
| Workplaces (Slack/Teams)            | 3   | 4    | 3      | 2     | 12    |
| Classrooms                          | 3   | 5    | 2      | 1     | 11    |
| Press                               | 2   | 5    | 2      | 2     | 11    |
| Discord                             | 3   | 5    | 2      | 2     | 12    |
| Hacker News                         | 2   | 5    | 4      | 4     | 15    |
| Product Hunt                        | 2   | 5    | 3      | 4     | 14    |
| Search                              | 3   | 5    | 2      | 1     | 11    |
| Paid ads                            | 2   | 1    | 3      | 4     | 10    |

Totals weigh all four equally, which flatters cheap channels with a low ceiling (directories, Hacker News). Read fit and examples first.

### 5.2 Reasons and examples

**Directories and lists**

- Fit 4: visitors already play daily games. Example: Estimatle has a Playlin page [S44]. **[Confirmed]**
- Cost 5: listing is free at dledex, All the Dles (needs a link back) and dailydle [S40][S41][S42]. **[Confirmed]**
- Effort 5: a link or a short form or email. Example: dledex asks only for the URL [S41]. **[Confirmed]**
- Speed 3: reviewed queues; All the Dles says it gets more than it can play [S40]. No traffic figure found for any directory. **[Confirmed]**

**Short video**

- Fit 4: a guess-then-reveal suits video. Example: Krillion, 1.5M+ clips on TikTok [S10]. **[Claimed]**
- Cost 5: organic posting is free. Example: a creator grew a 740,000+ following on daily Wordle posts [S18]. **[Claimed]**
- Effort 2: needs steady filming and a face or voice. Example: the same creator has played nearly daily for five years [S18]. **[Claimed]**
- Speed 3: can spike or never start. Example for a game posting its own videos: **no example found**.

**Creators and streamers**

- Fit 4: Example: Krillion was streamer-driven [S10]; a 24-year-old travel creator streams it [S12]. **[Claimed]**
- Cost 3: free if they pick it up; paid rates **not researched**. GeoSports spent nothing, but its creator was the influencer [S27]. **[Claimed]**
- Effort 2: outreach, plus something for them to do. Example: GeoSports invited personalities to write a day's questions (secondhand) [S28]. **[Claimed]**
- Speed 4: Example: Jon Gruden posting about GeoSports [S27]. **[Claimed]**

**Niche newsletters**

- Fit 4: Example: a sports newsletter lifted GeoSports to 4,000+ daily players on day three [S26]. **[Claimed]**
- Cost 4: editorial mentions are free; sponsorship prices **not found**.
- Effort 3: one tailored pitch per list.
- Speed 4: same-day effect in the GeoSports case [S26]. **[Claimed]**

**Reddit**

- Fit 3: web-game and daily-game communities exist; I could not open Reddit, so this is unchecked. **No example found** of a comparable game growing there (Krillion has subreddits, which followed its growth [S24]). **[Claimed]**
- Cost 5: posting is free. **No example found.**
- Effort 3: self-promotion rules differ per subreddit. **Not verified.**
- Speed 3: **no example found.**

**Workplaces**

- Fit 3: short shared contest suits a team channel. Example: **no example found** for a comparable game.
- Cost 4: pasting a card is free; an app integration costs build time.
- Effort 3 / Speed 2: spreads team by team. **No example found.**

**Classrooms**

- Fit 3: estimation is a known math warm-up (Estimation 180 is built for it); MapTap review mentions a teacher using it [S8]. BullzEye's rating labels and some questions would need a check for pupils. **[Confirmed]**
- Cost 5: free to use. Example: MapTap [S8]. **[Confirmed]**
- Effort 2: teachers need no ads, safe content and a privacy page; BullzEye has none of the last [S7]. **[Confirmed]**
- Speed 1: term-time cycles; it is now holiday break. **No example found** of growth speed.

**Press**

- Fit 2: reporters cover games that are already a story. Examples: TechCrunch and NPR on MapTap [S9][S20], Fast Company and Euronews on Krillion [S24][S17]. **[Claimed]**
- Cost 5 / Effort 2: free but low hit rate.
- Speed 2: Krillion's Fast Company interview came about four months after launch [S10][S24]. **[Claimed]**

**Discord**

- Fit 3: MapTap offers Discord for support [S22]. A growth example: **no example found.** **[Confirmed]**
- Cost 5, Effort 2 (a bot or Activity is real build work), Speed 2: **no example found.**

**Hacker News (Show HN)**

- Fit 2: technical audience. Examples: "Fermi – A Wordle-style game for order-of-magnitude thinking" got 52 points and 36 comments; a Fermi questions game got 35; Estimania got 2; most daily trivia Show HNs get 1-5 [S37]. **[Confirmed]**
- Cost 5: free. Effort 4: one post, but be present to answer; no vote solicitation [S36]. **[Confirmed]**
- Speed 4: the result is known within a day or so **[Inferred]**.

**Product Hunt**

- Fit 2: maker audience. Example: Fermi Chain launched there and shows 4 followers [S39]. **[Confirmed]**
- Cost 5: free. Effort 3: page and launch-day attention [S38]. **[Confirmed]**
- Speed 4: one-day event **[Inferred]**.

**Search**

- Fit 3: people look for new daily games; Sporcle gets about 15% of visits from Google and 41% direct [S16]. **[Claimed]**
- Cost 5, Effort 2, Speed 1: a new domain takes months **[Inferred]**. A game growing mainly by search: **no example found.** A JavaScript game page also gives search engines little text **[Inferred]**.

**Paid ads**

- Fit 2: a free, ad-free game has nothing to pay back the spend. No comparable game found buying ads; GeoSports reports $0 marketing [S27]. **[Claimed]**
- Cost 1: TikTok requires more than $50 a day per campaign and $20 per ad group [S46]. Reddit's minimum and any cost per player: **not verified**. **[Confirmed]**
- Effort 3: creative and tracking setup.
- Speed 4: traffic starts once approved **[Inferred]**.

### 5.3 Specific targets

**Directories** (submission checked today):

| Directory                                               | How to submit                    | Note                                       |
| ------------------------------------------------------- | -------------------------------- | ------------------------------------------ |
| [dledex.com/submit](https://dledex.com/submit)          | Paste link                       | Verified games rotate in a spotlight [S41] |
| [allthedles.com/submit](https://allthedles.com/submit/) | Email contact@allthedles.com     | Requires a link back; rejects copies [S40] |
| [dailydle.org/submit](https://www.dailydle.org/submit)  | Form (email needed for creators) | Has an "Estimation" category [S42]         |
| [aukspot/dles](https://github.com/aukspot/dles)         | Suggestion form linked in README | 800+ games [S43]                           |
| [playlin.io](https://playlin.io/guide-to-daily-games/)  | Creator submission               | Lists Estimatle [S44]                      |

**Subreddits (candidates from general knowledge; existence and current self-promotion rules NOT verified, Reddit was blocked for me):** r/WebGames, r/dailygames, r/trivia, r/playmygame, r/SideProject, r/InternetIsBeautiful, r/puzzles. Read each sidebar before posting.

**Newsletters and writers that have covered similar games:**

- Kendall Baker's Yahoo Sports newsletter (GeoSports) [S26][S27].
- Linda Holmes at NPR (daily games including MapTap) [S20].
- Amanda Silberling at TechCrunch (MapTap) [S9].
- Room Escape Artist's daily puzzle guide: request coverage by commenting on the article; they say not to email, and that they cannot keep up with requests [S45].

**Creators who have covered similar games:**

- Brian K (TikTok, daily Wordle posts) [S18].
- Luke Tytler (TikTok/Instagram, runs through many daily games) [S18].
- Gabe Escobar (travel creator, streams Krillion) [S12].

I did not verify handles, current activity or whether any accept pitches.

## 6. Hypotheses

| Hypothesis                                                                 | Verdict                        | Evidence                                                                                                                                                                                                                                                                               |
| -------------------------------------------------------------------------- | ------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Core audience is 18-34s sharing in group chats, trivia fans over 35 second | **Unclear**                    | Sharing circles well attested [S8][S12][S17]; age split is not (section 3.3)                                                                                                                                                                                                           |
| One surprising question hooks better than "a daily estimation game"        | **Unclear, leaning supported** | Krillion talk centers on individual prompts and answers [S12][S18]; generically pitched estimation and trivia Show HNs mostly flopped [S37]. No head-to-head test found. Cheap to test                                                                                                 |
| Themed sets pitched to niche newsletters beat broad promotion              | **Unclear**                    | For: sports-themed GeoSports plus a sports newsletter [S26]. Against: the bigger jump came from broad X sharing [S27], Krillion grew through broad streamers [S10], and GeoSports' creator had a large audience [S27]                                                                  |
| Private group competition drives growth more than ads                      | **Partly supported**           | Word of mouth clearly beats ads in these cases: GeoSports $0 marketing [S27], a claimed 53% share rate and 98% of traffic not from the creator's posts [S28]. No data isolating private-group features; MapTap grew large with groups paywalled, which one reviewer calls a brake [S8] |

## 7. Gaps and conflicts

**Could not find or verify**

- Any survey of estimation-game players; BullzEye's own traffic and audience.
- Reddit (blocked in this session, not worked around): subreddit rules, player comments.
- TikTok and YouTube comments: not read.
- Similarweb (bot check, not bypassed): age and gender for Krillion and MapTap. Search snippets showed figures, which I do not cite.
- ESA 2026 booklet (PDF, not downloaded) and the YouGov Wordle PDF (did not render).
- MapTap growth triggers, early milestones and any founder interview.
- Worldle player milestones; how Sporcle makes money.
- Creator rates, newsletter sponsorship prices, cost per player for ads, Reddit ad minimum.
- Whether Estimatle's "875 players in the crowd" is all real players.
- Phone play of BullzEye past the first question; competitors at phone width.
- A daily game that stalled for lack of players with a first-hand account (the three in 4.2 closed or ended for other or unstated reasons).

**Conflicts**

- The brief, `README.md` and the build plan describe a median bonus and crowd; the live game has neither [S1][S7].
- MapTap: the site's counter read 452,712 "players so far today" on 2026-12-24 and 3,185,073 players for a monthly period [S3]; these are self-reported and the counting method is unknown. A Louisiana column snippet and older posts give very different figures and were not used.
- Krillion's 6M daily figure traces to one creator statement to Fast Company (Nov 2026) [S24][S12]; Euronews and Wikipedia repeat it, so it is one source.
- GeoSports: Sportico reports about 1,000 subscribers and roughly $47K a year [S27]; a later secondhand write-up says 1,800 subscribers and $40K a month, mostly ads [S28]. Different dates and sources; treat the later one with caution.
- HQ Trivia peak: "more than 2.3 million concurrent" [S31].

**Notes on method**

- I played BullzEye in Chrome, temporarily set aside the saved progress there and restored it afterwards. That play, and the other games, may appear in those sites' counts.
- The LinkedIn post [S25] rendered through an already signed-in browser session.

## 8. Leads for step 5

1. The missing crowd comparison is probably the biggest product gap before promotion; it is also what the pitch "beat the crowd" would need.
2. "Five daily estimation questions" alone does not separate BullzEye from Estimatle. Bully, the archery shot and the question voice are the candidates.
3. Put one question or a challenge on the share card, and on posts.
4. Guest-written question days (GeoSports' "host" tactic) give someone else a reason to share.
5. Themed days (baseball and NBA arenas, Minecraft, Pixar) are already possible from the bank; test one with a matching newsletter.
6. Fix source-line facts first: the fact is the thing people repeat.
7. Do directories first: cheap, and a baseline for referrers.
8. Set up measurement before any push, and add a one-question age/source poll.
9. Public clips spoil upcoming dates; the calendar runs to 2027-03-19, so plan clips from past days.
10. New Year habit-forming is a timing window worth weighing; no evidence gathered on it.

## 9. Sources

| #   | Link                                                                                                                                                                      | Reliability                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| S1  | https://bullzeye.gg                                                                                                                                                       | Primary, played 2026-12-24                                                                               |
| S2  | https://krillion.io                                                                                                                                                       | Primary, played                                                                                          |
| S3  | https://maptap.gg and https://maptap.gg/home                                                                                                                              | Primary; counters self-reported                                                                          |
| S4  | https://estimatle.com and https://estimatle.com/how-to-play                                                                                                               | Primary, played                                                                                          |
| S5  | https://www.faroutquiz.com                                                                                                                                                | Primary, played                                                                                          |
| S6  | https://www.magnitudle.net                                                                                                                                                | Primary, hub only                                                                                        |
| S7  | Repository: `src/domain/share.ts`, `data/scoring.json`, `data/answers.json`, `data/calendar.json`, commit `ffbdb9d`                                                       | Primary                                                                                                  |
| S8  | https://apps.apple.com/us/app/maptap-gg/id6755205355                                                                                                                      | Store listing; reviews self-selected                                                                     |
| S9  | https://techcrunch.com/2026/06/18/maptap-a-daily-geography-game-is-my-new-wordle                                                                                          | First-person review                                                                                      |
| S10 | https://en.wikipedia.org/wiki/Krillion                                                                                                                                    | Page is flagged for possible AI-written text; low to medium                                              |
| S12 | https://ca.style.yahoo.com/krillion-gen-z-favorite-trivia-140000360.html                                                                                                  | Reported feature, anecdotes; 6M from Fast Company                                                        |
| S13 | https://morningconsult.com/2022/01/20/wordle-millennials/                                                                                                                 | Survey of 2,210 US adults; old                                                                           |
| S14 | https://civicscience.com/about-10-of-u-s-adults-have-tried-playing-wordle-but-not-everyone-l-o-v-e-s-it/                                                                  | Survey; old, method thin                                                                                 |
| S15 | https://rec0ded88.com/statistics/game-genre-popularity/                                                                                                                   | Secondary blog citing ESA 2026; low to medium                                                            |
| S16 | https://www.semrush.com/website/sporcle.com/overview/                                                                                                                     | Third-party estimate                                                                                     |
| S17 | https://www.euronews.com/2026/12/05/krillion-whos-playing-the-online-trivia-game-thats-blowing-up-the-internet                                                            | News, repeats creator figure                                                                             |
| S18 | https://lufkindailynews.com/news_reuters/national/gen-z-is-puzzlemaxxing-why-young-people-are-turning-to-online-puzzles/article_94f3e602-c682-5b42-a484-299a6bc336c8.html | USA Today story, syndicated                                                                              |
| S19 | https://arxiv.org/html/2409.11112v2                                                                                                                                       | Small self-selected survey, Latvia                                                                       |
| S20 | https://www.npr.org/2026/09/05/nx-s1-5953957/daily-puzzle-games-history-geography                                                                                         | Editorial picks                                                                                          |
| S21 | https://en.wikipedia.org/wiki/Sporcle                                                                                                                                     | Medium                                                                                                   |
| S22 | https://maptap.gg/terms                                                                                                                                                   | Primary                                                                                                  |
| S23 | https://en.wikipedia.org/wiki/Wordle                                                                                                                                      | Medium                                                                                                   |
| S24 | https://www.fastcompany.com/91647974/krillion-is-hooking-gen-z-and-gen-alpha-heres-what-you-need-to-know-about-the-viral-word-game                                        | Original outlet for creator figures; only the opening was readable, so the 6M figure is as quoted by S12 |
| S25 | https://www.linkedin.com/posts/mostlyrandom_maptap-daily-geography-game-activity-7230601365759082498-Rvvt                                                                 | Creator's own post, undated ("2yr")                                                                      |
| S26 | https://fmsnewsletter.beehiiv.com/p/geosports                                                                                                                             | Creator's own account                                                                                    |
| S27 | https://www.sportico.com/business/tech/2026/geosports-trivia-game-creator-viral-wordle-1234901573/                                                                        | Trade press with creator interview                                                                       |
| S28 | https://www.profitablefounder.xyz/blog/viral-web-game                                                                                                                     | Secondhand summary of a podcast; low                                                                     |
| S29 | https://en.wikipedia.org/wiki/Worldle                                                                                                                                     | Stub; low to medium                                                                                      |
| S30 | https://www.publisher-collective.com/blog/partner-spotlight-teuteuf-games                                                                                                 | Ad partner's interview                                                                                   |
| S31 | https://techcrunch.com/2020/02/14/hq-trivia-shuts-down                                                                                                                    | News                                                                                                     |
| S32 | https://techcrunch.com/2023/04/14/spotify-is-shutting-down-heardle-the-wordle-like-music-guessing-game-it-bought-last-year/                                               | News; traffic from Similarweb                                                                            |
| S33 | https://en.wikipedia.org/wiki/Heardle                                                                                                                                     | Medium                                                                                                   |
| S34 | https://techcrunch.com/2023/07/26/rip-digits-the-new-york-times-math-game/                                                                                                | News                                                                                                     |
| S35 | https://www.fermiquestions.org                                                                                                                                            | Primary                                                                                                  |
| S36 | https://news.ycombinator.com/showhn.html                                                                                                                                  | Primary rules                                                                                            |
| S37 | https://hn.algolia.com/?tags=show_hn&query=Fermi%20game (also "daily estimation game", "daily trivia game")                                                               | Primary counts                                                                                           |
| S38 | https://help.producthunt.com/en/collections/19793093-launch-guide                                                                                                         | Primary; index page only                                                                                 |
| S39 | https://www.producthunt.com/products/fermi-chain                                                                                                                          | Primary                                                                                                  |
| S40 | https://allthedles.com/submit/                                                                                                                                            | Primary                                                                                                  |
| S41 | https://dledex.com/submit                                                                                                                                                 | Primary                                                                                                  |
| S42 | https://www.dailydle.org/submit                                                                                                                                           | Primary                                                                                                  |
| S43 | https://github.com/aukspot/dles                                                                                                                                           | Primary                                                                                                  |
| S44 | https://playlin.io/guide-to-daily-games/ and https://playlin.io/game/estimatle/                                                                                           | Primary                                                                                                  |
| S45 | https://roomescapeartist.com/2025/09/06/daily-puzzle-game-recommendations-guide/                                                                                          | Primary                                                                                                  |
| S46 | https://ads.tiktok.com/help/article/budget                                                                                                                                | Primary                                                                                                  |
