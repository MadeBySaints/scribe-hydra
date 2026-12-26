# Workspace, data and text tools

Snapshot notes through 2026-12-24; verify current code and dates. Read only relevant headings. See [entry wiki](../wiki.md).

## Persistence and data model

### Storage

| | |
| --- | --- |
| Keys | `scribehydra.v1` (workspace), `scribehydra.history.v1` (undo/redo) |
| Backend | `localStorage` (synchronous, ~5–10 MB) |
| Written by | `src/lib/store.tsx`, one `useEffect` on `[notes, settings]` and one on `[history]` |
| Read once | `loadState()` / `loadHistory()` during `StoreProvider` initialization |
| Value | `{ "notes": Note[], "settings": Settings }`; history is `Record<noteId, { past: Snapshot[], future: Snapshot[] }>` |

The persistence effect also runs on first mount, so the seed workspace and defaults are written immediately. A failed
write (quota, blocked storage) sets `storageError`, which the workspace shows as a banner with an export button — notes
keep working in memory, but the user is told before they close the app.

### Schema (`src/lib/types.ts`)

```ts
type NoteKind = "note" | "meeting";
type Tone = "neutral" | "formal" | "casual" | "very-casual";

interface Note {
  id: string;          // "note-…" (seed ids: note-welcome, note-meeting-demo, note-packing)
  title: string;
  body: string;
  kind: NoteKind;
  createdAt: number;        // epoch ms
  updatedAt: number;        // epoch ms; bumped on every updateNote
  durationSec: number;      // accumulated recorded seconds
  tags: string[];           // lower-cased, de-duplicated, 12 max
  pinned: boolean;          // pinned notes group above the date buckets
  deletedAt: number | null; // soft delete; null means live
  speakerNames: string[];   // 0–3 entries; empty entries fall back to "Speaker N"
}

interface DictionaryEntry {
  id: string;          // "dict-…"
  spoken: string;
  written: string;
  enabled: boolean;
}

interface Snippet {
  id: string;          // "snip-…"
  trigger: string;
  expansion: string;
}

interface Settings {
  language: string;    // BCP-47-ish code from languages.ts, e.g. "en-US"
  tone: Tone;
  autoClean: boolean;
  holdToDictate: boolean;
  dictationShortcut: string; // in-app dictate chord, e.g. "Ctrl+Space"
  dictionary: DictionaryEntry[];
  snippets: Snippet[];
}
```

Example persisted document:

```json
{
  "notes": [
    {
      "id": "note-x1",
      "title": "Launch plan",
      "body": "1. Review the draft\n2. Add the budget numbers",
      "kind": "note",
      "createdAt": 1796000000000,
      "updatedAt": 1796000000000,
      "durationSec": 18,
      "tags": ["launch"],
      "pinned": true,
      "deletedAt": null,
      "speakerNames": []
    }
  ],
  "settings": {
    "language": "en-US",
    "tone": "neutral",
    "autoClean": true,
    "holdToDictate": true,
    "dictationShortcut": "Ctrl+Space",
    "dictionary": [
      { "id": "dict-1", "spoken": "scribe hydra", "written": "ScribeHydra", "enabled": true }
    ],
    "snippets": []
  }
}
```

### Defaults (`defaultSettings` in `store.tsx`)

| Setting | Default |
| --- | --- |
| `language` | `"en-US"` |
| `tone` | `"neutral"` |
| `autoClean` | `true` |
| `holdToDictate` | `true` |
| `dictationShortcut` | `"Ctrl+Space"` |
| `dictionary` | "scribe hydra" → "ScribeHydra"; "board hydra" → "BoardHydra" |
| `snippets` | "my signature" → `Thanks,\nYour name` |

### Loading and merging

`loadState()`:

1. Reads `scribehydra.v1`.
2. If parsing succeeds, `notes` is an array (empty is allowed) and `settings` exists → migrates every note through
   `migrateNote()` and uses `{ ...defaultSettings, ...parsed.settings }`.
3. Otherwise returns `seedNotes()` + `defaultSettings`.

