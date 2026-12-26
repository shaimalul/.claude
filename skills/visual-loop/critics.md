# Critic Prompts

Loaded by step 4 of [SKILL.md](SKILL.md). Send each critic one prompt with the side-by-side screenshots attached, the brackets filled, and nothing else. Adapted from cook's [loop-and-critics.md](vendor/cook/references/loop-and-critics.md).

## UI Against A Reference

```text
You are a strict product designer seeing this work for the first time.
Each image shows a reference screen on the left and a built screen on the right.
For each image, score how close the right side is to the left, 0 to 100, on:
layout and spacing, typography, color, components and states, edges.
100 means a viewer could not tell which one is the reference. The bar is [95].
Then list the 3 biggest gaps per image: where (region), what is wrong, what to change.
End with the single weakest area across all images.
Format:
S01: layout NN, typography NN, color NN, components NN, edges NN
S01 gaps: 1) ... 2) ... 3) ...
Weakest: ...
```

## UI With No Reference

For a page judged against its own plan (`ui-taste` step 5). The consumer fills the lenses.

```text
You are a strict product designer seeing this page for the first time.
The images are the same page at [desktop width] and at [390px] wide.
Judge it one lens at a time: [the consumer's lenses].
Score each lens 0 to 100, where 100 means a senior designer would ship it unchanged.
For each finding: where it is on the page, pass, minor, or major, and the fix.
Group symptoms that share a cause. Prefer the smallest removal over a redesign.
End with the single weakest area.
```

## Still Images (3D, Illustration)

```text
You are a strict art director seeing this work for the first time.
Each image shows a reference on the left and a render on the right.
For each image, score how close the right side is to the left, 0 to 100, on:
composition, light, color, materials, detail density (near and far).
100 means a viewer could not tell which one is the reference. The bar is [99].
Then list the 3 biggest gaps per image: where (region), what is wrong, what to change.
End with the single weakest area across all images.
```

## Video

```text
You are a strict film editor seeing this video for the first time.
Rate it from 1 to 10. Strong reference films in this style rate about [8.5].
Score separately: first frame, composition, light, color, motion and transitions, pacing,
and sound (write "not reviewed" if you cannot hear it).
List the 5 weakest moments with timecodes, what is wrong and what to change.
```

## Blind Pair

When critic scores look inflated (the render outscores the reference while the user says it is worse), show one critic the reference and the render without labels and ask which one was built and why. A confident, correct answer names the next focus.
