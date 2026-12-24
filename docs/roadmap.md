# Upcoming features

Features we intend to build. Neither is designed yet or in the live game. Added 2026-12-24.

| Feature                                    | Status                         | Needs a server?         |
| ------------------------------------------ | ------------------------------ | ----------------------- |
| Play against a group of friends            | Needed, not designed           | Not for a first version |
| Score against other players' average guess | Needed, scoring rule undecided | Yes                     |

The site is static today: the "API" runs in the browser, so nothing is shared between players.

## 1. Play against a group of friends

**Goal:** a few friends play the same five questions and see who did best.

**Possible stages**

1. **Challenge link.** The link carries the day and the sender's score ("Beat 412") and shows who won. No accounts or server. It is one-to-one, and a score in a link can be faked, which is acceptable among friends.
2. **Groups.** Join by link, pick a nickname, see a shared daily board and maybe a weekly total. Needs a server.

**To decide**

- Is a challenge link enough at first, or do we need a real group board?
- Are friends' scores and guesses hidden until you have played? (Suggested: yes.)
- Do groups have a size limit, and do they keep history?
- Is it only the daily, or can a group also play a custom or practice round?

## 2. Score against the average guess

**Goal:** extra points based on how your guess compares with what other players guessed.

**Which rule?** These reward different things.

| Option                                                                               | Rewards                  | Trade-off                                                              |
| ------------------------------------------------------------------------------------ | ------------------------ | ---------------------------------------------------------------------- |
| A. **Beat the average:** bonus for being closer to the answer than the typical guess | Knowing more than others | Fits the accuracy scoring                                              |
| B. **Match the average:** bonus for being close to the typical guess                 | Reading the crowd        | Can pay you for being wrong along with everyone else; a different game |
| C. **Percentile:** "closer than 64% of players", with or without points              | Ranking                  | Easy to read; needs more data to be stable                             |

**Decision: TBD.** **Suggested starting point:** A, with C shown beside it. B could work as a separate mode.

A has been built before against a simulated crowd: up to 50 bonus points per question, scaled by how much closer you were than the crowd's median. It was removed on 2026-12-22 (commit `ffbdb9d`), so that code is a starting point.

**To decide**

- Which rule, and how many points?
- Median or mean? Suggested: median, because one absurd guess can drag a mean far off.
- When is the bonus fixed? The typical guess moves through the day, so either score against it at the moment you play, or settle after the day ends.
- What shows before enough people have played? Suggested: no bonus below about 30 guesses, and no invented players.
- Does the bonus change the maximum score (500 today) and the share card?

**Needs:** a small backend that stores one guess per player per question per day, with basic abuse limits. [BUILD_PLAN.md](BUILD_PLAN.md) section 12 sketches one.

## Shared groundwork

Group boards and the average bonus need the same backend, so design them together.

[The marketing strategy](marketing/strategy.md) puts the challenge link in "Must do" and real comparison after its first growth gate. Change that order there if these two should come sooner.
