import { Fragment, type ReactNode } from "react";
import { inline } from "./mdInline";
import { FENCE, H, HR, LIST, isStart, isTableStart, splitRow, tableAligns } from "./mdBlocks";

function join(buf: string[], p: string): ReactNode {
  return buf.map((l, i) => (
    <Fragment key={i}>
      {i > 0 && <br />}
      {inline(l, `${p}-${i}`)}
    </Fragment>
  ));
}

export default function Markdown({ text }: { text: string }) {
  const lines = text.split(/\r?\n/);
  const out: ReactNode[] = [];
  let i = 0;
  let key = 0;

  while (i < lines.length) {
    const line = lines[i];
    const h = H.exec(line);
    if (FENCE.test(line)) {
      const buf: string[] = [];
      for (i++; i < lines.length && !FENCE.test(lines[i]); i++) buf.push(lines[i]);
      i++;
      out.push(<pre key={key++} className="md-pre"><code>{buf.join("\n")}</code></pre>);
    } else if (!line.trim()) {
      i++;
    } else if (h) {
      const n = Math.min(h[1].length, 4);
      const cls = `md-h md-h${n}`;
      const k = key++;
      const c = inline(h[2], `h${k}`);
      if (n === 1) out.push(<h1 key={k} className={cls}>{c}</h1>);
      else if (n === 2) out.push(<h2 key={k} className={cls}>{c}</h2>);
      else if (n === 3) out.push(<h3 key={k} className={cls}>{c}</h3>);
      else out.push(<h4 key={k} className={cls}>{c}</h4>);
      i++;
    } else if (HR.test(line)) {
      out.push(<hr key={key++} className="md-hr" />);
      i++;
    } else if (isTableStart(lines, i)) {
      const head = splitRow(lines[i]);
      const aligns = tableAligns(lines[i + 1]);
      const k = key++;
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|") && !isStart(lines[i])) {
        rows.push(splitRow(lines[i]));
        i++;
      }
      out.push(
        <div key={k} className="md-table-wrap">
          <table className="md-table">
            <thead>
              <tr>
                {head.map((c, j) => (
                  <th key={j} className="md-th" style={{ textAlign: aligns[j] }}>
                    {inline(c, `th${k}-${j}`)}
                  </th>
                ))}
              </tr>
            </thead>
            {rows.length > 0 && (
              <tbody>
                {rows.map((r, ri) => (
                  <tr key={ri}>
                    {head.map((_, j) => (
                      <td key={j} className="md-td" style={{ textAlign: aligns[j] }}>
                        {r[j] !== undefined ? inline(r[j], `td${k}-${ri}-${j}`) : ""}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>,
      );
    } else if (/^\s*>\s?/.test(line)) {
      const buf: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, ""));
      out.push(<blockquote key={key++} className="md-quote">{join(buf, `q${key}`)}</blockquote>);
    } else if (LIST.test(line)) {
      const ordered = /^\d+[.)]\s/.test(line.trim());
      const items: ReactNode[] = [];
      let m: RegExpExecArray | null;
      while (i < lines.length && (m = LIST.exec(lines[i]))) {
        items.push(<li key={items.length} className="md-li">{inline(m[2], `l${key}-${items.length}`)}</li>);
        i++;
        if (i < lines.length && /^\s{2,}\S/.test(lines[i]) && !LIST.test(lines[i])) {
          items.push(<div key={items.length} className="md-li md-sub">{inline(lines[i++].trim(), `ls${key}-${items.length}`)}</div>);
        }
      }
      out.push(ordered
        ? <ol key={key++} className="md-list md-ol">{items}</ol>
        : <ul key={key++} className="md-list md-ul">{items}</ul>);
    } else {
      const para: string[] = [];
      while (i < lines.length && lines[i].trim() && (para.length === 0 || (!isStart(lines[i]) && !isTableStart(lines, i)))) para.push(lines[i++]);
      out.push(<p key={key++} className="md-p">{join(para, `p${key}`)}</p>);
    }
  }
  return <div className="md">{out}</div>;
}
