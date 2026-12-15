/**
 * Shortcut helpers for the workspace.
 *
 * The system-wide hotkey lives in config.json and is parsed by
 * electron/dictation/keys.cjs. This module is its renderer-side counterpart:
 * it turns a stored accelerator such as "Ctrl+Space" into a keydown match and
 * lets the settings modal record a new one from the keyboard.
 */

export type ShortcutModifier = "ctrl" | "alt" | "shift" | "meta";

export interface ShortcutParts {
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  meta: boolean;
  key: string;
}

export const DEFAULT_DICTATION_SHORTCUT = "Ctrl+Space";

const MODIFIER_ALIASES: Record<string, ShortcutModifier> = {
  ctrl: "ctrl",
  control: "ctrl",
  alt: "alt",
  option: "alt",
  shift: "shift",
  win: "meta",
  windows: "meta",
  super: "meta",
  meta: "meta",
  cmd: "meta",
  command: "meta",
};

const MODIFIER_ORDER: ShortcutModifier[] = ["ctrl", "alt", "shift", "meta"];
const MODIFIER_LABELS: Record<ShortcutModifier, string> = { ctrl: "Ctrl", alt: "Alt", shift: "Shift", meta: "Win" };

const NAMED_CODES: Record<string, string> = {
  Space: "Space",
  Tab: "Tab",
  Enter: "Enter",
  NumpadEnter: "Enter",
  Backspace: "Backspace",
  Escape: "Escape",
  Delete: "Delete",
  Insert: "Insert",
  Home: "Home",
  End: "End",
  PageUp: "PageUp",
  PageDown: "PageDown",
  ArrowUp: "ArrowUp",
  ArrowDown: "ArrowDown",
  ArrowLeft: "ArrowLeft",
  ArrowRight: "ArrowRight",
  CapsLock: "CapsLock",
  ScrollLock: "ScrollLock",
  Pause: "Pause",
  NumLock: "NumLock",
  Backquote: "Backquote",
  Minus: "Minus",
  Equal: "Equal",
  BracketLeft: "BracketLeft",
  BracketRight: "BracketRight",
  Backslash: "Backslash",
  Semicolon: "Semicolon",
  Quote: "Quote",
  Comma: "Comma",
  Period: "Period",
  Slash: "Slash",
  NumpadMultiply: "NumMultiply",
  NumpadAdd: "NumAdd",
  NumpadSubtract: "NumSubtract",
  NumpadDecimal: "NumDecimal",
  NumpadDivide: "NumDivide",
};

const KEY_ALIASES: Record<string, string> = {
  esc: "Escape",
  return: "Enter",
  spacebar: "Space",
  del: "Delete",
  pgup: "PageUp",
  pgdn: "PageDown",
  up: "ArrowUp",
  down: "ArrowDown",
  left: "ArrowLeft",
  right: "ArrowRight",
  "`": "Backquote",
  "-": "Minus",
  "=": "Equal",
  "[": "BracketLeft",
  "]": "BracketRight",
  "\\": "Backslash",
  ";": "Semicolon",
  "'": "Quote",
  ",": "Comma",
  ".": "Period",
  "/": "Slash",
};

/** Canonical key name for a KeyboardEvent.code, or null for modifier-only keys. */
export function keyNameFromCode(code: string): string | null {
  const named = NAMED_CODES[code];
  if (named) return named;
  const letter = /^Key([A-Z])$/.exec(code);
  if (letter) return letter[1];
  const digit = /^Digit([0-9])$/.exec(code);
  if (digit) return digit[1];
  const numpad = /^Numpad([0-9])$/.exec(code);
  if (numpad) return `Num${numpad[1]}`;
  const fn = /^F([1-9]|1[0-9]|2[0-4])$/.exec(code);
  if (fn) return `F${fn[1]}`;
  return null;
}

function keyByName(part: string): string | null {
  const value = part.trim();
  if (!value) return null;
  const lower = value.toLowerCase();
  const alias = KEY_ALIASES[lower];
  if (alias) return alias;
  if (/^[a-z]$/.test(lower)) return lower.toUpperCase();
  if (/^[0-9]$/.test(lower)) return lower;
  if (/^f([1-9]|1[0-9]|2[0-4])$/.test(lower)) return lower.toUpperCase();
  return Object.values(NAMED_CODES).find((name) => name.toLowerCase() === lower) ?? null;
}

function isLoneKey(key: string): boolean {
  return /^F([1-9]|1[0-9]|2[0-4])$/.test(key) || key === "Pause" || key === "ScrollLock";
}

/** Parses "Ctrl+Shift+Space"; null when the chord would hijack ordinary typing. */
export function parseShortcut(value: string): ShortcutParts | null {
  if (!value) return null;
  const parts = value.split("+").map((part) => part.trim()).filter(Boolean);
  if (!parts.length) return null;

  const modifiers = { ctrl: false, alt: false, shift: false, meta: false };
  let key: string | null = null;
  for (const part of parts) {
    const modifier = MODIFIER_ALIASES[part.toLowerCase()];
    if (modifier) {
      modifiers[modifier] = true;
      continue;
    }
    if (key) return null;
    key = keyByName(part);
    if (!key) return null;
  }
  if (!key) return null;

  const hasModifier = modifiers.ctrl || modifiers.alt || modifiers.shift || modifiers.meta;
  // A bare letter or digit would fire on ordinary typing, so require a
  // modifier unless the key is one almost nobody presses alone.
  if (!hasModifier && !isLoneKey(key)) return null;

  return { ...modifiers, key };
}

export function shortcutValue(parts: ShortcutParts): string {
  const labels = MODIFIER_ORDER.filter((modifier) => parts[modifier]).map((modifier) => MODIFIER_LABELS[modifier]);
  return [...labels, parts.key].join("+");
}

export function formatShortcut(value: string): string {
  const parts = parseShortcut(value);
  if (!parts) return value;
  const labels = MODIFIER_ORDER.filter((modifier) => parts[modifier]).map((modifier) => MODIFIER_LABELS[modifier]);
  return [...labels, parts.key].join(" + ");
}

/** Builds a chord from the key the user just pressed, or null if it is unusable. */
export function shortcutFromEvent(event: KeyboardEvent): ShortcutParts | null {
  const key = keyNameFromCode(event.code);
  if (!key) return null;
  const parts: ShortcutParts = {
    ctrl: event.ctrlKey,
    alt: event.altKey,
    shift: event.shiftKey,
    meta: event.metaKey,
    key,
  };
  const hasModifier = parts.ctrl || parts.alt || parts.shift || parts.meta;
  if (!hasModifier && !isLoneKey(key)) return null;
  return parts;
}

export function matchesShortcut(event: KeyboardEvent, value: string): boolean {
  const parts = parseShortcut(value);
  if (!parts) return false;
  if (
    event.ctrlKey !== parts.ctrl ||
    event.altKey !== parts.alt ||
    event.shiftKey !== parts.shift ||
    event.metaKey !== parts.meta
  ) {
    return false;
  }
  return keyNameFromCode(event.code) === parts.key;
}

/** Key-only match, for stopping a held take when the modifiers lift first. */
export function matchesShortcutKey(event: KeyboardEvent, value: string): boolean {
  const parts = parseShortcut(value);
  if (!parts) return false;
  return keyNameFromCode(event.code) === parts.key;
}
