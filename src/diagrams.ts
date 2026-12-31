import { esc } from "./util";

/**
 * Lightweight, offline SVG diagram and interactive function plot renderers
 * styled in night's brutalist ink/paper/orange palette.
 * Zero external CDNs and zero eval/Function calls.
 */

type Token = { type: "num" | "id" | "op" | "lp" | "rp"; val: string };

function tokenizeMath(expr: string): Token[] {
  const tokens: Token[] = [];
  let i = 0;
  while (i < expr.length) {
    const ch = expr[i];
    if (/\s/.test(ch)) {
      i += 1;
      continue;
    }
    if (/[0-9.]/.test(ch)) {
      let num = "";
      while (i < expr.length && /[0-9.]/.test(expr[i])) num += expr[i++];
      tokens.push({ type: "num", val: num });
      continue;
    }
    if (/[a-zA-Z_]/.test(ch)) {
      let id = "";
      while (i < expr.length && /[a-zA-Z0-9_]/.test(expr[i])) id += expr[i++];
      tokens.push({ type: "id", val: id.toLowerCase() });
      continue;
    }
    if (ch === "(") {
      tokens.push({ type: "lp", val: ch });
      i += 1;
      continue;
    }
    if (ch === ")") {
      tokens.push({ type: "rp", val: ch });
      i += 1;
      continue;
    }
    if ("+-*/^".includes(ch)) {
      tokens.push({ type: "op", val: ch });
      i += 1;
      continue;
    }
    i += 1;
  }
  return tokens;
}

const MATH_FNS: Record<string, (v: number) => number> = {
  sin: Math.sin,
  cos: Math.cos,
  tan: Math.tan,
  asin: Math.asin,
  acos: Math.acos,
  atan: Math.atan,
  sinh: Math.sinh,
  cosh: Math.cosh,
  tanh: Math.tanh,
  exp: Math.exp,
  ln: Math.log,
  log: Math.log10,
  sqrt: Math.sqrt,
  abs: Math.abs,
  floor: Math.floor,
  ceil: Math.ceil,
};

