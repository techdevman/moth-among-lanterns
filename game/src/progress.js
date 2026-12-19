// What this browser remembers between visits: the best wings earned in each garden, and how far in you are.
import { SAVE_KEY } from './config.js';

export function createProgress(storage = window.localStorage) {
  let best = [];
  try {
    best = JSON.parse(storage.getItem(SAVE_KEY) ?? '[]');
  } catch {
    best = [];
  }
  return {
    best: (index) => best[index] ?? null,
    /** The furthest garden that may be entered: one past the last escape in a row. */
    unlocked() {
      let index = 0;
      while (best[index]?.escaped) index += 1;
      return index;
    },
    record(index, marks, seconds) {
      const before = best[index] ?? {};
      best[index] = {
        escaped: true,
        silent: Boolean(before.silent || marks.silent),
        swift: Boolean(before.swift || marks.swift),
        seconds: Math.min(before.seconds ?? Infinity, Math.round(seconds * 10) / 10),
      };
      try {
        storage.setItem(SAVE_KEY, JSON.stringify(best));
      } catch {
        // Storage can be off in a private window: progress then lasts this visit only.
      }
    },
  };
}