`migrateNote()` fills `tags: []`, `pinned: false`, `deletedAt: null` and `speakerNames: []` for notes written before
those fields existed, and drops entries without an id. An empty workspace is a legitimate saved state, so the seeds are
not restored over a deliberately emptied list.

The merge is shallow: persisted `dictionary`/`snippets` arrays replace the defaults wholesale, and any new top-level
setting missing from storage falls back to the default.

### Where the data physically is

- **Browser dev** — local storage for `http://127.0.0.1:5173` in the browser profile used by the preview.
- **Packaged app** — Electron user data: `%APPDATA%\ScribeHydra\` (Chromium's Local Storage LevelDB). The portable exe
  unpacks into a temp folder, but user data still goes to `%APPDATA%\ScribeHydra`.
- **`activeId` is not persisted.** On launch it is `null`, which resolves to `notes[0]` (the most recently created note
  is prepended, so the first note is the newest). The welcome note is first only in a fresh workspace.
- **Deleting `%APPDATA%\ScribeHydra`** resets notes, settings, history and the cached speech model.
- Browser and desktop storage are separate origins (`http://…` vs `file://`); notes do not transfer between them.

### Schema changes

- Adding an optional field: add it to `types.ts`, add a default in `defaultSettings` (for settings) or when constructing
  notes, and merge safely.
- Breaking change: bump the key to `scribehydra.v2`, read/migrate `v1`, write `v2`, then remove the old key. Update the
  docs in the same change.
- Never store audio or model blobs in `localStorage`.

## Notes lifecycle

- `createNote(kind, templateId?)` creates `Untitled note` / `Untitled meeting` (or a meeting template), prepends it,
  selects it.
- `updateNote(id, patch)` merges the patch and bumps `updatedAt`.
- `deleteNote(id)` is a **soft delete**: sets `deletedAt`, clears `pinned`, keeps the note selected so the editor can
  show Restore / Delete forever. `restoreNote` clears `deletedAt` and selects it; `purgeNote` removes it and drops its
  undo history; `emptyTrash` removes every soft-deleted note at once.
- Sidebar view (All / Meetings / Pinned / Trash), tag filter, sort (recent, created, title) and case-insensitive
  search over title, body and tags. Search rows show the body window around the first match.
- Pinned notes group above the date buckets; date groups use `groupLabel` (Today, Yesterday, This week, else
  "Month Year").
- Editor auto-sizes the textarea to content (min 340 px).
- Meeting notes prefix each dictation with the chosen speaker: the custom name from `speakerNames`, else `Speaker N`.
  Renaming a speaker rewrites the matching `Name:` lines already in the body. A clock button inserts `[m:ss]` at the
  caret. Empty meeting notes offer three templates (`src/lib/templates.ts`).
- Untitled notes are auto-titled from the first committed text (`titleFromText`, first 7 words).
- `durationSec` grows by each dictation commit's recorded seconds (excluding transcription time).
- Deleting no longer asks for confirmation: the trash plus the toast's Undo action is the safety net. Deleting for good
  from the trash still asks.
- Per-note Markdown export uses a Blob download; copy uses `navigator.clipboard`.
- Undo/redo snapshots (`pushHistory`, `undoNote`, `redoNote`, `restoreHistory`) are kept per note in the store,
  `HISTORY_LIMIT = 12` deep, persisted under `scribehydra.history.v1`, so they survive a reload. Only tools panel
  changes push snapshots; ordinary typing keeps the textarea's native undo.
- `exportWorkspace()` returns the backup JSON; `importWorkspace(raw)` merges by note id (backup wins for the ids it
  holds, newer local notes are kept) and reports a one-line result. Backups do not include undo history.

## Workspace cleanup engine (`src/lib/cleanup.ts`)

`cleanTranscript(input, options)` is deterministic and dependency-free. Options default to all enabled except
`dictionary`/`snippets` (arrays) and `tone` (`neutral`).

Order of operations:

