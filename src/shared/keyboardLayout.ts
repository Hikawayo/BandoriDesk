import type { KeyboardLayoutId } from "./types";

export interface KeySpec {
  id: string;
  label: string;
  bubble: string;
  row: number;
  rowY?: number;
  rowSpan?: number;
  uStart: number;
  uWidth: number;
  accent?: "orange" | "mod" | "normal";
}

export interface KeyboardLayoutDef {
  id: KeyboardLayoutId;
  totalUnits: number;
  totalRows: number;
  keys: KeySpec[];
}

export const KEYBOARD_KEYS_65: KeySpec[] = [
  // Row 0: Esc + 1..0 + - + = + Backspace (15U)
  { id: "esc", label: "Esc", bubble: "Esc", row: 0, uStart: 0, uWidth: 1, accent: "mod" },
  { id: "1", label: "1", bubble: "1", row: 0, uStart: 1, uWidth: 1 },
  { id: "2", label: "2", bubble: "2", row: 0, uStart: 2, uWidth: 1 },
  { id: "3", label: "3", bubble: "3", row: 0, uStart: 3, uWidth: 1 },
  { id: "4", label: "4", bubble: "4", row: 0, uStart: 4, uWidth: 1 },
  { id: "5", label: "5", bubble: "5", row: 0, uStart: 5, uWidth: 1 },
  { id: "6", label: "6", bubble: "6", row: 0, uStart: 6, uWidth: 1 },
  { id: "7", label: "7", bubble: "7", row: 0, uStart: 7, uWidth: 1 },
  { id: "8", label: "8", bubble: "8", row: 0, uStart: 8, uWidth: 1 },
  { id: "9", label: "9", bubble: "9", row: 0, uStart: 9, uWidth: 1 },
  { id: "0", label: "0", bubble: "0", row: 0, uStart: 10, uWidth: 1 },
  { id: "minus", label: "-", bubble: "-", row: 0, uStart: 11, uWidth: 1 },
  { id: "equal", label: "=", bubble: "=", row: 0, uStart: 12, uWidth: 1 },
  { id: "bs", label: "⌫", bubble: "⌫", row: 0, uStart: 13, uWidth: 2, accent: "mod" },

  // Row 1: Tab + Q..P + [ ] \ (15U)
  { id: "tab", label: "↹", bubble: "Tab", row: 1, uStart: 0, uWidth: 1.5, accent: "mod" },
  { id: "q", label: "Q", bubble: "Q", row: 1, uStart: 1.5, uWidth: 1 },
  { id: "w", label: "W", bubble: "W", row: 1, uStart: 2.5, uWidth: 1, accent: "orange" },
  { id: "e", label: "E", bubble: "E", row: 1, uStart: 3.5, uWidth: 1 },
  { id: "r", label: "R", bubble: "R", row: 1, uStart: 4.5, uWidth: 1 },
  { id: "t", label: "T", bubble: "T", row: 1, uStart: 5.5, uWidth: 1 },
  { id: "y", label: "Y", bubble: "Y", row: 1, uStart: 6.5, uWidth: 1 },
  { id: "u", label: "U", bubble: "U", row: 1, uStart: 7.5, uWidth: 1 },
  { id: "i", label: "I", bubble: "I", row: 1, uStart: 8.5, uWidth: 1 },
  { id: "o", label: "O", bubble: "O", row: 1, uStart: 9.5, uWidth: 1 },
  { id: "p", label: "P", bubble: "P", row: 1, uStart: 10.5, uWidth: 1 },
  { id: "lb", label: "[", bubble: "[", row: 1, uStart: 11.5, uWidth: 1 },
  { id: "rb", label: "]", bubble: "]", row: 1, uStart: 12.5, uWidth: 1 },
  { id: "bslash", label: "\\", bubble: "\\", row: 1, uStart: 13.5, uWidth: 1.5, accent: "mod" },

  // Row 2: Caps + A..L + ; ' + Enter (15U)
  { id: "caps", label: "⇪", bubble: "Caps", row: 2, uStart: 0, uWidth: 1.75, accent: "mod" },
  { id: "a", label: "A", bubble: "A", row: 2, uStart: 1.75, uWidth: 1, accent: "orange" },
  { id: "s", label: "S", bubble: "S", row: 2, uStart: 2.75, uWidth: 1, accent: "orange" },
  { id: "d", label: "D", bubble: "D", row: 2, uStart: 3.75, uWidth: 1, accent: "orange" },
  { id: "f", label: "F", bubble: "F", row: 2, uStart: 4.75, uWidth: 1 },
  { id: "g", label: "G", bubble: "G", row: 2, uStart: 5.75, uWidth: 1 },
  { id: "h", label: "H", bubble: "H", row: 2, uStart: 6.75, uWidth: 1 },
  { id: "j", label: "J", bubble: "J", row: 2, uStart: 7.75, uWidth: 1 },
  { id: "k", label: "K", bubble: "K", row: 2, uStart: 8.75, uWidth: 1 },
  { id: "l", label: "L", bubble: "L", row: 2, uStart: 9.75, uWidth: 1 },
  { id: "semi", label: ";", bubble: ";", row: 2, uStart: 10.75, uWidth: 1 },
  { id: "quote", label: "'", bubble: "'", row: 2, uStart: 11.75, uWidth: 1 },
  { id: "enter", label: "↵", bubble: "↵", row: 2, uStart: 12.75, uWidth: 2.25, accent: "orange" },

  // Row 3: LShift + Z..M + , . / + RShift (15U)
  { id: "lshift", label: "⇧", bubble: "⇧", row: 3, uStart: 0, uWidth: 2.25, accent: "mod" },
  { id: "z", label: "Z", bubble: "Z", row: 3, uStart: 2.25, uWidth: 1 },
  { id: "x", label: "X", bubble: "X", row: 3, uStart: 3.25, uWidth: 1 },
  { id: "c", label: "C", bubble: "C", row: 3, uStart: 4.25, uWidth: 1 },
  { id: "v", label: "V", bubble: "V", row: 3, uStart: 5.25, uWidth: 1 },
  { id: "b", label: "B", bubble: "B", row: 3, uStart: 6.25, uWidth: 1 },
  { id: "n", label: "N", bubble: "N", row: 3, uStart: 7.25, uWidth: 1 },
  { id: "m", label: "M", bubble: "M", row: 3, uStart: 8.25, uWidth: 1 },
  { id: "comma", label: ",", bubble: ",", row: 3, uStart: 9.25, uWidth: 1 },
  { id: "dot", label: ".", bubble: ".", row: 3, uStart: 10.25, uWidth: 1 },
  { id: "slash", label: "/", bubble: "/", row: 3, uStart: 11.25, uWidth: 1 },
  { id: "rshift", label: "⇧", bubble: "⇧", row: 3, uStart: 12.25, uWidth: 2.75, accent: "mod" },

  // Row 4: Ctrl Win Alt Space Alt Arrows (15U)
  { id: "lctrl", label: "Ctrl", bubble: "Ctrl", row: 4, uStart: 0, uWidth: 1.25, accent: "mod" },
  { id: "lwin", label: "Win", bubble: "Win", row: 4, uStart: 1.25, uWidth: 1.25, accent: "mod" },
  { id: "lalt", label: "Alt", bubble: "Alt", row: 4, uStart: 2.5, uWidth: 1.25, accent: "mod" },
  { id: "space", label: "␣", bubble: "␣", row: 4, uStart: 3.75, uWidth: 6.25 },
  { id: "ralt", label: "Alt", bubble: "Alt", row: 4, uStart: 10, uWidth: 1, accent: "mod" },
  { id: "left", label: "←", bubble: "←", row: 4, uStart: 11, uWidth: 1, accent: "mod" },
  { id: "down", label: "↓", bubble: "↓", row: 4, uStart: 12, uWidth: 1, accent: "mod" },
  { id: "up", label: "↑", bubble: "↑", row: 4, uStart: 13, uWidth: 1, accent: "mod" },
  { id: "right", label: "→", bubble: "→", row: 4, uStart: 14, uWidth: 1, accent: "mod" },
];

