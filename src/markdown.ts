import katex from "katex";
import { marked } from "marked";

marked.setOptions({ gfm: true, breaks: true });

function renderKatex(tex: string, display: boolean): string {
  try {
    return katex.renderToString(tex, { displayMode: display, throwOnError: false });
  } catch {
    return tex;
  }
}

export function renderMath(source: string): string {
  return source
    .replace(/\$\$([\s\S]+?)\$\$/g, (_, tex: string) => renderKatex(tex.trim(), true))
    .replace(/\$([^$\n]+?)\$/g, (_, tex: string) => renderKatex(tex.trim(), false));
}

export function renderMarkdown(source: string): string {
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

  let html = marked.parse(text, { async: false }) as string;
  slots.forEach((value, index) => {
    const key = `@@MATH${index}@@`;
    if (value.startsWith("```") || value.startsWith("`")) {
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
