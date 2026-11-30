# Security policy and threat model

blockquilt renders UI from LLM output. LLM output can be steered by anyone who gets text in front of the model (prompt injection), so blockquilt treats every payload as hostile. This document states what blockquilt guarantees, what it doesn't, and how to report a vulnerability.

## Reporting a vulnerability

Please **do not open a public issue** for security problems.

Report privately through GitHub: **Security → Report a vulnerability** on [AliRazaSaqib/blockquilt](https://github.com/AliRazaSaqib/blockquilt/security/advisories/new). Include a payload that reproduces the issue if you can.

You can expect an acknowledgement within 72 hours, an assessment within 7 days, and a fix plus a published advisory for confirmed issues. Credit is given unless you ask otherwise.

### Supported versions

| Version | Supported |
| ------- | --------- |
| 0.1.x   | ✅        |

## Threat model

### Assets

- The host page's **integrity** (no script execution, no DOM injection, no restyling of the app's own UI)
- The user's **session and data** (cookies, tokens, form contents)
- The host app's **actions** (anything with side effects)
- The browser's **availability** (no freezing or crashing the tab)

### Attacker

Anyone who can influence model output: through user prompts, retrieved documents, web pages, emails, tool results or poisoned training data. We assume the attacker controls the **entire** JSON payload, byte for byte.

### Guarantees

With the built-in blocks and an unmodified renderer, a hostile payload **cannot**:

| Threat                                 | Mitigation                                                                                                                                                                                                 |
| -------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Execute JavaScript                     | All strings are React text nodes. No `dangerouslySetInnerHTML`, `innerHTML`, `eval` or `new Function` (lint-enforced).                                                                                     |
| Inject HTML, iframes, images or styles | No HTML parsing exists. Only registered block types render; unknown props are stripped.                                                                                                                    |
| Create `javascript:` / `data:` links   | Links must be absolute `http:`, `https:` or `mailto:` with no whitespace, control characters or credentials.                                                                                               |
| Attach event handlers                  | Props such as `onClick` are stripped by the schemas; components never spread input onto DOM elements.                                                                                                      |
| Restyle or overlay the host UI         | The model can't set `className` or `style`. Blocks render in normal document flow.                                                                                                                         |
| Pollute prototypes                     | `__proto__`, `constructor` and `prototype` keys are removed; copies use `Object.defineProperty`.                                                                                                           |
| Freeze the tab                         | Caps on input size (512 KB), JSON depth (64), value count (50,000), block depth (5), block count (200), every string and every array. All walkers are iterative. The inline markdown regex is linear time. |
| Spoof text direction                   | Bidi override/isolate and control characters are stripped.                                                                                                                                                 |
| Trigger side effects                   | Buttons and forms only emit `{ actionId, payload }` to the host. The host decides what, if anything, happens.                                                                                              |
| Make network requests                  | The library makes none. No images, fonts or embeds are loaded from model-provided URLs.                                                                                                                    |
| Crash the whole response               | Each block is validated separately and wrapped in an error boundary.                                                                                                                                       |

These guarantees are tested with hostile payloads and a seeded fuzzer (`packages/blockquilt/test/security.test.tsx`) that checks DOM invariants after every render.

### Known limits

blockquilt is one layer of defense, not all of them:

- **Misleading text.** A prompt-injected model can still _say_ false, manipulative or offensive things in plain text ("Your account is suspended, contact support at …"). blockquilt can't judge truth.
- **Allowed links can still be malicious.** An `https://` URL may point to a phishing site. Consider showing link domains, or restricting domains with a custom `text` component.
- **Action payloads are untrusted.** A model can name any `actionId` and put any (size-capped) values in payloads, including data it saw earlier in the conversation. Allow-list action ids, validate payloads, and confirm destructive actions in your own UI.
- **Form validation is client-side and model-defined.** Re-validate submitted values on your server.
- **Custom blocks and component overrides are your code.** The guarantees above apply to built-in blocks. Keep custom schemas strict, render strings as text, and route URLs through `sanitizeUrl`.
- **Cost and rate limits.** blockquilt limits rendering work, not model spend. Protect your model endpoint.
- **Supply chain.** blockquilt's only runtime dependencies are React and Zod (peer dependencies). Releases are published from CI with npm provenance.

See [docs/security.md](./docs/security.md) for implementation details and integration guidance.
