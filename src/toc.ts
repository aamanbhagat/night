import { t } from "./i18n";
import type { LessonHeading } from "./markdown";
import { esc } from "./util";

type TocGroup = { heading: LessonHeading; children: LessonHeading[] };

let tocObserver: IntersectionObserver | null = null;
let tocScroll: (() => void) | null = null;

function tocOpen(): boolean {
  try {
    return sessionStorage.getItem("night-toc") !== "0";
  } catch {
    return true;
  }
}

function displayTitle(text: string): string {
  return text.replace(/^\d+\.\s+/, "").trim() || text;
}

function groupHeadings(headings: LessonHeading[]): TocGroup[] {
  const groups: TocGroup[] = [];
  for (const heading of headings) {
    if (heading.level === 2 || groups.length === 0) {
      groups.push({ heading, children: [] });
      continue;
    }
    groups[groups.length - 1].children.push(heading);
  }
  return groups;
}

function linkHtml(heading: LessonHeading, index: string, nested: boolean): string {
  return `<a href="#${esc(heading.id)}" data-toc-link="${esc(heading.id)}">
    <span class="toc-n">${nested ? "" : esc(index)}</span>
    <span class="toc-text">${esc(displayTitle(heading.text))}</span>
  </a>`;
}

export function renderToc(headings: LessonHeading[], problems: { title: string }[] = []): string {
  const groups = groupHeadings(headings);
  if (problems.length) {
    groups.push({
      heading: { id: "lesson-problems", text: t("tocProblems"), level: 2 },
      children: problems.map((problem, index) => ({
        id: `lesson-problem-${index + 1}`,
        text: problem.title,
        level: 3 as const,
      })),
    });
  }
  if (!groups.length) return "";

  const open = tocOpen();
  const count = String(groups.length).padStart(2, "0");

  return `
    <details class="toc-panel" data-toc${open ? " open" : ""}>
      <summary class="toc-summary">
        <span class="toc-mark" aria-hidden="true"></span>
        <span class="toc-copy">
          <span class="k">${t("tocKicker")}</span>
          <span class="toc-title">${t("tocTitle")}</span>
          <span class="toc-now" data-toc-now></span>
        </span>
        <span class="toc-meta">
          <span class="toc-count">${count}</span>
          <span class="toc-fold" aria-hidden="true"></span>
        </span>
      </summary>
      <div class="toc-progress" aria-hidden="true"><i data-toc-progress></i></div>
      <nav class="toc" aria-label="${esc(t("tocTitle"))}">
        <ol class="toc-list">
          ${groups
            .map((group, index) => {
              const n = String(index + 1).padStart(2, "0");
              const kids = group.children
                .map(
                  (child) => `<li class="toc-item toc-h3">${linkHtml(child, "", true)}</li>`,
                )
                .join("");
              return `<li class="toc-group">
                <div class="toc-item toc-h2">${linkHtml(group.heading, n, false)}</div>
                ${kids ? `<ol class="toc-sub">${kids}</ol>` : ""}
              </li>`;
            })
            .join("")}
        </ol>
      </nav>
    </details>
  `;
}

function setCurrent(id: string): void {
  const panel = document.querySelector<HTMLElement>("[data-toc]");
  if (!panel) return;
  const links = [...panel.querySelectorAll<HTMLAnchorElement>("[data-toc-link]")];
  let current: HTMLAnchorElement | undefined;
  for (const link of links) {
    const on = link.dataset.tocLink === id;
    if (on) {
      link.setAttribute("aria-current", "location");
      current = link;
    } else {
      link.removeAttribute("aria-current");
    }
  }
  const now = panel.querySelector("[data-toc-now]");
  if (now) now.textContent = current?.querySelector(".toc-text")?.textContent ?? "";
  const groups = [...panel.querySelectorAll(".toc-group")];
  const groupIndex = groups.findIndex((group) => group.querySelector(`[data-toc-link="${CSS.escape(id)}"]`));
  const bar = panel.querySelector<HTMLElement>("[data-toc-progress]");
  if (bar && groups.length) {
    const at = groupIndex < 0 ? 0 : groupIndex + 1;
    bar.style.width = `${Math.round((at / groups.length) * 100)}%`;
  }
  const list = panel.querySelector<HTMLElement>(".toc-list");
  if (current && list && panel instanceof HTMLDetailsElement && panel.open) {
    const top = current.offsetTop - list.offsetTop;
    const bottom = top + current.offsetHeight;
    if (top < list.scrollTop) list.scrollTop = top;
    else if (bottom > list.scrollTop + list.clientHeight) list.scrollTop = bottom - list.clientHeight;
  }
}

export function bindToc(): void {
  tocObserver?.disconnect();
  tocObserver = null;
  if (tocScroll) window.removeEventListener("scroll", tocScroll);
  tocScroll = null;
  const panel = document.querySelector<HTMLDetailsElement>("[data-toc]");
  if (!panel) return;

  panel.open = tocOpen();
  const remember = () => sessionStorage.setItem("night-toc", panel.open ? "1" : "0");
  panel.addEventListener("toggle", remember);
  panel.querySelector("summary")?.addEventListener("click", () => {
    window.setTimeout(remember, 0);
  });

  const ids = [...panel.querySelectorAll<HTMLElement>("[data-toc-link]")].map((link) => link.dataset.tocLink ?? "");
  const targets = ids
    .map((id) => document.getElementById(id))
    .filter((node): node is HTMLElement => Boolean(node));
  if (!targets.length) return;

  const spy = () => {
    let best = targets[0].id;
    for (const node of targets) {
      if (node.getBoundingClientRect().top <= 120) best = node.id;
    }
    setCurrent(best);
  };
  tocObserver = new IntersectionObserver(() => spy(), { rootMargin: "-12% 0px -70% 0px", threshold: [0, 1] });
  for (const target of targets) tocObserver.observe(target);
  tocScroll = spy;
  window.addEventListener("scroll", spy, { passive: true });
  spy();

  panel.addEventListener("click", (event) => {
    const link = event.target instanceof Element ? event.target.closest<HTMLElement>("[data-toc-link]") : null;
    if (link?.dataset.tocLink) setCurrent(link.dataset.tocLink);
  });
}
