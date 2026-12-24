import type { ReactNode } from "react";

const SRC =
  "(`[^`\\n]+`)|(\\*\\*[^*\\n]+\\*\\*)|(__[^_\\n]+__)|(~~[^~\\n]+~~)|(\\*[^*\\n]+\\*)|(\\b_[^_\\n]+_\\b)|(\\[[^\\]\\n]+\\]\\((https?:\\/\\/[^)\\s]+)\\))";

export function inline(text: string, prefix = ""): ReactNode[] {
  const re = new RegExp(SRC, "g");
  const nodes: ReactNode[] = [];
  let last = 0;
  let k = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) nodes.push(text.slice(last, m.index));
    const tok = m[0];
    const key = `${prefix}i${k++}`;
    if (m[1]) {
      nodes.push(<code key={key} className="md-code">{tok.slice(1, -1)}</code>);
    } else if (m[2] || m[3]) {
      nodes.push(<strong key={key}>{inline(tok.slice(2, -2), key)}</strong>);
    } else if (m[4]) {
      nodes.push(<del key={key}>{inline(tok.slice(2, -2), key)}</del>);
    } else if (m[5] || m[6]) {
      nodes.push(<em key={key}>{inline(tok.slice(1, -1), key)}</em>);
    } else if (m[7]) {
      const link = /^\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)$/.exec(tok);
      if (link) {
        nodes.push(
          <a key={key} href={link[2]} target="_blank" rel="noopener noreferrer" className="md-link">
            {link[1]}
          </a>,
        );
      } else {
        nodes.push(tok);
      }
    }
    last = m.index + tok.length;
  }
  if (last < text.length) nodes.push(text.slice(last));
  return nodes;
}