export function compileMathExpr(raw: string): (x: number) => number {
  const cleaned = raw.replace(/^\s*y\s*=\s*/i, "").replace(/^\s*f\s*\(\s*x\s*\)\s*=\s*/i, "").trim();
  const tokens = tokenizeMath(cleaned);
  return (x: number) => {
    let pos = 0;
    const peek = () => tokens[pos];
    const eat = () => tokens[pos++];

    function parseExpr(): number {
      let left = parseTerm();
      while (peek()?.type === "op" && (peek()?.val === "+" || peek()?.val === "-")) {
        const op = eat()!.val;
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }

    function parseTerm(): number {
      let left = parsePow();
      while (peek()?.type === "op" && (peek()?.val === "*" || peek()?.val === "/")) {
        const op = eat()!.val;
        const right = parsePow();
        left = op === "*" ? left * right : left / right;
      }
      return left;
    }

    function parsePow(): number {
      const base = parseUnary();
      if (peek()?.type === "op" && peek()?.val === "^") {
        eat();
        return Math.pow(base, parsePow());
      }
      return base;
    }

    function parseUnary(): number {
      if (peek()?.type === "op" && peek()?.val === "-") {
        eat();
        return -parseUnary();
      }
      if (peek()?.type === "op" && peek()?.val === "+") {
        eat();
        return parseUnary();
      }
      return parsePrimary();
    }

    function parsePrimary(): number {
      const tok = eat();
      if (!tok) return NaN;
      if (tok.type === "num") return Number(tok.val);
      if (tok.type === "lp") {
        const val = parseExpr();
        if (peek()?.type === "rp") eat();
        return val;
      }
      if (tok.type === "id") {
        if (tok.val === "x") return x;
        if (tok.val === "pi") return Math.PI;
        if (tok.val === "e") return Math.E;
        const fn = MATH_FNS[tok.val];
        if (fn && peek()?.type === "lp") {
          eat();
          const arg = parseExpr();
          if (peek()?.type === "rp") eat();
          return fn(arg);
        }
      }
      return NaN;
    }

    const val = parseExpr();
    return Number.isFinite(val) ? val : NaN;
  };
}

export function renderPlotSvg(source: string): string {
  const lines = source.split("\n").map((l) => l.trim()).filter(Boolean);
  let title = "";
  let xMin = -5;
  let xMax = 5;
  const exprs: string[] = [];

  for (const line of lines) {
    if (/^title:/i.test(line)) {
      title = line.replace(/^title:/i, "").trim();
    } else if (/^(range|domain|x):/i.test(line)) {
      const nums = line.match(/-?\d+(?:\.\d+)?/g);
      if (nums && nums.length >= 2) {
        xMin = Number(nums[0]);
        xMax = Number(nums[1]);
      }
    } else {
      exprs.push(line);
    }
  }
  if (!exprs.length) return `<pre><code>${esc(source)}</code></pre>`;
  if (xMax <= xMin) {
    xMin = -5;
    xMax = 5;
  }

  const width = 560;
  const height = 240;
  const pad = 34;
  const samples = 180;
  const colors = ["var(--hot)", "var(--ink)", "#2f6f4e", "#3b5998"];

  const series = exprs.slice(0, 4).map((expr) => {
    const fn = compileMathExpr(expr);
    const pts: Array<{ x: number; y: number }> = [];
    for (let i = 0; i <= samples; i += 1) {
      const x = xMin + ((xMax - xMin) * i) / samples;
      const y = fn(x);
      if (Number.isFinite(y) && Math.abs(y) < 1e4) pts.push({ x, y });
      else pts.push({ x, y: NaN });
    }
    return { expr, pts };
  });

  const validYs = series.flatMap((s) => s.pts.map((p) => p.y).filter(Number.isFinite));
  let yMin = validYs.length ? Math.min(...validYs) : -1;
  let yMax = validYs.length ? Math.max(...validYs) : 1;
  if (yMin === yMax) {
    yMin -= 1;
    yMax += 1;
  }
  const yPad = (yMax - yMin) * 0.1;
  yMin -= yPad;
  yMax += yPad;

  const mapX = (x: number) => pad + ((x - xMin) / (xMax - xMin)) * (width - pad * 2);
  const mapY = (y: number) => height - pad - ((y - yMin) / (yMax - yMin)) * (height - pad * 2);

  const axisX = yMin <= 0 && yMax >= 0 ? mapY(0) : height - pad;
  const axisY = xMin <= 0 && xMax >= 0 ? mapX(0) : pad;

  const gridLines: string[] = [];
  for (let i = 0; i <= 4; i += 1) {
    const gx = pad + ((width - pad * 2) * i) / 4;
    const gy = pad + ((height - pad * 2) * i) / 4;
    const xv = xMin + ((xMax - xMin) * i) / 4;
    const yv = yMax - ((yMax - yMin) * i) / 4;
    gridLines.push(`<line x1="${gx.toFixed(1)}" y1="${pad}" x2="${gx.toFixed(1)}" y2="${height - pad}" stroke="var(--soft)" stroke-width="1"/>`);
    gridLines.push(`<text x="${gx.toFixed(1)}" y="${height - pad + 14}" font-size="10" fill="var(--muted)" text-anchor="middle">${xv.toFixed(1)}</text>`);
    gridLines.push(`<line x1="${pad}" y1="${gy.toFixed(1)}" x2="${width - pad}" y2="${gy.toFixed(1)}" stroke="var(--soft)" stroke-width="1"/>`);
    gridLines.push(`<text x="${pad - 6}" y="${(gy + 3).toFixed(1)}" font-size="10" fill="var(--muted)" text-anchor="end">${yv.toFixed(1)}</text>`);
  }

  const paths = series.map((s, idx) => {
    let d = "";
    let pen = false;
    for (const p of s.pts) {
      if (!Number.isFinite(p.y)) {
        pen = false;
        continue;
      }
      d += `${pen ? "L" : "M"}${mapX(p.x).toFixed(1)},${mapY(p.y).toFixed(1)} `;
      pen = true;
    }
    return `<path d="${d.trim()}" fill="none" stroke="${colors[idx % colors.length]}" stroke-width="2"/>`;
  });

  const legend = series
    .map((s, idx) => `<span class="plot-key"><i style="background:${colors[idx % colors.length]}"></i>${esc(s.expr)}</span>`)
    .join("");

  return `<figure class="diagram-box plot-box" data-plot data-xmin="${xMin}" data-xmax="${xMax}" data-ymin="${yMin.toFixed(4)}" data-ymax="${yMax.toFixed(4)}" data-expr="${esc(exprs[0])}">
    <div class="diagram-head">
      <span>${esc(title || "// plot")}</span>
      <span class="plot-readout" data-plot-readout>hover to inspect</span>
    </div>
    <svg viewBox="0 0 ${width} ${height}" class="plot-svg" role="img" aria-label="${esc(title || exprs.join(", "))}">
      ${gridLines.join("")}
      <line x1="${pad}" y1="${axisX.toFixed(1)}" x2="${width - pad}" y2="${axisX.toFixed(1)}" stroke="var(--ink)" stroke-width="1.2"/>
      <line x1="${axisY.toFixed(1)}" y1="${pad}" x2="${axisY.toFixed(1)}" y2="${height - pad}" stroke="var(--ink)" stroke-width="1.2"/>
      ${paths.join("")}
      <line data-plot-cursor x1="0" y1="${pad}" x2="0" y2="${height - pad}" stroke="var(--muted)" stroke-dasharray="3 3" visibility="hidden"/>
      <circle data-plot-dot cx="0" cy="0" r="4" fill="var(--hot)" stroke="var(--ink)" stroke-width="1.2" visibility="hidden"/>
    </svg>
    <figcaption class="plot-legend">${legend}</figcaption>
  </figure>`;
}

export function renderMermaidSvg(source: string): string {
  const lines = source
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line && !line.startsWith("%%"));
  if (!lines.length) return `<pre><code>${esc(source)}</code></pre>`;

  const header = lines[0].toLowerCase();
  if (header.startsWith("sequencediagram")) {
    return renderSequenceSvg(lines.slice(1));
  }

  // Flowchart / graph / stateDiagram
  const horizontal = /\b(lr|rl)\b/i.test(header);
  const nodes = new Map<string, { id: string; label: string }>();
  const edges: Array<{ from: string; to: string; label: string }> = [];

  const ensureNode = (raw: string): string => {
    const clean = raw.trim();
    const match = clean.match(/^([A-Za-z0-9_.-]+)(?:\s*(?:\[([^\]]+)\]|\(([^)]+)\)|\{([^}]+)\}|"([^"]+)"))?/);
    if (!match) {
      const id = clean.replace(/[^A-Za-z0-9_]/g, "_").slice(0, 24) || "n";
      if (!nodes.has(id)) nodes.set(id, { id, label: clean.slice(0, 32) });
      return id;
    }
    const id = match[1];
    const label = (match[2] ?? match[3] ?? match[4] ?? match[5] ?? id).replace(/^"|"$/g, "").trim();
    if (!nodes.has(id)) nodes.set(id, { id, label });
    else if (label !== id) nodes.set(id, { id, label });
    return id;
  };

  for (const line of lines.slice(1)) {
    const arrow = line.match(/^(.+?)\s*(?:--+>?|==+>?|\.\.+>?|->)\s*(?:\|([^|]+)\|)?\s*(.+)$/);
    if (arrow) {
      const from = ensureNode(arrow[1]);
      const to = ensureNode(arrow[3]);
      edges.push({ from, to, label: (arrow[2] ?? "").trim() });
    } else if (/^[A-Za-z0-9_.-]+\s*[\[(\{]/.test(line)) {
      ensureNode(line);
    }
  }

  const nodeList = [...nodes.values()];
  if (!nodeList.length) return `<figure class="diagram-box"><div class="diagram-head"><span>// diagram</span></div><pre class="diagram-raw">${esc(source)}</pre></figure>`;

  const boxW = 148;
  const boxH = 44;
  const gap = 52;
  const pad = 28;
  const width = horizontal ? pad * 2 + nodeList.length * boxW + (nodeList.length - 1) * gap : Math.max(380, pad * 2 + boxW + 120);
  const height = horizontal ? 180 : pad * 2 + nodeList.length * boxH + (nodeList.length - 1) * gap;

  const pos = new Map<string, { x: number; y: number }>();
  nodeList.forEach((node, idx) => {
    if (horizontal) {
      pos.set(node.id, { x: pad + idx * (boxW + gap), y: (height - boxH) / 2 });
    } else {
      pos.set(node.id, { x: (width - boxW) / 2, y: pad + idx * (boxH + gap) });
    }
  });

  const edgeSvgs = edges.map((e) => {
    const a = pos.get(e.from);
    const b = pos.get(e.to);
    if (!a || !b) return "";
    const x1 = horizontal ? a.x + boxW : a.x + boxW / 2;
    const y1 = horizontal ? a.y + boxH / 2 : a.y + boxH;
    const x2 = horizontal ? b.x : b.x + boxW / 2;
    const y2 = horizontal ? b.y + boxH / 2 : b.y;
    const mx = (x1 + x2) / 2;
    const my = (y1 + y2) / 2;
    const lbl = e.label ? `<rect x="${mx - 28}" y="${my - 9}" width="56" height="16" fill="var(--card)"/><text x="${mx}" y="${my + 3}" font-size="10" fill="var(--muted)" text-anchor="middle">${esc(e.label)}</text>` : "";
    return `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="var(--ink)" stroke-width="1.5" marker-end="url(#night-arrow)"/>${lbl}`;
  });

  const nodeSvgs = nodeList.map((node, idx) => {
    const p = pos.get(node.id)!;
    const fill = idx === 0 ? "var(--hot)" : "var(--card)";
    const text = node.label.length > 18 ? `${node.label.slice(0, 17)}…` : node.label;
    return `<g>
      <rect x="${p.x + 3}" y="${p.y + 3}" width="${boxW}" height="${boxH}" fill="var(--ink)"/>
      <rect x="${p.x}" y="${p.y}" width="${boxW}" height="${boxH}" fill="${fill}" stroke="var(--ink)" stroke-width="1.5"/>
      <text x="${p.x + boxW / 2}" y="${p.y + boxH / 2 + 4}" font-size="11.5" font-weight="700" fill="var(--ink)" text-anchor="middle">${esc(text)}</text>
    </g>`;
  });

  return `<figure class="diagram-box">
    <div class="diagram-head"><span>// mermaid diagram</span><span>${nodeList.length} nodes · ${edges.length} edges</span></div>
    <div class="diagram-scroll">
      <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" role="img" aria-label="diagram">
        <defs>
          <marker id="night-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto">
            <path d="M0,0 L8,4 L0,8 Z" fill="var(--ink)"/>
          </marker>
        </defs>
        ${edgeSvgs.join("")}
        ${nodeSvgs.join("")}
      </svg>
    </div>
  </figure>`;
}

function renderSequenceSvg(lines: string[]): string {
  const actors: string[] = [];
  const msgs: Array<{ from: string; to: string; text: string }> = [];
  const addActor = (name: string) => {
    const clean = name.trim();
    if (clean && !actors.includes(clean)) actors.push(clean);
  };
  for (const line of lines) {
    const p = line.match(/^participant\s+(.+)$/i);
    if (p) {
      addActor(p[1]);
      continue;
    }
    const m = line.match(/^([^:-]+?)\s*-+>>?\s*([^:]+?)\s*:\s*(.+)$/);
    if (m) {
      addActor(m[1]);
      addActor(m[2]);
      msgs.push({ from: m[1].trim(), to: m[2].trim(), text: m[3].trim() });
    }
  }
  if (!actors.length) return `<figure class="diagram-box"><div class="diagram-head"><span>// sequence</span></div></figure>`;
  const colW = 150;
  const pad = 28;
  const width = Math.max(360, pad * 2 + actors.length * colW);
  const height = 84 + msgs.length * 46 + 24;
  const cx = (name: string) => pad + actors.indexOf(name) * colW + colW / 2;

  const lifelines = actors
    .map((a) => {
      const x = cx(a);
      return `<rect x="${x - 54}" y="18" width="108" height="32" fill="var(--card)" stroke="var(--ink)" stroke-width="1.5"/>
        <text x="${x}" y="38" font-size="11" font-weight="700" fill="var(--ink)" text-anchor="middle">${esc(a)}</text>
        <line x1="${x}" y1="50" x2="${x}" y2="${height - 16}" stroke="var(--muted)" stroke-dasharray="4 4"/>`;
    })
    .join("");

  const arrows = msgs
    .map((m, i) => {
      const y = 84 + i * 46;
      const x1 = cx(m.from);
      const x2 = cx(m.to);
      return `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="var(--hot)" stroke-width="1.8" marker-end="url(#night-seq-arrow)"/>
        <text x="${(x1 + x2) / 2}" y="${y - 6}" font-size="10.5" fill="var(--ink)" text-anchor="middle">${esc(m.text)}</text>`;
    })
    .join("");

  return `<figure class="diagram-box">
    <div class="diagram-head"><span>// sequence diagram</span></div>
    <div class="diagram-scroll">
      <svg viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
        <defs><marker id="night-seq-arrow" markerWidth="8" markerHeight="8" refX="7" refY="4" orient="auto"><path d="M0,0 L8,4 L0,8 Z" fill="var(--hot)"/></marker></defs>
        ${lifelines}
        ${arrows}
      </svg>
    </div>
  </figure>`;
}

export function sanitizeSvg(raw: string): string {
  const safe = raw
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/\son[a-z]+\s*=\s*"[^"]*"/gi, "")
    .replace(/\son[a-z]+\s*=\s*'[^']*'/gi, "")
    .replace(/javascript:/gi, "");
  return `<figure class="diagram-box"><div class="diagram-head"><span>// diagram</span></div><div class="diagram-scroll">${safe}</div></figure>`;
}

export function bindPlots(root: ParentNode): void {
  root.querySelectorAll<HTMLElement>("[data-plot]").forEach((fig) => {
    const svg = fig.querySelector<SVGSVGElement>(".plot-svg");
    const readout = fig.querySelector("[data-plot-readout]");
    const cursor = fig.querySelector<SVGLineElement>("[data-plot-cursor]");
    const dot = fig.querySelector<SVGCircleElement>("[data-plot-dot]");
    if (!svg || !readout || !cursor || !dot) return;

    const xMin = Number(fig.dataset.xmin);
    const xMax = Number(fig.dataset.xmax);
    const yMin = Number(fig.dataset.ymin);
    const yMax = Number(fig.dataset.ymax);
    const fn = compileMathExpr(fig.dataset.expr || "");
    const width = 560;
    const height = 240;
    const pad = 34;

    svg.addEventListener("mousemove", (event) => {
      const rect = svg.getBoundingClientRect();
      const sx = ((event.clientX - rect.left) / rect.width) * width;
      const clampedX = Math.max(pad, Math.min(width - pad, sx));
      const x = xMin + ((clampedX - pad) / (width - pad * 2)) * (xMax - xMin);
      const y = fn(x);
      if (!Number.isFinite(y)) return;
      const sy = height - pad - ((y - yMin) / (yMax - yMin)) * (height - pad * 2);
      cursor.setAttribute("x1", clampedX.toFixed(1));
      cursor.setAttribute("x2", clampedX.toFixed(1));
      cursor.setAttribute("visibility", "visible");
      dot.setAttribute("cx", clampedX.toFixed(1));
      dot.setAttribute("cy", Math.max(pad, Math.min(height - pad, sy)).toFixed(1));
      dot.setAttribute("visibility", "visible");
      readout.textContent = `x=${x.toFixed(2)}, y=${y.toFixed(3)}`;
    });

    svg.addEventListener("mouseleave", () => {
      cursor.setAttribute("visibility", "hidden");
      dot.setAttribute("visibility", "hidden");
      readout.textContent = "hover to inspect";
    });
  });
}