const NUM98_X = 15.5;
export const KEYBOARD_KEYS_98: KeySpec[] = [
  // Row 0
  { id: "esc", label: "Esc", bubble: "Esc", row: 0, rowY: 0, uStart: 0, uWidth: 1, accent: "mod" },
  { id: "f1", label: "F1", bubble: "F1", row: 0, rowY: 0, uStart: 2, uWidth: 1 },
  { id: "f2", label: "F2", bubble: "F2", row: 0, rowY: 0, uStart: 3, uWidth: 1 },
  { id: "f3", label: "F3", bubble: "F3", row: 0, rowY: 0, uStart: 4, uWidth: 1 },
  { id: "f4", label: "F4", bubble: "F4", row: 0, rowY: 0, uStart: 5, uWidth: 1 },
  { id: "f5", label: "F5", bubble: "F5", row: 0, rowY: 0, uStart: 6.5, uWidth: 1, accent: "mod" },
  { id: "f6", label: "F6", bubble: "F6", row: 0, rowY: 0, uStart: 7.5, uWidth: 1, accent: "mod" },
  { id: "f7", label: "F7", bubble: "F7", row: 0, rowY: 0, uStart: 8.5, uWidth: 1, accent: "mod" },
  { id: "f8", label: "F8", bubble: "F8", row: 0, rowY: 0, uStart: 9.5, uWidth: 1, accent: "mod" },
  { id: "f9", label: "F9", bubble: "F9", row: 0, rowY: 0, uStart: 11, uWidth: 1 },
  { id: "f10", label: "F10", bubble: "F10", row: 0, rowY: 0, uStart: 12, uWidth: 1 },
  { id: "f11", label: "F11", bubble: "F11", row: 0, rowY: 0, uStart: 13, uWidth: 1 },
  { id: "f12", label: "F12", bubble: "F12", row: 0, rowY: 0, uStart: 14, uWidth: 1 },
  { id: "ins", label: "Ins", bubble: "Ins", row: 0, rowY: 0, uStart: NUM98_X, uWidth: 1, accent: "mod" },
  { id: "del", label: "Del", bubble: "Del", row: 0, rowY: 0, uStart: NUM98_X + 1, uWidth: 1, accent: "mod" },
  { id: "pgup", label: "PU", bubble: "PgUp", row: 0, rowY: 0, uStart: NUM98_X + 2, uWidth: 1, accent: "mod" },
  { id: "pgdn", label: "PD", bubble: "PgDn", row: 0, rowY: 0, uStart: NUM98_X + 3, uWidth: 1, accent: "mod" },

  // Row 1
  { id: "grave", label: "`", bubble: "`", row: 1, rowY: 1.25, uStart: 0, uWidth: 1 },
  { id: "1", label: "1", bubble: "1", row: 1, rowY: 1.25, uStart: 1, uWidth: 1 },
  { id: "2", label: "2", bubble: "2", row: 1, rowY: 1.25, uStart: 2, uWidth: 1 },
  { id: "3", label: "3", bubble: "3", row: 1, rowY: 1.25, uStart: 3, uWidth: 1 },
  { id: "4", label: "4", bubble: "4", row: 1, rowY: 1.25, uStart: 4, uWidth: 1 },
  { id: "5", label: "5", bubble: "5", row: 1, rowY: 1.25, uStart: 5, uWidth: 1 },
  { id: "6", label: "6", bubble: "6", row: 1, rowY: 1.25, uStart: 6, uWidth: 1 },
  { id: "7", label: "7", bubble: "7", row: 1, rowY: 1.25, uStart: 7, uWidth: 1 },
  { id: "8", label: "8", bubble: "8", row: 1, rowY: 1.25, uStart: 8, uWidth: 1 },
  { id: "9", label: "9", bubble: "9", row: 1, rowY: 1.25, uStart: 9, uWidth: 1 },
  { id: "0", label: "0", bubble: "0", row: 1, rowY: 1.25, uStart: 10, uWidth: 1 },
  { id: "minus", label: "-", bubble: "-", row: 1, rowY: 1.25, uStart: 11, uWidth: 1 },
  { id: "equal", label: "=", bubble: "=", row: 1, rowY: 1.25, uStart: 12, uWidth: 1 },
  { id: "bs", label: "⌫", bubble: "⌫", row: 1, rowY: 1.25, uStart: 13, uWidth: 2, accent: "mod" },
  { id: "numlk", label: "Num", bubble: "Num", row: 1, rowY: 1.25, uStart: NUM98_X, uWidth: 1, accent: "mod" },
  { id: "np_div", label: "/", bubble: "Num/", row: 1, rowY: 1.25, uStart: NUM98_X + 1, uWidth: 1, accent: "mod" },
  { id: "np_mul", label: "*", bubble: "Num*", row: 1, rowY: 1.25, uStart: NUM98_X + 2, uWidth: 1, accent: "mod" },
  { id: "np_sub", label: "-", bubble: "Num-", row: 1, rowY: 1.25, uStart: NUM98_X + 3, uWidth: 1, accent: "mod" },

  // Row 2
  { id: "tab", label: "↹", bubble: "Tab", row: 2, rowY: 2.25, uStart: 0, uWidth: 1.5, accent: "mod" },
  { id: "q", label: "Q", bubble: "Q", row: 2, rowY: 2.25, uStart: 1.5, uWidth: 1 },
  { id: "w", label: "W", bubble: "W", row: 2, rowY: 2.25, uStart: 2.5, uWidth: 1, accent: "orange" },
  { id: "e", label: "E", bubble: "E", row: 2, rowY: 2.25, uStart: 3.5, uWidth: 1 },
  { id: "r", label: "R", bubble: "R", row: 2, rowY: 2.25, uStart: 4.5, uWidth: 1 },
  { id: "t", label: "T", bubble: "T", row: 2, rowY: 2.25, uStart: 5.5, uWidth: 1 },
  { id: "y", label: "Y", bubble: "Y", row: 2, rowY: 2.25, uStart: 6.5, uWidth: 1 },
  { id: "u", label: "U", bubble: "U", row: 2, rowY: 2.25, uStart: 7.5, uWidth: 1 },
  { id: "i", label: "I", bubble: "I", row: 2, rowY: 2.25, uStart: 8.5, uWidth: 1 },
  { id: "o", label: "O", bubble: "O", row: 2, rowY: 2.25, uStart: 9.5, uWidth: 1 },
  { id: "p", label: "P", bubble: "P", row: 2, rowY: 2.25, uStart: 10.5, uWidth: 1 },
  { id: "lb", label: "[", bubble: "[", row: 2, rowY: 2.25, uStart: 11.5, uWidth: 1 },
  { id: "rb", label: "]", bubble: "]", row: 2, rowY: 2.25, uStart: 12.5, uWidth: 1 },
  { id: "bslash", label: "\\", bubble: "\\", row: 2, rowY: 2.25, uStart: 13.5, uWidth: 1.5, accent: "mod" },
  { id: "np_7", label: "7", bubble: "Num7", row: 2, rowY: 2.25, uStart: NUM98_X, uWidth: 1 },
  { id: "np_8", label: "8", bubble: "Num8", row: 2, rowY: 2.25, uStart: NUM98_X + 1, uWidth: 1 },
  { id: "np_9", label: "9", bubble: "Num9", row: 2, rowY: 2.25, uStart: NUM98_X + 2, uWidth: 1 },
  { id: "np_add", label: "+", bubble: "Num+", row: 2, rowY: 2.25, rowSpan: 2, uStart: NUM98_X + 3, uWidth: 1, accent: "mod" },

  // Row 3
  { id: "caps", label: "⇪", bubble: "Caps", row: 3, rowY: 3.25, uStart: 0, uWidth: 1.75, accent: "mod" },
  { id: "a", label: "A", bubble: "A", row: 3, rowY: 3.25, uStart: 1.75, uWidth: 1, accent: "orange" },
  { id: "s", label: "S", bubble: "S", row: 3, rowY: 3.25, uStart: 2.75, uWidth: 1, accent: "orange" },
  { id: "d", label: "D", bubble: "D", row: 3, rowY: 3.25, uStart: 3.75, uWidth: 1, accent: "orange" },
  { id: "f", label: "F", bubble: "F", row: 3, rowY: 3.25, uStart: 4.75, uWidth: 1 },
  { id: "g", label: "G", bubble: "G", row: 3, rowY: 3.25, uStart: 5.75, uWidth: 1 },
  { id: "h", label: "H", bubble: "H", row: 3, rowY: 3.25, uStart: 6.75, uWidth: 1 },
  { id: "j", label: "J", bubble: "J", row: 3, rowY: 3.25, uStart: 7.75, uWidth: 1 },
  { id: "k", label: "K", bubble: "K", row: 3, rowY: 3.25, uStart: 8.75, uWidth: 1 },
  { id: "l", label: "L", bubble: "L", row: 3, rowY: 3.25, uStart: 9.75, uWidth: 1 },
  { id: "semi", label: ";", bubble: ";", row: 3, rowY: 3.25, uStart: 10.75, uWidth: 1 },
  { id: "quote", label: "'", bubble: "'", row: 3, rowY: 3.25, uStart: 11.75, uWidth: 1 },
  { id: "enter", label: "↵", bubble: "↵", row: 3, rowY: 3.25, uStart: 12.75, uWidth: 2.25, accent: "orange" },
  { id: "np_4", label: "4", bubble: "Num4", row: 3, rowY: 3.25, uStart: NUM98_X, uWidth: 1 },
  { id: "np_5", label: "5", bubble: "Num5", row: 3, rowY: 3.25, uStart: NUM98_X + 1, uWidth: 1 },
  { id: "np_6", label: "6", bubble: "Num6", row: 3, rowY: 3.25, uStart: NUM98_X + 2, uWidth: 1 },

  // Row 4
  { id: "lshift", label: "⇧", bubble: "⇧", row: 4, rowY: 4.25, uStart: 0, uWidth: 2.25, accent: "mod" },
  { id: "z", label: "Z", bubble: "Z", row: 4, rowY: 4.25, uStart: 2.25, uWidth: 1 },
  { id: "x", label: "X", bubble: "X", row: 4, rowY: 4.25, uStart: 3.25, uWidth: 1 },
  { id: "c", label: "C", bubble: "C", row: 4, rowY: 4.25, uStart: 4.25, uWidth: 1 },
  { id: "v", label: "V", bubble: "V", row: 4, rowY: 4.25, uStart: 5.25, uWidth: 1 },
  { id: "b", label: "B", bubble: "B", row: 4, rowY: 4.25, uStart: 6.25, uWidth: 1 },
  { id: "n", label: "N", bubble: "N", row: 4, rowY: 4.25, uStart: 7.25, uWidth: 1 },
  { id: "m", label: "M", bubble: "M", row: 4, rowY: 4.25, uStart: 8.25, uWidth: 1 },
  { id: "comma", label: ",", bubble: ",", row: 4, rowY: 4.25, uStart: 9.25, uWidth: 1 },
  { id: "dot", label: ".", bubble: ".", row: 4, rowY: 4.25, uStart: 10.25, uWidth: 1 },
  { id: "slash", label: "/", bubble: "/", row: 4, rowY: 4.25, uStart: 11.25, uWidth: 1 },
  { id: "rshift", label: "⇧", bubble: "⇧", row: 4, rowY: 4.25, uStart: 12.25, uWidth: 1.75, accent: "mod" },
  { id: "up", label: "↑", bubble: "↑", row: 4, rowY: 4.25, uStart: 14.25, uWidth: 1, accent: "mod" },
  { id: "np_1", label: "1", bubble: "Num1", row: 4, rowY: 4.25, uStart: NUM98_X, uWidth: 1 },
  { id: "np_2", label: "2", bubble: "Num2", row: 4, rowY: 4.25, uStart: NUM98_X + 1, uWidth: 1 },
  { id: "np_3", label: "3", bubble: "Num3", row: 4, rowY: 4.25, uStart: NUM98_X + 2, uWidth: 1 },
  { id: "np_ent", label: "↵", bubble: "Num↵", row: 4, rowY: 4.25, rowSpan: 2, uStart: NUM98_X + 3, uWidth: 1, accent: "mod" },

  // Row 5
  { id: "lctrl", label: "Ctrl", bubble: "Ctrl", row: 5, rowY: 5.25, uStart: 0, uWidth: 1.25, accent: "mod" },
  { id: "lwin", label: "Win", bubble: "Win", row: 5, rowY: 5.25, uStart: 1.25, uWidth: 1.25, accent: "mod" },
  { id: "lalt", label: "Alt", bubble: "Alt", row: 5, rowY: 5.25, uStart: 2.5, uWidth: 1.25, accent: "mod" },
  { id: "space", label: "␣", bubble: "␣", row: 5, rowY: 5.25, uStart: 3.75, uWidth: 6.25 },
  { id: "ralt", label: "Alt", bubble: "Alt", row: 5, rowY: 5.25, uStart: 10, uWidth: 1, accent: "mod" },
  { id: "fn", label: "Fn", bubble: "Fn", row: 5, rowY: 5.25, uStart: 11, uWidth: 1, accent: "mod" },
  { id: "rctrl", label: "Ctrl", bubble: "Ctrl", row: 5, rowY: 5.25, uStart: 12, uWidth: 1, accent: "mod" },
  { id: "left", label: "←", bubble: "←", row: 5, rowY: 5.25, uStart: 13.25, uWidth: 1, accent: "mod" },
  { id: "down", label: "↓", bubble: "↓", row: 5, rowY: 5.25, uStart: 14.25, uWidth: 1, accent: "mod" },
  { id: "right", label: "→", bubble: "→", row: 5, rowY: 5.25, uStart: 15.25, uWidth: 1, accent: "mod" },
  { id: "np_0", label: "0", bubble: "Num0", row: 5, rowY: 5.25, uStart: NUM98_X + 1, uWidth: 1 },
  { id: "np_dot", label: ".", bubble: "Num.", row: 5, rowY: 5.25, uStart: NUM98_X + 2, uWidth: 1 },
];

