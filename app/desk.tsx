"use client";

import { useEffect } from "react";

const SUBJECTS = ["maths", "physics", "chemistry", "bio", "python", "rust", "machine learning", "programming"];

function crumb(path: string): string {
  if (path === "/") return "desk";
  if (path.startsWith("/practice")) return "practice";
  if (path.startsWith("/revise")) return "revision";
  if (path.startsWith("/generate")) return "generate";
  if (path.startsWith("/s/") || path.startsWith("/item/")) return "study";
  return path.split("/").filter(Boolean)[0] ?? "desk";
}

function current(path: string, href: string): "page" | undefined {
  if (href === "/") return path === "/" || path.startsWith("/s/") || path.startsWith("/item/") ? "page" : undefined;
  if (href === "/practice") return path.startsWith("/practice") ? "page" : undefined;
  return path === href || path.startsWith(`${href}/`) ? "page" : undefined;
}

function Chrome({ path, children }: { path: string; children: React.ReactNode }) {
  return (
    <div className="page">
      <header className="top">
        <a className="brand" href="/">
          <b>night</b>
          <span className="slash"> / {crumb(path)}</span>
        </a>
        <nav className="menu" aria-label="Main">
          <a href="/" aria-current={current(path, "/")}>
            study
          </a>
          <a href="/generate" aria-current={current(path, "/generate")}>
            generate
          </a>
          <a href="/practice" aria-current={current(path, "/practice")}>
            accuracy
          </a>
          <a href="/stats" aria-current={current(path, "/stats")}>
            stats
          </a>
          <a href="/plan" aria-current={current(path, "/plan")}>
            timetable
          </a>
          <a href="/revise" aria-current={current(path, "/revise")}>
            revise
          </a>
          <a href="/duck" aria-current={current(path, "/duck")}>
            duck
          </a>
          <a href="/play" aria-current={current(path, "/play")}>
            play
          </a>
          <a href="/search" aria-current={current(path, "/search")}>
            search
          </a>
          <a href="/backup" aria-current={current(path, "/backup")}>
            backup
          </a>
          <button type="button" className="mini">⌘K</button>
          <button type="button" className="mini">☾ dark</button>
          <span className="lang">
            <button type="button" className="mini">
              English
            </button>
            <button type="button" className="mini">
              Hinglish
            </button>
          </span>
          <span className="auth-slot">
            <button type="button" className="mini">Sign in</button>
          </span>
          <a className="learn" href="/timer" aria-current={current(path, "/timer")}>
            TIMER
          </a>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer>
        <span>© night · personal study desk</span>
        <nav aria-label="Footer">
          <a href="/">desk</a>
          <a href="/stats">stats</a>
          <a href="/graph">graph</a>
          <a href="/cheatsheet">cheatsheet</a>
          <a href="/practice">practice</a>
          <a href="/play">playground</a>
          <a href="/backup">backup</a>
        </nav>
      </footer>
    </div>
  );
}

function routeLead(path: string): { kicker: string; title: React.ReactNode; sub: string } {
  if (path.startsWith("/practice/review")) return { kicker: "// practice / review", title: "Review due cards.", sub: "Flip the card, then grade the recall." };
  if (path.startsWith("/practice/quiz")) return { kicker: "// practice / quiz", title: "Answer, then check.", sub: "One question at a time." };
  if (path.startsWith("/practice")) return { kicker: "// practice / accuracy", title: <>Check what <span>you actually know.</span></>, sub: "A tick is not enough. Rate recall, keep misses, and come back to anything that was shaky or guessed." };
  if (path.startsWith("/plan")) return { kicker: "// timetable", title: <>The week, <span>hour by hour.</span></>, sub: "Today is marked in orange. The line is the current time." };
  if (path.startsWith("/revise")) return { kicker: "// revision", title: <>Nothing due <span>right now.</span></>, sub: "Rate a topic after a self-check. Shaky and guessed topics come back the same day." };
  if (path.startsWith("/duck")) return { kicker: "// rubber duck", title: <>Say it to the <span>duck.</span></>, sub: "Write the answer as if you were teaching it." };
  if (path.startsWith("/play")) return { kicker: "// playground", title: <>Run it, then <span>read the output.</span></>, sub: "JavaScript, Python, and Rust run here." };
  if (path.startsWith("/search")) return { kicker: "// search", title: <>Find a <span>line.</span></>, sub: "Type a word from a title, note, card, or question." };
  if (path.startsWith("/backup")) return { kicker: "// backup", title: <>Take the desk <span>with you.</span></>, sub: "Export or import your full desk anytime." };
  if (path.startsWith("/generate")) return { kicker: "// generate", title: <>Make a shelf <span>for one topic.</span></>, sub: "Write a note, cards, quiz, problem, and study methods in English or Hinglish." };
  if (path.startsWith("/timer")) return { kicker: "// timer", title: <>Sit down. <span>Start the clock.</span></>, sub: "A finished focus block writes minutes to the log and keeps the streak alive." };
  if (path.startsWith("/item/")) return { kicker: "// study", title: "Open the topic.", sub: "The shelf is loading." };
  if (path.includes("/c/")) return { kicker: "// study", title: "Open the chapter.", sub: "The shelf is loading." };
  if (path.startsWith("/s/")) return { kicker: "// study", title: "Open the subject.", sub: "The shelf is loading." };
  return { kicker: "// night", title: "Open the desk.", sub: "The shelves are loading." };
}

