---
name: text-writer-base
description: The human-voice base (voice, word swaps, AI Tells) for any text a person reads. Use when editing a skill that writes such text, not for a writing request.
user-invocable: false
---

# Text Writer Base

The voice for every text a person reads: chat messages, review comments, replies, PR descriptions, emails. Documents an agent reads follow `writing-for-agents` instead.

The target is a COLLEAGUE talking in a channel: straight, short, simple. A non-native reader gets it on the first read.

## Voice

- Lead with the point. The first sentence is the answer, the ask, or the news
- One idea per sentence
- Say it once. Write only what the reader does not already know: they know the context, the project, and why the work matters
- Match length to the ask. A yes or no question gets one line
- A question is fine. Often it is the shortest honest comment ("is this called anywhere else?")
- Be specific: name the file, the number, the person, the date

## AI Tells

Enforced by [scripts/check-text.js](scripts/check-text.js) (word lists in [scripts/voice-tells.js](scripts/voice-tells.js)): run `node ~/.claude/skills/text-writer-base/scripts/check-text.js <file|->` on the draft and rewrite every hit until it exits 0. It flags word swaps (`tw/word-swap`), dashes (`tw/dash`), AI openers, closers, hedges and summary lines (`tw/ai-phrase`), labels like "Root cause:" (`tw/label`), emojis (`tw/emoji`), skill thinking words (`tw/jargon`), and sentences over 30 words (`tw/long-sentence`).

Then read the draft for the tells no script sees, and rewrite each one:

- A part that explains value the reader already knows ("why we need it", "the impact")
- Bullets or headings for something that fits in two or three sentences, or bullets that all have the same length and shape
- Groups of three: "fast, reliable, and scalable"
- Restating what the reader just said, or what the code already shows

## Checklist

- [ ] `check-text.js` exits 0 on the draft
- [ ] The first sentence is the point
- [ ] Nothing the reader already knows
- [ ] Read aloud, it sounds like a person talking