const NAV_X = 15.35;
const NUM108_X = 18.7;
export const KEYBOARD_KEYS_108: KeySpec[] = [
  // Row 0
  { id: "esc", label: "Esc", bubble: "Esc", row: 0, rowY: 0, uStart: 0, uWidth: 1, accent: "mod" },
  { id: "f1", label: "F1", bubble: "F1", row: 0, rowY: 0, uStart: 2, uWidth: 1 },
  { id: "f2", label: "F2", bubble: "F2", row: 0, rowY: 0, uStart: 3, uWidth: 1 },
  { id: "f3", label: "F3", bubble: "F3", row: 0, rowY: 0, uStart: 4, uWidth: 1 },
  { id: "f4", label: "F4", bubble: "F4", row: 0, rowY: 0, uStart: 5, uWidth: 1 },
  { id: "f5", label: "F5", bubble: "F5", row: 0, rowY: 0, uStart: 6.5, uWidth: 1, accent: "mod" },
  { id: "f6", label: "F6", bubble: "F6", row: 0, rowY: 0, uStart: 7.5, uWidth: 1, accent: "mod" },
  { id: "f7", label: "F7", bubble: "F7", row: 0, rowY: 0, uStart: 8.5, uWidth: 1, accent: "mod" },
  { id: "f8", label: "F8", bubble: "F8", row: 0, rowY: 0, uStart: 9.5, uWidth: 1, accent: "mod" },
  { id: "f9", label: "F9", bubble: "F9", row: 0, rowY: 0, uStart: 11, uWidth: 1 },
  { id: "f10", label: "F10", bubble: "F10", row: 0, rowY: 0, uStart: 12, uWidth: 1 },
  { id: "f11", label: "F11", bubble: "F11", row: 0, rowY: 0, uStart: 13, uWidth: 1 },
  { id: "f12", label: "F12", bubble: "F12", row: 0, rowY: 0, uStart: 14, uWidth: 1 },
  { id: "prt", label: "Prt", bubble: "PrtSc", row: 0, rowY: 0, uStart: NAV_X, uWidth: 1, accent: "mod" },
  { id: "scr", label: "Scr", bubble: "ScrLk", row: 0, rowY: 0, uStart: NAV_X + 1, uWidth: 1, accent: "mod" },
  { id: "pau", label: "Pau", bubble: "Pause", row: 0, rowY: 0, uStart: NAV_X + 2, uWidth: 1, accent: "mod" },
  { id: "m_mute", label: "M1", bubble: "Mute", row: 0, rowY: 0, uStart: NUM108_X, uWidth: 1, accent: "mod" },
  { id: "m_vdown", label: "M2", bubble: "Vol-", row: 0, rowY: 0, uStart: NUM108_X + 1, uWidth: 1, accent: "mod" },
  { id: "m_vup", label: "M3", bubble: "Vol+", row: 0, rowY: 0, uStart: NUM108_X + 2, uWidth: 1, accent: "mod" },
  { id: "m_calc", label: "M4", bubble: "Calc", row: 0, rowY: 0, uStart: NUM108_X + 3, uWidth: 1, accent: "mod" },

  // Row 1
  { id: "grave", label: "`", bubble: "`", row: 1, rowY: 1.25, uStart: 0, uWidth: 1 },
  { id: "1", label: "1", bubble: "1", row: 1, rowY: 1.25, uStart: 1, uWidth: 1 },
  { id: "2", label: "2", bubble: "2", row: 1, rowY: 1.25, uStart: 2, uWidth: 1 },
  { id: "3", label: "3", bubble: "3", row: 1, rowY: 1.25, uStart: 3, uWidth: 1 },
  { id: "4", label: "4", bubble: "4", row: 1, rowY: 1.25, uStart: 4, uWidth: 1 },
  { id: "5", label: "5", bubble: "5", row: 1, rowY: 1.25, uStart: 5, uWidth: 1 },
  { id: "6", label: "6", bubble: "6", row: 1, rowY: 1.25, uStart: 6, uWidth: 1 },
  { id: "7", label: "7", bubble: "7", row: 1, rowY: 1.25, uStart: 7, uWidth: 1 },
  { id: "8", label: "8", bubble: "8", row: 1, rowY: 1.25, uStart: 8, uWidth: 1 },
  { id: "9", label: "9", bubble: "9", row: 1, rowY: 1.25, uStart: 9, uWidth: 1 },
  { id: "0", label: "0", bubble: "0", row: 1, rowY: 1.25, uStart: 10, uWidth: 1 },
  { id: "minus", label: "-", bubble: "-", row: 1, rowY: 1.25, uStart: 11, uWidth: 1 },
  { id: "equal", label: "=", bubble: "=", row: 1, rowY: 1.25, uStart: 12, uWidth: 1 },
  { id: "bs", label: "⌫", bubble: "⌫", row: 1, rowY: 1.25, uStart: 13, uWidth: 2, accent: "mod" },
  { id: "ins", label: "Ins", bubble: "Ins", row: 1, rowY: 1.25, uStart: NAV_X, uWidth: 1, accent: "mod" },
  { id: "home", label: "Hm", bubble: "Home", row: 1, rowY: 1.25, uStart: NAV_X + 1, uWidth: 1, accent: "mod" },
  { id: "pgup", label: "PU", bubble: "PgUp", row: 1, rowY: 1.25, uStart: NAV_X + 2, uWidth: 1, accent: "mod" },
  { id: "numlk", label: "Num", bubble: "Num", row: 1, rowY: 1.25, uStart: NUM108_X, uWidth: 1, accent: "mod" },
  { id: "np_div", label: "/", bubble: "Num/", row: 1, rowY: 1.25, uStart: NUM108_X + 1, uWidth: 1, accent: "mod" },
  { id: "np_mul", label: "*", bubble: "Num*", row: 1, rowY: 1.25, uStart: NUM108_X + 2, uWidth: 1, accent: "mod" },
  { id: "np_sub", label: "-", bubble: "Num-", row: 1, rowY: 1.25, uStart: NUM108_X + 3, uWidth: 1, accent: "mod" },

  // Row 2
  { id: "tab", label: "↹", bubble: "Tab", row: 2, rowY: 2.25, uStart: 0, uWidth: 1.5, accent: "mod" },
  { id: "q", label: "Q", bubble: "Q", row: 2, rowY: 2.25, uStart: 1.5, uWidth: 1 },
  { id: "w", label: "W", bubble: "W", row: 2, rowY: 2.25, uStart: 2.5, uWidth: 1, accent: "orange" },
  { id: "e", label: "E", bubble: "E", row: 2, rowY: 2.25, uStart: 3.5, uWidth: 1 },
  { id: "r", label: "R", bubble: "R", row: 2, rowY: 2.25, uStart: 4.5, uWidth: 1 },
  { id: "t", label: "T", bubble: "T", row: 2, rowY: 2.25, uStart: 5.5, uWidth: 1 },
  { id: "y", label: "Y", bubble: "Y", row: 2, rowY: 2.25, uStart: 6.5, uWidth: 1 },
  { id: "u", label: "U", bubble: "U", row: 2, rowY: 2.25, uStart: 7.5, uWidth: 1 },
  { id: "i", label: "I", bubble: "I", row: 2, rowY: 2.25, uStart: 8.5, uWidth: 1 },
  { id: "o", label: "O", bubble: "O", row: 2, rowY: 2.25, uStart: 9.5, uWidth: 1 },
  { id: "p", label: "P", bubble: "P", row: 2, rowY: 2.25, uStart: 10.5, uWidth: 1 },
  { id: "lb", label: "[", bubble: "[", row: 2, rowY: 2.25, uStart: 11.5, uWidth: 1 },
  { id: "rb", label: "]", bubble: "]", row: 2, rowY: 2.25, uStart: 12.5, uWidth: 1 },
  { id: "bslash", label: "\\", bubble: "\\", row: 2, rowY: 2.25, uStart: 13.5, uWidth: 1.5, accent: "mod" },
  { id: "del", label: "Del", bubble: "Del", row: 2, rowY: 2.25, uStart: NAV_X, uWidth: 1, accent: "mod" },
  { id: "end", label: "End", bubble: "End", row: 2, rowY: 2.25, uStart: NAV_X + 1, uWidth: 1, accent: "mod" },
  { id: "pgdn", label: "PD", bubble: "PgDn", row: 2, rowY: 2.25, uStart: NAV_X + 2, uWidth: 1, accent: "mod" },
  { id: "np_7", label: "7", bubble: "Num7", row: 2, rowY: 2.25, uStart: NUM108_X, uWidth: 1 },
  { id: "np_8", label: "8", bubble: "Num8", row: 2, rowY: 2.25, uStart: NUM108_X + 1, uWidth: 1 },
  { id: "np_9", label: "9", bubble: "Num9", row: 2, rowY: 2.25, uStart: NUM108_X + 2, uWidth: 1 },
  { id: "np_add", label: "+", bubble: "Num+", row: 2, rowY: 2.25, rowSpan: 2, uStart: NUM108_X + 3, uWidth: 1, accent: "mod" },

  // Row 3
  { id: "caps", label: "⇪", bubble: "Caps", row: 3, rowY: 3.25, uStart: 0, uWidth: 1.75, accent: "mod" },
  { id: "a", label: "A", bubble: "A", row: 3, rowY: 3.25, uStart: 1.75, uWidth: 1, accent: "orange" },
  { id: "s", label: "S", bubble: "S", row: 3, rowY: 3.25, uStart: 2.75, uWidth: 1, accent: "orange" },
  { id: "d", label: "D", bubble: "D", row: 3, rowY: 3.25, uStart: 3.75, uWidth: 1, accent: "orange" },
  { id: "f", label: "F", bubble: "F", row: 3, rowY: 3.25, uStart: 4.75, uWidth: 1 },
  { id: "g", label: "G", bubble: "G", row: 3, rowY: 3.25, uStart: 5.75, uWidth: 1 },
  { id: "h", label: "H", bubble: "H", row: 3, rowY: 3.25, uStart: 6.75, uWidth: 1 },
  { id: "j", label: "J", bubble: "J", row: 3, rowY: 3.25, uStart: 7.75, uWidth: 1 },
  { id: "k", label: "K", bubble: "K", row: 3, rowY: 3.25, uStart: 8.75, uWidth: 1 },
  { id: "l", label: "L", bubble: "L", row: 3, rowY: 3.25, uStart: 9.75, uWidth: 1 },
  { id: "semi", label: ";", bubble: ";", row: 3, rowY: 3.25, uStart: 10.75, uWidth: 1 },
  { id: "quote", label: "'", bubble: "'", row: 3, rowY: 3.25, uStart: 11.75, uWidth: 1 },
  { id: "enter", label: "↵", bubble: "↵", row: 3, rowY: 3.25, uStart: 12.75, uWidth: 2.25, accent: "orange" },
  { id: "np_4", label: "4", bubble: "Num4", row: 3, rowY: 3.25, uStart: NUM108_X, uWidth: 1 },
  { id: "np_5", label: "5", bubble: "Num5", row: 3, rowY: 3.25, uStart: NUM108_X + 1, uWidth: 1 },
  { id: "np_6", label: "6", bubble: "Num6", row: 3, rowY: 3.25, uStart: NUM108_X + 2, uWidth: 1 },

  // Row 4
  { id: "lshift", label: "⇧", bubble: "⇧", row: 4, rowY: 4.25, uStart: 0, uWidth: 2.25, accent: "mod" },
  { id: "z", label: "Z", bubble: "Z", row: 4, rowY: 4.25, uStart: 2.25, uWidth: 1 },
  { id: "x", label: "X", bubble: "X", row: 4, rowY: 4.25, uStart: 3.25, uWidth: 1 },
  { id: "c", label: "C", bubble: "C", row: 4, rowY: 4.25, uStart: 4.25, uWidth: 1 },
  { id: "v", label: "V", bubble: "V", row: 4, rowY: 4.25, uStart: 5.25, uWidth: 1 },
  { id: "b", label: "B", bubble: "B", row: 4, rowY: 4.25, uStart: 6.25, uWidth: 1 },
  { id: "n", label: "N", bubble: "N", row: 4, rowY: 4.25, uStart: 7.25, uWidth: 1 },
  { id: "m", label: "M", bubble: "M", row: 4, rowY: 4.25, uStart: 8.25, uWidth: 1 },
  { id: "comma", label: ",", bubble: ",", row: 4, rowY: 4.25, uStart: 9.25, uWidth: 1 },
  { id: "dot", label: ".", bubble: ".", row: 4, rowY: 4.25, uStart: 10.25, uWidth: 1 },
  { id: "slash", label: "/", bubble: "/", row: 4, rowY: 4.25, uStart: 11.25, uWidth: 1 },
  { id: "rshift", label: "⇧", bubble: "⇧", row: 4, rowY: 4.25, uStart: 12.25, uWidth: 2.75, accent: "mod" },
  { id: "up", label: "↑", bubble: "↑", row: 4, rowY: 4.25, uStart: NAV_X + 1, uWidth: 1, accent: "mod" },
  { id: "np_1", label: "1", bubble: "Num1", row: 4, rowY: 4.25, uStart: NUM108_X, uWidth: 1 },
  { id: "np_2", label: "2", bubble: "Num2", row: 4, rowY: 4.25, uStart: NUM108_X + 1, uWidth: 1 },
  { id: "np_3", label: "3", bubble: "Num3", row: 4, rowY: 4.25, uStart: NUM108_X + 2, uWidth: 1 },
  { id: "np_ent", label: "↵", bubble: "Num↵", row: 4, rowY: 4.25, rowSpan: 2, uStart: NUM108_X + 3, uWidth: 1, accent: "mod" },

  // Row 5
  { id: "lctrl", label: "Ctrl", bubble: "Ctrl", row: 5, rowY: 5.25, uStart: 0, uWidth: 1.25, accent: "mod" },
  { id: "lwin", label: "Win", bubble: "Win", row: 5, rowY: 5.25, uStart: 1.25, uWidth: 1.25, accent: "mod" },
  { id: "lalt", label: "Alt", bubble: "Alt", row: 5, rowY: 5.25, uStart: 2.5, uWidth: 1.25, accent: "mod" },
  { id: "space", label: "␣", bubble: "␣", row: 5, rowY: 5.25, uStart: 3.75, uWidth: 6.25 },
  { id: "ralt", label: "Alt", bubble: "Alt", row: 5, rowY: 5.25, uStart: 10, uWidth: 1.25, accent: "mod" },
  { id: "rwin", label: "Win", bubble: "Win", row: 5, rowY: 5.25, uStart: 11.25, uWidth: 1.25, accent: "mod" },
  { id: "menu", label: "▤", bubble: "Menu", row: 5, rowY: 5.25, uStart: 12.5, uWidth: 1.25, accent: "mod" },
  { id: "rctrl", label: "Ctrl", bubble: "Ctrl", row: 5, rowY: 5.25, uStart: 13.75, uWidth: 1.25, accent: "mod" },
  { id: "left", label: "←", bubble: "←", row: 5, rowY: 5.25, uStart: NAV_X, uWidth: 1, accent: "mod" },
  { id: "down", label: "↓", bubble: "↓", row: 5, rowY: 5.25, uStart: NAV_X + 1, uWidth: 1, accent: "mod" },
  { id: "right", label: "→", bubble: "→", row: 5, rowY: 5.25, uStart: NAV_X + 2, uWidth: 1, accent: "mod" },
  { id: "np_0", label: "0", bubble: "Num0", row: 5, rowY: 5.25, uStart: NUM108_X, uWidth: 2 },
  { id: "np_dot", label: ".", bubble: "Num.", row: 5, rowY: 5.25, uStart: NUM108_X + 2, uWidth: 1 },
];

