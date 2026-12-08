---
name: quick-issue
description: "Use when the user asks to submit, log or create a quick issue. Files a GitHub issue using the user's own words, like a brain dump, to be shaped later."
---

# Quick Issue

The user wants to log something fast without spending time shaping it. The issue can be shaped later.

## Body

- Use the user's own wording directly.
- Only fix simple grammar, spelling and punctuation.
- Don't add flourishes, extra information, headings, sections or your own analysis.
- Keep any examples, links or data the user pasted exactly as they gave them.

## Title

- Write a short, plain title from the user's words.

## Label

- Add a label only if it obviously fits (for example `bug`) and already exists in the repo (`gh label list`). Don't create labels.

## Missing information

- If the bare minimum needed to reproduce or understand the issue is missing (for example, which item, page or command it's about), ask the user for it before creating the issue.
- Otherwise, don't ask questions. Just create it.

## Creating it

- Write the body to a file in the scratchpad and run `gh issue create --title "..." --body-file <file>` (plus `--label` if one applies).
- Reply with the issue link, the title and the body, so the user can see exactly what was filed.
