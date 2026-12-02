---
"blockquilt": minor
---

New helpers that feed the generated UI back into the conversation:

- `toModelMessage(action)` describes a button click or form submit in plain words, ready to send to the model as the next user message.
- `formatIssuesForModel(error | errors)` turns validation errors into a short correction request for a validate-and-retry loop.

`BlockQuiltAction` has a new optional `label`: the button's text, or the form's title.
