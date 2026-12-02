---
"blockquilt": minor
---

Four new blocks:

- **`code`**: source code shown as plain text with a copy button. Never executed or highlighted.
- **`image`**: an https image with required alt text. Images only load from hosts listed in the new `<BlockQuilt imageHosts>` prop (patterns like `"*.example.com"`, or a function). Other hosts show the alt text instead, so a prompt-injected model can't leak data through image URLs.
- **`progress`**: labelled progress bars toward goals, as accessible `role="progressbar"` elements.
- **`keyvalue`**: labelled facts (order details, specs, profiles) as a description list.

All four are in the system prompt, the JSON Schema and the docs.
