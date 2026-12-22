"""Synthetic reference only: independent uniform normalized answer and guess."""
import math, random, statistics
rng=random.Random(42)
pairs=[(rng.random(),rng.random()) for _ in range(200000)]
for h in (.10,.15,.20,.25,.30):
    scores=[math.floor(100*2**(-abs(a-g)/h)+.5) for a,g in pairs]
    bands=[(90,100),(80,89),(50,79),(20,49),(10,19),(0,9)]
    print(h, 'mean',round(statistics.mean(scores),2),'median',statistics.median(scores), 'rings %',[round(100*sum(l<=s<=u for s in scores)/len(scores),2) for l,u in bands])
