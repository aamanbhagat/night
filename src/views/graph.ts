import { listChapters, listItems, listMarks, listSubjects } from "../db";
import { wrapSvgLines } from "../diagrams";
import { buildConceptGraph } from "../graph";
import { esc } from "../util";

export async function renderGraph(selectedSubject = ""): Promise<string> {
  const [subjects, chapters, items, marks] = await Promise.all([
    listSubjects(),
    listChapters(),
    listItems(),
    listMarks(),
  ]);
  const graph = buildConceptGraph(subjects, chapters, items, marks);
  const linkedNodes = graph.nodes.filter((n) => n.outgoing.length || n.incoming.length);
  const pool = selectedSubject
    ? linkedNodes.filter((n) => n.subjectName.toLowerCase() === selectedSubject.toLowerCase())
    : linkedNodes;
  const shown = (pool.length ? pool : graph.nodes.slice(0, 18)).slice(0, 24);
  const shownIds = new Set(shown.map((n) => n.item.id));
  const shownEdges = graph.edges.filter((e) => shownIds.has(e.from) && shownIds.has(e.to));

  const fontSize = 10.5;
  const lineH = 14;
  const nodeMeta = shown.map((n) => {
    const lines = wrapSvgLines(n.item.title, 24);
    const longest = lines.reduce((m, l) => Math.max(m, l.length), 0);
    const bw = Math.max(136, Math.ceil(longest * fontSize * 0.65) + 22);
    const bh = Math.max(36, lines.length * lineH + 16);
    return { n, lines, bw, bh };
  });
  const maxBw = nodeMeta.reduce((m, x) => Math.max(m, x.bw), 136);
  const maxBh = nodeMeta.reduce((m, x) => Math.max(m, x.bh), 36);

  const cols = 4;
  const rows = Math.max(1, Math.ceil(shown.length / cols));
  const w =
    shownEdges.length === 0
      ? Math.max(960, cols * (maxBw + 28) + 60)
      : Math.max(1060, maxBw * 4 + 220);
  const h =
    shownEdges.length === 0
      ? Math.max(460, rows * (maxBh + 34) + 60)
      : Math.max(shown.length > 14 ? 680 : 560, maxBh * 6 + 180);
  const cx = w / 2;
  const cy = h / 2;
  const pos = new Map<string, { x: number; y: number }>();
  if (shownEdges.length === 0) {
    // Clean grid layout when there are no edges yet so nothing ever overlaps
    const padX = Math.max(110, maxBw / 2 + 28);
    const padY = Math.max(64, maxBh / 2 + 28);
    const stepX = cols > 1 ? (w - padX * 2) / (cols - 1) : 0;
    const stepY = rows > 1 ? (h - padY * 2) / (rows - 1) : 0;
    shown.forEach((n, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      pos.set(n.item.id, { x: padX + col * stepX, y: padY + row * stepY });
    });
  } else {
    // Dual elliptical rings for connected graphs
    const outerCount = shown.length > 12 ? Math.ceil(shown.length * 0.62) : shown.length;
    shown.forEach((n, i) => {
      const isOuter = i < outerCount;
      const count = isOuter ? outerCount : shown.length - outerCount;
      const idx = isOuter ? i : i - outerCount;
      const angle = (idx / Math.max(1, count)) * Math.PI * 2 - Math.PI / 2;
      const rx = isOuter ? w * 0.40 : w * 0.21;
      const ry = isOuter ? h * 0.40 : h * 0.20;
      pos.set(n.item.id, { x: cx + rx * Math.cos(angle), y: cy + ry * Math.sin(angle) });
    });
  }

  const edgeSvg = shownEdges
    .map((e) => {
      const a = pos.get(e.from);
      const b = pos.get(e.to);
      if (!a || !b) return "";
      const stroke = e.kind === "prereq" ? "var(--hot)" : "var(--ink)";
      const dash = e.kind === "prereq" ? "" : ' stroke-dasharray="4 3"';
      return `<line x1="${a.x.toFixed(1)}" y1="${a.y.toFixed(1)}" x2="${b.x.toFixed(1)}" y2="${b.y.toFixed(1)}" stroke="${stroke}" stroke-width="1.3"${dash} opacity="0.75" marker-end="url(#cg-arrow)"/>`;
    })
    .join("");

  const nodeSvg = nodeMeta
    .map(({ n, lines, bw, bh }) => {
      const p = pos.get(n.item.id)!;
      const fill = n.confidence === "solid" ? "#dcecc8" : n.confidence ? "#f3d2c4" : "var(--card)";
      const firstY = p.y - (lines.length * lineH) / 2 + fontSize;
      const tspans = lines
        .map((line, i) => `<tspan x="${p.x.toFixed(1)}" y="${(firstY + i * lineH).toFixed(1)}">${esc(line)}</tspan>`)
        .join("");
      return `<a href="/item/${esc(n.item.id)}">
        <g class="graph-node">
          <title>${esc(n.item.title)}</title>
          <rect x="${(p.x - bw / 2).toFixed(1)}" y="${(p.y - bh / 2).toFixed(1)}" width="${bw}" height="${bh}" fill="${fill}" stroke="var(--ink)" stroke-width="1.4"/>
          <text font-size="${fontSize}" font-weight="700" fill="var(--ink)" text-anchor="middle">${tspans}</text>
        </g>
      </a>`;
    })
    .join("");

  const subjectChips = [`<a class="mini${!selectedSubject ? " on" : ""}" href="/graph">all</a>`]
    .concat(
      subjects.map(
        (s) =>
          `<a class="mini${selectedSubject === s.name ? " on" : ""}" href="/graph?subject=${encodeURIComponent(s.name)}">${esc(s.name)}</a>`,
      ),
    )
    .join("");

  return `
    <p class="kicker">// concept graph</p>
    <h1>How topics <span>connect.</span></h1>
    <p class="sub">Write <code>[[Topic Name]]</code> or <code>Prerequisites: [[Topic A]], [[Topic B]]</code> inside any lesson or note to link concepts and flag unstudied prerequisites.</p>
    <div class="actions">${subjectChips}</div>
    <div class="panel graph-panel">
      <div class="fh"><span>${shown.length} nodes · ${shownEdges.length} edges</span><span>orange solid = prerequisite · dashed = wikilink</span></div>
      <div class="diagram-scroll">
        <svg viewBox="0 0 ${w} ${h}" class="graph-svg" role="img" aria-label="Concept graph">
          <defs><marker id="cg-arrow" markerWidth="7" markerHeight="7" refX="6" refY="3.5" orient="auto"><path d="M0,0 L7,3.5 L0,7 Z" fill="var(--ink)"/></marker></defs>
          ${edgeSvg}
          ${nodeSvg}
        </svg>
      </div>
    </div>
    ${
      !linkedNodes.length
        ? `<div class="empty">No <code>[[wikilinks]]</code> yet. Add one inside a note (for example, <code>Prerequisites: [[Vectors]]</code>) to build prerequisite alerts and graph edges.</div>`
        : `<section class="block"><p class="k">// connected topics</p><h2>Linked items</h2><ul class="list">${linkedNodes
            .slice(0, 20)
            .map(
              (n, i) =>
                `<li><a class="row" href="/item/${n.item.id}"><span class="num">${String(i + 1).padStart(2, "0")}</span><span><b>${esc(n.item.title)}</b><div class="muted">${esc(n.subjectName)} · ${n.outgoing.length} out · ${n.incoming.length} backlinks</div></span></a></li>`,
            )
            .join("")}</ul></section>`
    }
  `;
}