export const KEYBOARD_LAYOUTS: Record<KeyboardLayoutId, KeyboardLayoutDef> = {
  "65": { id: "65", totalUnits: 15, totalRows: 5, keys: KEYBOARD_KEYS_65 },
  "98": { id: "98", totalUnits: 19.5, totalRows: 6.25, keys: KEYBOARD_KEYS_98 },
  "108": { id: "108", totalUnits: 22.7, totalRows: 6.25, keys: KEYBOARD_KEYS_108 },
};

const KEY_MAPS: Record<KeyboardLayoutId, Map<string, KeySpec>> = {
  "65": new Map(KEYBOARD_KEYS_65.map((k) => [k.id, k])),
  "98": new Map(KEYBOARD_KEYS_98.map((k) => [k.id, k])),
  "108": new Map(KEYBOARD_KEYS_108.map((k) => [k.id, k])),
};

const FALLBACK_65: Record<string, { target: string; bubble: string }> = {
  grave: { target: "esc", bubble: "`" },
  f1: { target: "1", bubble: "F1" },
  f2: { target: "2", bubble: "F2" },
  f3: { target: "3", bubble: "F3" },
  f4: { target: "4", bubble: "F4" },
  f5: { target: "5", bubble: "F5" },
  f6: { target: "6", bubble: "F6" },
  f7: { target: "7", bubble: "F7" },
  f8: { target: "8", bubble: "F8" },
  f9: { target: "9", bubble: "F9" },
  f10: { target: "0", bubble: "F10" },
  f11: { target: "minus", bubble: "F11" },
  f12: { target: "equal", bubble: "F12" },
  del: { target: "bs", bubble: "Del" },
  ins: { target: "bslash", bubble: "Ins" },
  home: { target: "bslash", bubble: "Home" },
  end: { target: "left", bubble: "End" },
  pgup: { target: "up", bubble: "PgUp" },
  pgdn: { target: "down", bubble: "PgDn" },
  rctrl: { target: "ralt", bubble: "Ctrl" },
  rwin: { target: "lwin", bubble: "Win" },
  menu: { target: "ralt", bubble: "Menu" },
  np_0: { target: "0", bubble: "Num0" },
  np_1: { target: "1", bubble: "Num1" },
  np_2: { target: "2", bubble: "Num2" },
  np_3: { target: "3", bubble: "Num3" },
  np_4: { target: "4", bubble: "Num4" },
  np_5: { target: "5", bubble: "Num5" },
  np_6: { target: "6", bubble: "Num6" },
  np_7: { target: "7", bubble: "Num7" },
  np_8: { target: "8", bubble: "Num8" },
  np_9: { target: "9", bubble: "Num9" },
  np_dot: { target: "dot", bubble: "Num." },
  np_div: { target: "slash", bubble: "Num/" },
  np_mul: { target: "8", bubble: "Num*" },
  np_sub: { target: "minus", bubble: "Num-" },
  np_add: { target: "equal", bubble: "Num+" },
  np_ent: { target: "enter", bubble: "Num↵" },
};