1. **Spoken punctuation** — "new paragraph", "new line", "question mark", "exclamation mark/point", "full stop",
   "semicolon", "colon", "comma", "open/close quote", "open/close paren", and a guarded "period".
2. **Self-corrections** — up to 6 passes over `actually | scratch that | no wait | make that | i mean`. Rewinds to the
   last clause boundary, drops the corrected tail, keeps values (numbers, times, ordinals) when the heuristic says the
   marker is clarifying rather than replacing.
3. **Fillers** — counts first (for the impact toast), then removes `um/uh/er/hmm/mhm`, `you know`, `I mean`,
   `basically`, `honestly`, `like,`.
4. **Numbered lists** — finds a sequential run of `first/second/third/…` or `number one…`; needs 2+ items; emits
   `1. …` lines after an intro paragraph.
5. **Dictionary** — whole-word, case-insensitive spoken → written replacement, enabled entries only.
6. **Snippets** — whole-word, case-insensitive trigger → expansion.
7. **Whitespace** — collapse spaces/tabs, trim around newlines, fix spacing before/after punctuation.
8. **Punctuation/capitalization** — capitalize sentence starts and standalone "i", ensure a final `.` unless the text
   ends in punctuation/quote.
9. **Tone** — `formal` expands contractions and turns `!` into `.`; `very-casual` lowercases sentence starts; `casual`
   and `neutral` are no-ops at this stage.

`CleanupImpact` counts `fillers | corrections | punctuation | lists | dictionary | snippets`; `describeImpact()` turns
them into the "3 fillers, 1 correction" strings used in toasts. `formatDuration()` produces `m:ss`.

The editor uses cleanup only when `settings.autoClean` is true; otherwise it inserts the raw transcript. The tools
drawer's "Preview clean up" button runs the same pipeline on the selection, or the whole body when nothing is selected,
and shows the change before it is written.

## Summaries, actions, decisions (`src/lib/summarize.ts`)

- `splitSentences` splits after `.!?` before a capital/digit/quote and drops sentences with ≤2 words.
- `summarize(text, 3)` scores sentences by non-stopword term frequency normalized by length and returns the top 3 **in
  original order**.
- `extractActions` keeps sentences matching commitment/action verbs (`will`, `need(s) to`, `should`, `send`, `review`,
  `by Friday`, …), strips leading discourse markers, dedupes, max 6.
- `extractDecisions` keeps sentences with `decided | agreed | approved | signed off | chose | settled on`, max 4.
- `titleFromText` strips leading fillers, takes the first sentence, keeps 7 words, title-cases the first character.

This is extractive and English-stopword based; non-English notes still work for splitting but score less well. No model
or API is involved.

## Command mode, recipes, readability (`src/lib/commands.ts`)

`runCommand(input, text, settings)` matches the first keyword group, in this order:

| Keywords | Result |
| --- | --- |
| bullet, list, bullets | Split into sentences/lines → `- item` lines |
| short, tighten, trim, concise, condense | Phrase substitutions, remove intensifiers, collapse spaces |
| formal, professional, polish | Expand contractions, remove exclamation marks |
| casual, friendlier, relaxed | Contract "do not"/"cannot" |
| summary, summarize, summarise, short version, recap | Top 3 key sentences |
| action, todo, to-do, next steps, tasks | Action items as bullets (or "No action items found") |
| decision, decided | Decisions as bullets (or "No decisions found") |
| title, name this, headline | Suggested title text |
| uppercase, all caps | Uppercase |
| lowercase | Lowercase |
| clean, fix, grammar, punctuation, tidy | Full cleanup with dictionary/snippets/tone |

`InsightsPanel` runs it against the textarea selection when there is one, otherwise the whole body (the scope badge at
the top of the drawer says which, and "Use whole note" collapses the selection). Nothing is written straight away: the
result is staged as a `PendingChange` holding the body it was computed from, the targeted range and the new text. The
preview card renders `diffSnippet(before, after)` — a word-level LCS diff with eight words of context, capped at 400
tokens per side and replaced by a word count above 1200 preview words — with `del`/`ins` styling, then **Apply** and
**Discard**. Apply re-checks that `note.body` still equals the snapshot and otherwise refuses, so a preview can never be
applied to text it was not computed from.

