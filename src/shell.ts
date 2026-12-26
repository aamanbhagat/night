import { langToggleHtml, t } from "./i18n";
import { formatClock, getTimer } from "./timer";

export type Route =
  | { name: "home" }
  | { name: "subject"; id: string }
  | { name: "chapter"; subjectId: string; id: string }
  | { name: "item"; id: string }
  | { name: "practice" }
  | { name: "review" }
  | { name: "quiz"; scope: string }
  | { name: "exam"; chapterId: string }
  | { name: "today" }
  | { name: "plan" }
  | { name: "revise" }
  | { name: "duck"; itemId: string }
  | { name: "timer" }
  | { name: "play" }
  | { name: "search" }
  | { name: "backup" }
  | { name: "generate" };

export function parseHash(path = location.pathname): Route {
  const clean = path.replace(/\/$/, "") || "/";
  const parts = clean.split("/").filter(Boolean);
  return parseParts(parts);
}

function parseParts(parts: string[]): Route {
  if (parts.length === 0) return { name: "home" };
  if (parts[0] === "s" && parts[1] && parts[2] === "c" && parts[3]) {
    return { name: "chapter", subjectId: parts[1], id: parts[3] };
  }
  if (parts[0] === "s" && parts[1]) return { name: "subject", id: parts[1] };
  if (parts[0] === "item" && parts[1]) return { name: "item", id: parts[1] };
  if (parts[0] === "practice" && parts[1] === "review") return { name: "review" };
  if (parts[0] === "practice" && parts[1] === "quiz" && parts[2]) {
    return { name: "quiz", scope: parts[2] };
  }
  if (parts[0] === "practice" && parts[1] === "exam" && parts[2]) {
    return { name: "exam", chapterId: parts[2] };
  }
  if (parts[0] === "today") return { name: "today" };
  if (parts[0] === "practice") return { name: "practice" };
  if (parts[0] === "plan") return { name: "plan" };
  if (parts[0] === "revise") return { name: "revise" };
  if (parts[0] === "duck") return { name: "duck", itemId: parts[1] ?? "" };
  if (parts[0] === "timer") return { name: "timer" };
  if (parts[0] === "play") return { name: "play" };
  if (parts[0] === "search") return { name: "search" };
  if (parts[0] === "backup") return { name: "backup" };
  if (parts[0] === "generate") return { name: "generate" };
  return { name: "home" };
}

export function go(path: string): void {
  const next = path.replace(/^#/, "") || "/";
  const url = next.startsWith("/") ? next : `/${next}`;
  if (`${location.pathname}${location.search}` !== url) history.pushState({}, "", url);
  window.dispatchEvent(new Event("night:navigate"));
}

function navCurrent(route: Route, name: Route["name"] | "study"): string {
  if (name === "study") {
    return route.name === "home" || route.name === "subject" || route.name === "chapter" || route.name === "item"
      ? ' aria-current="page"'
      : "";
  }
  if (name === "practice") {
    return route.name === "practice" || route.name === "review" || route.name === "quiz" || route.name === "exam"
      ? ' aria-current="page"'
      : "";
  }
  return route.name === name ? ' aria-current="page"' : "";
}

export function crumb(route: Route): string {
  switch (route.name) {
    case "home":
      return "desk";
    case "subject":
    case "chapter":
    case "item":
      return "study";
    case "practice":
    case "review":
    case "quiz":
      return "practice";
    case "revise":
      return "revision";
    case "duck":
      return "duck";
    case "generate":
      return "generate";
    default:
      return route.name;
  }
}

export function renderChrome(route: Route, main: string): string {
  const timer = getTimer();
  return `
    <div class="page">
      <header class="top">
        <a class="brand" href="/"><b>night</b><span class="slash"> / ${crumb(route)}</span></a>
        <nav class="menu" aria-label="Main">
          <a href="/"${navCurrent(route, "study")}>${t("study")}</a>
          <a href="/generate"${navCurrent(route, "generate")}>${t("generate")}</a>
          <a href="/practice"${navCurrent(route, "practice")}>${t("accuracy")}</a>
          <a href="/plan"${navCurrent(route, "plan")}>${t("timetable")}</a>
          <a href="/revise"${navCurrent(route, "revise")}>${t("revise")}</a>
          <a href="/duck"${navCurrent(route, "duck")}>${t("duck")}</a>
          <a href="/play"${navCurrent(route, "play")}>${t("play")}</a>
          <a href="/search"${navCurrent(route, "search")}>${t("search")}</a>
          <a href="/backup"${navCurrent(route, "backup")}>${t("backup")}</a>
          ${langToggleHtml()}
          <a class="learn" href="/timer"${navCurrent(route, "timer")}>${t("timer")}</a>
        </nav>
      </header>
      <main id="main">${main}</main>
      <footer>
        <span>${t("localOnly")}</span>
        <nav aria-label="Footer">
          <a href="/">${t("desk")}</a>
          <a href="/practice">${t("practice")}</a>
          <a href="/play">${t("playground")}</a>
          <a href="/backup">${t("backup")}</a>
        </nav>
      </footer>
      <div class="tickbar${timer.running ? " on" : ""}" id="tickbar">
        <span>${timer.mode} · ${formatClock(timer.remaining)}</span>
        <button type="button" class="mini" data-timer-jump>${t("openTimer")}</button>
      </div>
    </div>
  `;
}
