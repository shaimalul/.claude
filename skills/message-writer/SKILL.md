---
name: message-writer
description: Write any text the user sends as himself so it sounds human, short, and simple. Use whenever the user asks to write, draft, answer, reply to, or reword a Slack message, a thread reply, a PR or Jira comment, or an email, even when he does not name this skill.
argument-hint: "[what to say, and where]"
---

# Message Writer

Extends: `text-writer-base` - the voice and AI Tells live there. This file adds the steps and what each channel needs.

Enforced by [scripts/check-message.js](scripts/check-message.js): the sentence cap per channel (`mw/length`), one sentence per line in plain-text channels (`mw/sentence-per-line`), no raw markdown where it shows as text (`mw/markdown`), the right bullet for the channel (`mw/bullet`), no he or she the user did not write (`mw/guessed-gender`), and every `text-writer-base` check.

## Workflow

1. Name the channel and the reader from the arguments. If the channel is not clear, pick the closest row in Channel Shape. Done when you can name both
2. Load `text-writer-base`
3. Write the draft in the Channel Shape for that channel, following its Voice section. Break the line after each sentence and leave a blank line between paragraphs: the reader sees every line break. A link is the bare URL. A list of three or more items starts each line with `•` (`-` on GitHub); ordered steps use `1.`
4. Pipe the draft into `node ~/.claude/skills/message-writer/scripts/check-message.js --channel=<slack|thread|pr-comment|pr-reply|jira|email> -`. Rewrite every hit, then read it for the AI Tells the script cannot see. Last, compare it with the request fact by fact: every date, deadline, condition, name, and number still says the same thing ("nobody merges until Monday" stays Monday, not "until the fix is done"). Done when it exits 0 and both reads find nothing
5. Return only the message in a `text` block, ready to copy. No intro line, no notes after it

## Channel Shape

The sentence caps live in the script. The tone is yours to judge:

| Channel            | Shape                                                                                  |
| ------------------ | -------------------------------------------------------------------------------------- |
| Slack message      | Casual, one or two small paragraphs. Tag a person only if the user named them          |
| Slack thread reply | Answer first. Lowercase start is fine                                                  |
| PR review comment  | Often a question. Review findings follow `review-base` Comment Style Guidelines        |
| PR thread reply    | Say what you did or why not                                                            |
| Jira comment       | What happened, what is next                                                            |
| Email              | A one-word greeting, then the body, then the user's first name                         |

## Overrides

- Rewriting the user's own text: keep his facts and meaning, change only the voice

## Checklist

- [ ] Channel and reader named
- [ ] `check-message.js` exits 0 for that channel
- [ ] `text-writer-base` Checklist passes
- [ ] Every fact in the request is in the message, unchanged
- [ ] Output is the message alone
