# Normative scoring specification

For finite bounds L < U and value x within bounds:
- Linear: p(x) = (x-L)/(U-L); inverse L+p(U-L).
- Log: require L > 0; p(x) = (ln(x)-ln(L))/(ln(U)-ln(L)); inverse exp(ln(L)+p*(ln(U)-ln(L))).
- Five sections: major ticks at p = 0,.2,.4,.6,.8,1. Use inverse transform for tick values. Format labels with sufficient precision and units; avoid duplicate or misleading labels. Prefer author-reviewed bounds for attractive labels. Never move a tick away from its true position to make its label round.
- Validate finite values, ordered bounds, positive log values and answer inside bounds. Reject invalid submissions; UI may clamp pointer positions to [0,1] before converting. Do not silently clamp invalid API answers or guesses. Preserve accessible keyboard and numeric entry if present.
- d = abs(p(guess)-p(answer)); h = 0.20 initially, configurable finite positive fraction <= 1.
- raw = 100 * 2^(-d/h); score = floor(raw+0.5), clamped to [0,100]. Use integer score consistently for rings, shares and displayed score. Near-exact guesses can round to 100; distinguish exactness separately if needed. At maximum miss default score is 3, not 0. Do not invent a zero floor or special timeout score; preserve existing timeout semantics.

| Integer score | Ring | Share |
|---|---|---|
|90–100|Gold|Green|
|80–89|Red|Green|
|50–79|Light blue|Yellow|
|20–49|Navy|Orange|
|10–19|White|Red|
|0–9|Miss|Red|

Target radius should be piecewise monotonic within the existing physical ring boundaries. Use score 100 at center, and lower scores farther away. Ensure integer threshold endpoints stay inside their assigned ring; use a small inset if necessary. Do not assume equal physical ring widths. Misses should follow existing off-target behavior. Preserve arrow direction and visual effects.

## Calibration and fairness
Normalization equalizes score for equal visual error, not real-world error or knowledge difficulty. Narrower ranges give stronger hints. Random uniform positions and random uniform numeric values are different for log scales. Simulate both when useful and include fixed answer position, midpoint strategy and edge bias. Synthetic baseline assumes independent uniform positions; actual authored answers are not necessarily uniform. Do not use a fixed center as answer placement. Avoid generating ranges by a predictable answer-centered formula. Keep daily presentation deterministic and stable across clients.

## Data and compatibility
Suggested new version identifier normalized-v2 (adapt to existing conventions). Persist scoring version, relevant ruler bounds/scale and configuration version or immutable reference where necessary for reproducibility. Legacy receipts must retain original scores. Version comparisons/leaderboards or explicitly separate eras. Preserve existing effective ranges first; migration must be reviewable and reversible. New authored questions can specify min/max/scale directly. Timer remains separate from accuracy.
