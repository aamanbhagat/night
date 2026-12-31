import katex from "katex";
import { marked } from "marked";
import { renderInlineCloze } from "./cloze";
import { renderMermaidSvg, renderPlotSvg, sanitizeSvg } from "./diagrams";
import { esc } from "./util";

marked.setOptions({ gfm: true, breaks: true });

export type MarkdownOptions = {
  resolveLink?: (target: string) => { id: string; title: string; done?: boolean } | undefined;
  enableCloze?: boolean;
};

function renderKatex(tex: string, display: boolean): string {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false });
  } catch {
    return tex;
  }
}

function runnableLang(lang: string): "js" | "py" | "rs" | null {
  const clean = lang.trim().toLowerCase();
  if (clean === "js" || clean === "javascript" || clean === "mjs") return "js";
  if (clean === "py" || clean === "python" || clean === "python3") return "py";
  if (clean === "rs" || clean === "rust") return "rs";
  return null;
}

function wrapCodeBlock(rawFence: string): string {
  const match = rawFence.match(/^```([^\n`]*)\n([\s\S]*?)```$/);
  if (!match) return marked.parse(rawFence, { async: false }) as string;
  const lang = match[1].trim();
  const body = match[2];
  const lower = lang.toLowerCase();

  if (lower === "mermaid") return renderMermaidSvg(body);
  if (lower === "plot") return renderPlotSvg(body);
  if (lower === "svg") return sanitizeSvg(body);

  const runTarget = runnableLang(lower);
  const rendered = marked.parse(rawFence, { async: false }) as string;
  if (!runTarget) return rendered;

  const encoded = encodeURIComponent(body.replace(/\n$/, ""));
  return `<div class="code-card">
    <div class="code-card-head">
      <span>${esc(lang || runTarget)}</span>
      <button type="button" class="mini" data-run-snippet="${runTarget}" data-code="${esc(encoded)}">Run in playground →</button>
    </div>
    ${rendered}
  </div>`;
}

export function renderMath(source: string): string {
  return source
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex: string) => renderKatex(tex.trim(), true))
    .replace(/\$([^$\n]+?)\$/g, (_, tex: string) => renderKatex(tex.trim(), false));
}

export function renderMarkdown(source: string, options: MarkdownOptions = {}): string {
  const slots: string[] = [];
  const stash = (html: string) => {
    const key = `@@MATH${slots.length}@@`;
    slots.push(html);
    return key;
  };

  let text = source.replace(/```[\s\S]*?```/g, (block) => stash(block));
  text = text.replace(/`[^`]+`/g, (block) => stash(block));
  text = text.replace(/\$\$([\s\S]+?)\$\$/g, (_, tex: string) => stash(renderKatex(tex.trim(), true)));
  text = text.replace(/\$([^$\n]+?)\$/g, (_, tex: string) => stash(renderKatex(tex.trim(), false)));

  // Convert [[wikilinks]] to internal links
  text = text.replace(/\[\[([^\]|#]+)(?:#([^\]|]+))?(?:\|([^\]]+))?\]\]/g, (_m, target: string, _hash: string | undefined, alias: string | undefined) => {
    const cleanTarget = target.trim();
    const label = (alias ?? cleanTarget).trim();
    const hit = options.resolveLink?.(cleanTarget);
    if (hit) {
      return stash(`<a class="wikilink${hit.done ? " done" : ""}" href="/item/${esc(hit.id)}">${esc(label)}</a>`);
    }
    return stash(`<a class="wikilink missing" href="/search?q=${encodeURIComponent(cleanTarget)}">${esc(label)}</a>`);
  });

  // Convert {{c1::answer}} cloze blanks when enabled (default true)
  if (options.enableCloze !== false) {
    text = text.replace(/\{\{(?:c\d+::)?([^}:]+?)(?:::([^}]+?))?\}\}/g, (match) => stash(renderInlineCloze(match)));
  }

  let html = marked.parse(text, { async: false }) as string;
  slots.forEach((value, index) => {
    const key = `@@MATH${index}@@`;
    if (value.startsWith("```")) {
      html = html.replace(key, wrapCodeBlock(value));
    } else if (value.startsWith("`")) {
      html = html.replace(key, marked.parse(value, { async: false }) as string);
    } else {
      html = html.replace(key, value);
    }
  });
  return html;
}

export type LessonHeading = { id: string; text: string; level: 2 | 3 };

export function withHeadingIds(html: string): { html: string; headings: LessonHeading[] } {
  const headings: LessonHeading[] = [];
  const next = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_all, level: string, inner: string) => {
    const text = inner.replace(/<[^>]+>/g, "").trim();
    const id = `h-${headings.length + 1}`;
    headings.push({ id, text, level: level === "3" ? 3 : 2 });
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
  return { html: next, headings };
}

export function renderInline(source: string): string {
  return renderMath(source.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;"));
}