Every applied change pushes `{ body, label }` onto a `Record<noteId, Snapshot[]>` (up to `HISTORY_LIMIT` = 12 per
note, newest first); the History card restores any snapshot and drops it and the newer ones. The stack is keyed by
note, so switching notes and coming back keeps the history, while staged edits, insight results and the command input
reset on the switch (`note.id` effect). Undo is a plain body restore, not a reverse diff.

### Recipes (`runRecipe`)

Two one-click chains over the same scope and the same staged preview:

- **Tidy draft** — full `cleanTranscript` (dictionary, snippets, tone), then `shorten` phrase substitutions; the toast
  detail is the cleanup impact.
- **Meeting minutes** — full `cleanTranscript`, then a plain-text block: `Meeting minutes`, then `Summary` (top 3
  sentences), `Decisions` and `Action items`, each with a `- Nothing found.` fallback. It is extractive, so a note
  without decision/action cues gets the fallbacks.

### Readability (`src/lib/readability.ts`)

`readabilityStats(text, recordedSeconds)` returns `words`, `sentences`, `averageSentenceWords`,
`longestSentenceWords`, `readingSeconds` (200 wpm), `pace` (words per minute over `note.durationSec`, hidden below 5 s
of recording) and `fillers` (reuses `countFillers` from `cleanup.ts`). It is deterministic, synchronous and runs on
every keystroke; there is no model involved.

## Styling and design system

Everything is in `src/styles.css` (no CSS modules/Tailwind).

| Token | Value |
| --- | --- |
| `--bg` | `#0d0b14` |
| `--gold` | `#f2c35b` |
| `--violet` | `#c69bff` |
| `--cyan` | `#5ee0ff` |

- Display face: Cinzel (headings/wordmark). Body: Inter. Loaded in `index.html`.
- Core surfaces: `.landing`, `.app`, `.app-top`, `.sidebar`, `.editor-wrap`, `.editor`, `.dictation-dock`,
  `.insights`, `.modal`, `.ad-card`.
- State classes: `.mic-btn.listening`, `.mic-btn.working`, `.note-item.active`, `.switch.on`, `.tone-option.active`,
  `.drawer-scrim`, `.toast`.
- Responsive rules: `.menu-only` and `.tools-toggle` split the mobile drawers; the sidebar is static between ~861 and
  ~1180 px, with a scrim only when a drawer is actually open.
- Reuse existing variables/classes; avoid introducing a second visual language.
- The tray windows repeat the tokens in `src/settings/settings.css` and `src/pill/pill.css` because they load without
  the full app stylesheet.

## UI anatomy

- **Top bar** — menu (mobile), brand (→ landing), current note title, "Free forever" chip, tools toggle (mobile),
  settings.
- **Sidebar** — New note, New meeting, search, grouped note list, BoardHydra ad pinned at the bottom.
- **Editor** — kind/date/word/duration meta, speaker picker (meetings), title input, body textarea, copy/download/delete,
  "Saved on this device" footer.
- **Dictation dock** — mic, status/wave/timer, interim or model progress, language select, sample link.
- **Tools drawer** — scope badge, staged diff preview with Apply/Discard, clean up, transcript insights, recipes,
  command mode, per-note undo history, readability, note stats, settings link.
- **Dictation settings (tray)** — a sticky tab bar (Shortcuts, Speech, Cleanup, Output) over the cards: dictation,
  quick-note and command chords; Whisper model, Speech engine (Automatic / Graphics card / CPU only) and microphone;
  LLM cleanup, dictionary/snippets, app matching and vocabulary; insertion, recent transcripts and startup. Only the
  active tab renders; the save bar stays pinned below.
- **Landing** — hero, dictation, cleanup demo, personalization, notetaker, command mode, privacy, free pricing, FAQ,
  footer.

Automation selectors are listed in [testing.md](testing.md#automation-selectors).
