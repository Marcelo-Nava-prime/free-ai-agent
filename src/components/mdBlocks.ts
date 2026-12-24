export const LIST = /^\s*([-*+•]|\d+[.)])\s+(.*)$/;
export const HR = /^\s*(---+|\*\*\*+|___+)\s*$/;
export const H = /^(#{1,6})\s+(.*?)\s*#*\s*$/;
export const FENCE = /^\s*```/;

export const isStart = (l: string): boolean =>
  FENCE.test(l) || H.test(l) || /^\s*>\s?/.test(l) || HR.test(l) || LIST.test(l);

/** Split a Markdown table row into trimmed cells (supports \| escapes and `code | spans`). */
export function splitRow(line: string): string[] {
  let s = line.trim();
  if (s.startsWith("|")) s = s.slice(1);
  if (s.endsWith("|") && !s.endsWith("\\|")) s = s.slice(0, -1);
  const cells: string[] = [];
  let cur = "";
  let inCode = false;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "\\" && s[i + 1] === "|") {
      cur += "|";
      i++;
      continue;
    }
    if (ch === "`") inCode = !inCode;
    if (ch === "|" && !inCode) {
      cells.push(cur.trim());
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}

const SEP_CELL = /^:?-{2,}:?$/;

/** True when lines[i] is a table header and lines[i + 1] is its separator row. */
export function isTableStart(lines: string[], i: number): boolean {
  const head = lines[i];
  const sep = lines[i + 1];
  if (!head || !sep || !sep.includes("|")) return false;
  const sepCells = splitRow(sep);
  if (sepCells.length === 0 || !sepCells.every((c) => SEP_CELL.test(c))) return false;
  return splitRow(head).length === sepCells.length;
}

/** left / center / right from the separator row; undefined keeps the default (left). */
export function tableAligns(sepLine: string): Array<"left" | "center" | "right" | undefined> {
  return splitRow(sepLine).map((c) => {
    const l = c.startsWith(":");
    const r = c.endsWith(":");
    if (l && r) return "center";
    if (r) return "right";
    if (l) return "left";
    return undefined;
  });
}
