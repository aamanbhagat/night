import { getLang } from "./i18n";
import { shuffleQuotes, type MarginQuote } from "./quotes";
import { esc } from "./util";

const STRIP = 24;
const SPEED = 38;

type RailMotion = {
  rail: HTMLElement;
  track: HTMLElement;
  copy: HTMLElement;
  offset: number;
  direction: 1 | -1;
};

let locked = false;
let hovering = false;
let last = 0;
let frame = 0;
let generation = 0;
let motions: RailMotion[] = [];
let button: HTMLButtonElement | null = null;

function cardHtml(quote: MarginQuote): string {
  return `<blockquote class="margin-quote">
    <p>${esc(quote.line)}</p>
    <cite>${esc(quote.who)}</cite>
  </blockquote>`;
}

function copyHtml(): string {
  return shuffleQuotes()
    .slice(0, STRIP)
    .map(cardHtml)
    .join("");
}

function stripHtml(): string {
  const copy = copyHtml();
  return `<div class="margin-track">
    <div class="margin-copy">${copy}</div>
    <div class="margin-copy" aria-hidden="true">${copy}</div>
  </div>`;
}

function paused(): boolean {
  return locked || hovering;
}

function label(): string {
  if (getLang() === "hi") return locked ? "chalao" : "rok do";
  return locked ? "play lines" : "pause lines";
}

function paintButton(): void {
  if (!button) return;
  button.textContent = label();
  button.setAttribute("aria-pressed", locked ? "true" : "false");
  document.body.classList.toggle("margin-paused", paused());
}

function heightOf(motion: RailMotion): number {
  return motion.copy.getBoundingClientRect().height;
}

function wrapOffset(offset: number, height: number): number {
  if (height <= 0) return 0;
  return ((offset % height) + height) % height;
}

function apply(motion: RailMotion): void {
  const height = heightOf(motion);
  if (!height) return;
  motion.offset = wrapOffset(motion.offset, height);
  const y = motion.direction === 1 ? -motion.offset : motion.offset - height;
  motion.track.style.transform = `translate3d(0, ${y}px, 0)`;
}

function currentY(motion: RailMotion): number {
  const transform = motion.track.style.transform;
  const match = /translate3d\(0(?:px)?,\s*(-?[\d.]+)px/.exec(transform);
  return match ? Number(match[1]) : 0;
}

function remeasure(motion: RailMotion): void {
  const height = heightOf(motion);
  if (!height) return;
  const y = currentY(motion);
  motion.offset = motion.direction === 1 ? -y : y + height;
  apply(motion);
}

function tick(gen: number, now: number): void {
  if (gen !== generation) return;
  if (!last) last = now;
  const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
  last = now;
  if (!paused()) {
    for (const motion of motions) {
      motion.offset += SPEED * dt;
      apply(motion);
    }
  }
  frame = requestAnimationFrame((next) => tick(gen, next));
}

function makeRail(side: "left" | "right", direction: 1 | -1): RailMotion {
  const rail = document.createElement("aside");
  rail.className = `margin-rail ${side}`;
  rail.innerHTML = stripHtml();
  const track = rail.querySelector<HTMLElement>(".margin-track");
  const copy = rail.querySelector<HTMLElement>(".margin-copy");
  if (!track || !copy) throw new Error("Margin rail did not build.");
  rail.addEventListener("pointerenter", () => {
    hovering = true;
    paintButton();
  });
  rail.addEventListener("pointerleave", () => {
    hovering = false;
    paintButton();
  });
  document.body.append(rail);
  return { rail, track, copy, offset: 0, direction };
}

function makeButton(): HTMLButtonElement {
  const control = document.createElement("button");
  control.type = "button";
  control.className = "margin-toggle mini";
  control.addEventListener("click", () => {
    locked = !locked;
    paintButton();
  });
  document.body.append(control);
  return control;
}

export function mountMarginQuotes(): void {
  document.querySelectorAll(".margin-rail, .margin-toggle").forEach((node) => node.remove());
  if (frame) cancelAnimationFrame(frame);
  generation += 1;
  const gen = generation;
  locked = false;
  hovering = false;
  last = 0;

  const left = makeRail("left", 1);
  const right = makeRail("right", -1);
  motions = [left, right];
  button = makeButton();
  paintButton();
  for (const motion of motions) apply(motion);

  const remeasureAll = () => {
    if (gen !== generation) return;
    for (const motion of motions) remeasure(motion);
  };
  window.addEventListener("resize", remeasureAll);
  if (document.fonts?.ready) void document.fonts.ready.then(remeasureAll);
  document.addEventListener("click", (event) => {
    const target = event.target;
    if (target instanceof Element && target.closest("[data-lang-ui]")) {
      window.setTimeout(paintButton, 0);
    }
  });

  if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    frame = requestAnimationFrame((now) => tick(gen, now));
  }
}