const FALLBACK_98: Record<string, { target: string; bubble: string }> = {
  home: { target: "np_7", bubble: "Home" },
  end: { target: "np_1", bubble: "End" },
  rwin: { target: "fn", bubble: "Win" },
  menu: { target: "fn", bubble: "Menu" },
};

export function normalizeKeyboardLayout(raw: unknown): KeyboardLayoutId {
  return raw === "98" || raw === "108" ? raw : "65";
}

export function getKeyboardLayout(layoutId: KeyboardLayoutId): KeyboardLayoutDef {
  return KEYBOARD_LAYOUTS[layoutId] ?? KEYBOARD_LAYOUTS["65"];
}

export function resolveKeyInLayout(
  keyId: string | undefined,
  layoutId: KeyboardLayoutId,
): { spec: KeySpec; bubble: string } | null {
  if (!keyId) return null;
  const direct = KEY_MAPS[layoutId].get(keyId);
  if (direct) return { spec: direct, bubble: direct.bubble };

  if (layoutId === "65") {
    const fb = FALLBACK_65[keyId];
    if (fb) {
      const target = KEY_MAPS["65"].get(fb.target);
      if (target) return { spec: target, bubble: fb.bubble };
    }
  } else if (layoutId === "98") {
    const fb = FALLBACK_98[keyId];
    if (fb) {
      const target = KEY_MAPS["98"].get(fb.target);
      if (target) return { spec: target, bubble: fb.bubble };
    }
  }
  return null;
}
