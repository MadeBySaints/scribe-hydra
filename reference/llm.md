# LLM cleanup and AI edits

Snapshot notes through 2026-12-24; verify current code and dates. Read only relevant headings. See [entry wiki](../wiki.md).

All LLM calls are opt-in, use the user's own key (or local Ollama), run from the main process
(`electron/dictation/llm.cjs`) and never drop the transcript or selection on failure.

## System-wide cleanup

- `cleanText({ text, config, signal })` returns `{ text, provider, warning? }`. Provider problems never drop the
  transcript. `testProvider` returns `{ ok, detail }` for the settings panel.
- Prompt: a system message with cleanup rules (fillers, punctuation, casing, self-corrections, "no commentary", and an
  explicit warning that the text may be inserted mid-sentence) plus the user's optional extra instructions. The user
  turn wraps the text in `<dictation>…</dictation>` and lists vocabulary to preserve.
- Output post-processing strips code fences, wrapping quotes and a leading `Cleaned text:` label.
- Requests use `AbortSignal.timeout(30000)` plus an optional controller signal for Esc.
- `appHint()` appends one line telling the model where the text is going ("inserted into Outlook (email)") so casing and
  register fit the app.
- The deterministic fallback (`electron/dictation/cleanup.cjs`) runs before the LLM pass and whenever the LLM pass is
  off or fails: time self-corrections ("5pm, actually 6pm" → "6pm"), filler removal
  (`um/uh/er/hmm/mhm/ah/mm`, "you know", "I mean", "sort of", "kind of"), repeated-word collapse, whitespace repair and
  vocabulary protection. It deliberately does not capitalise or add punctuation.

## Command-mode rewrite

- `rewriteSelection({ instruction, selection, config, signal, app })` is the command-mode sibling: a stricter system
  prompt ("return only the replacement text, invent nothing") over the same provider plumbing. It returns
  `{ ok, text }` or `{ ok: false, detail }`; the caller keeps the selection untouched on failure.

## Workspace AI edits

- The workspace tools panel calls the same two functions through `workspace:llm:edit` (`cleanText` when the instruction
  is empty, `rewriteSelection` otherwise). The handler treats the click as consent, so the dictation-only
  `cleanup.enabled` flag is overridden for that request; the provider still has to be configured.
- `workspace:llm:status` returns only `{ provider, label, configured, keyPresent, model, enabled }`. The key stays in the
  main process; the renderer never receives it.
- The result is staged as a diff like every other tool change and only written on Apply.

## Providers

| Provider | Request | Parse |
| --- | --- | --- |
| openai | `POST https://api.openai.com/v1/chat/completions`, `Authorization: Bearer` | `choices[0].message.content` |
| anthropic | `POST https://api.anthropic.com/v1/messages`, `x-api-key`, `anthropic-version: 2023-06-01` | first `content[].type === "text"` |
| gemini | `POST …/v1beta/models/<model>:generateContent?key=…` | `candidates[0].content.parts[].text` |
| ollama | `POST <base>/api/chat`, `stream: false` | `message.content`; Test Connection uses `GET /api/tags` |
| custom | `POST <base>/chat/completions` | like OpenAI; key optional |

Default models: OpenAI `gpt-4o-mini`, Anthropic `claude-sonnet-4-20250514`, Gemini `gemini-flash-lite-latest`,
Ollama `llama3.2`. API keys are stored encrypted (`safe:<base64>` via Electron `safeStorage`/DPAPI) in
`%APPDATA%\ScribeHydra\config.json`; the settings panel's Test Connection runs against the unsaved draft. See
[dictation.md](dictation.md) for the config schema and [workspace.md](workspace.md) for the staged Apply flow.