function HomeMain() {
  return (
    <>
      <section className="hero">
        <div>
          <p className="kicker">// night / personal study desk</p>
          <h1>
            Study until <span>it is solid.</span>
          </h1>
          <p className="sub">Tick a topic only after you rate how sure you are. Shaky and guessed topics stay in the accuracy queue.</p>
          <div className="cta">
            <a className="open" href="/">
              <span>Open a subject</span>
              <span aria-hidden="true">→</span>
            </a>
            <p className="trust">Sign in with Google to save and sync across devices</p>
          </div>
        </div>
        <aside className="facts">
          <div className="fh">desk at a glance</div>
          <dl>
            <div>
              <dt>streak</dt>
              <dd>0 days</dd>
            </div>
            <div>
              <dt>today</dt>
              <dd>0 min</dd>
            </div>
            <div>
              <dt>quiz accuracy</dt>
              <dd>0%</dd>
            </div>
            <div>
              <dt>solid / shaky</dt>
              <dd>0 / 0</dd>
            </div>
            <div>
              <dt>open mistakes</dt>
              <dd>0</dd>
            </div>
            <div>
              <dt>due cards</dt>
              <dd>0</dd>
            </div>
          </dl>
          <div className="fp">
            <span className="pbar big" aria-hidden="true">
              <i style={{ width: "0%" }} />
            </span>
            <b>0%</b> <span>0 of 0 done</span>
          </div>
        </aside>
      </section>

      <section className="block">
        <p className="k">// shelves</p>
        <div className="row-head">
          <h2>Subjects</h2>
          <a className="mini" href="/practice">
            open accuracy
          </a>
        </div>
        <div className="subject-grid">
          {SUBJECTS.map((name, index) => (
            <div className="subject-card" key={name}>
              <span className="num">{String(index + 1).padStart(2, "0")}</span>
              <b>{name}</b>
              <span className="muted">0 of 0</span>
              <span className="pbar big" aria-hidden="true">
                <i style={{ width: "0%" }} />
              </span>
              <span className="pct">0%</span>
            </div>
          ))}
        </div>
        <form className="form">
          <label>
            new subject
            <input name="name" maxLength={60} placeholder="e.g. astronomy" readOnly />
          </label>
          <div className="actions">
            <button className="ghost" type="button">
              Add subject
            </button>
          </div>
        </form>
      </section>

      <section className="block split">
        <div>
          <p className="k">// today</p>
          <h2>today plan</h2>
          <div className="empty">Nothing planned for today.</div>
        </div>
        <div>
          <p className="k">// mistakes</p>
          <h2>Fix these next</h2>
          <div className="empty">No open mistakes.</div>
        </div>
      </section>
    </>
  );
}

export function Desk({ path = "/" }: { path?: string }) {
  useEffect(() => {
    void import("../src/main").then((mod) => mod.startDesk());
  }, []);

  const lead = routeLead(path);

  return (
    <div id="app">
      <Chrome path={path}>
        {path === "/" ? (
          <HomeMain />
        ) : (
          <>
            <p className="kicker">{lead.kicker}</p>
            <h1>{lead.title}</h1>
            <p className="sub">{lead.sub}</p>
          </>
        )}
      </Chrome>
    </div>
  );
}
