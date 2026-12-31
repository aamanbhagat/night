import { t } from "../i18n";
import { selectHtml } from "../controls";
import { listChapters, listSnippets } from "../db";
import { esc } from "../util";

export const PLAY_SNIPPETS: Record<string, string> = {
  js: 'console.log("night")',
  py: 'print("night")',
  rs: 'fn main() {\n    println!("night");\n}\n',
};

export const PLAY_EXAMPLES: Record<string, { value: string; label: string; code: string }[]> = {
  js: [
    { value: "hello", label: "hello", code: 'console.log("night")' },
    {
      value: "map",
      label: "map and filter",
      code: "const nums = [1, 2, 3, 4, 5];\nconsole.log(nums.filter(n => n % 2 === 0).map(n => n * n));",
    },
    {
      value: "fn",
      label: "function",
      code: "function mean(xs) {\n  return xs.reduce((a, b) => a + b, 0) / xs.length;\n}\nconsole.log(mean([2, 4, 6]));",
    },
  ],
  py: [
    { value: "hello", label: "hello", code: 'print("night")' },
    {
      value: "input",
      label: "input",
      code: 'name = input("name: ")\nprint("hello", name)',
    },
    {
      value: "stats",
      label: "mean",
      code: "xs = [2, 4, 6, 8]\nprint(sum(xs) / len(xs))",
    },
  ],
  rs: [
    { value: "hello", label: "hello", code: 'fn main() {\n    println!("night");\n}\n' },
    {
      value: "own",
      label: "ownership sketch",
      code: 'fn main() {\n    let s = String::from("night");\n    let t = s;\n    println!("{t}");\n}\n',
    },
  ],
};

export async function renderPlay(lang = "js", rustBackend: "local" | "playground" = "local"): Promise<string> {
  const examples = PLAY_EXAMPLES[lang] ?? PLAY_EXAMPLES.js;
  const [snippets, chapters] = await Promise.all([listSnippets(), listChapters()]);
  const chapterById = new Map(chapters.map((c) => [c.id, c.name]));

  return `
    <p class="kicker">// playground</p>
    <h1>${t("playTitle")}</h1>
    <p class="sub">JavaScript, Python, and Rust run here. Rust uses local <code>rustc</code> when available (with Rust Playground fallback). Cmd/Ctrl+Enter runs.</p>
    <div class="playbar">
      <div class="tabs" role="tablist">
        <button type="button" role="tab" data-lang="js" aria-selected="${lang === "js"}">javascript</button>
        <button type="button" role="tab" data-lang="py" aria-selected="${lang === "py"}">python</button>
        <button type="button" role="tab" data-lang="rs" aria-selected="${lang === "rs"}">rust</button>
      </div>
      <label>example${selectHtml(
        "example",
        examples.map((row) => ({ value: row.value, label: row.label })),
        "hello",
      )}</label>
      <label>type size${selectHtml(
        "fontsize",
        [
          { value: "12", label: "12" },
          { value: "13", label: "13" },
          { value: "15", label: "15" },
          { value: "17", label: "17" },
        ],
        "13",
      )}</label>
    </div>
    ${
      lang === "rs"
        ? `<div class="actions"><label class="mini-inline">rust runner${selectHtml(
            "rustBackend",
            [
              { value: "local", label: "local rustc (auto-fallback)" },
              { value: "playground", label: "play.rust-lang.org" },
            ],
            rustBackend,
          )}</label></div>`
        : ""
    }
    <div class="playdesk">
      <div class="editor-wrap">
        <pre class="gutter" data-gutter aria-hidden="true">1</pre>
        <textarea class="editor" data-editor spellcheck="false"></textarea>
      </div>
      <div class="outpane">
        <div class="fh"><span>output</span><span data-runtime></span></div>
        <pre class="console" data-console>ready</pre>
      </div>
    </div>
    <label class="filter">stdin, one line per input()<textarea data-stdin rows="2" placeholder="Ada"></textarea></label>
    <div class="actions">
      <button class="hotbtn" type="button" data-run>Run</button>
      <button class="ghost" type="button" data-clear-console>Clear output</button>
      <button class="ghost" type="button" data-copy-code>Copy code</button>
      <button class="ghost" type="button" data-save-snippet>Save snippet</button>
      <button class="ghost" type="button" data-reset-code>Reset example</button>
    </div>
    <p class="hint" data-play-hint>JavaScript runs in a sandboxed frame.</p>

    <section class="block split">
      <div>
        <p class="k">// saved snippets</p>
        <h2>Library (${snippets.length})</h2>
        ${
          snippets.length
            ? `<ul class="list">${snippets
                .slice(0, 12)
                .map(
                  (s, i) => `
              <li class="row">
                <span class="num">${String(i + 1).padStart(2, "0")}</span>
                <span><b>${esc(s.title)}</b><div class="muted">${s.lang}${s.chapterId ? ` · ${esc(chapterById.get(s.chapterId) ?? "")}` : ""}</div></span>
                <span class="tt-actions">
                  <button class="mini" type="button" data-load-snippet="${esc(s.id)}">load</button>
                  <button class="mini danger" type="button" data-delete-snippet="${esc(s.id)}">×</button>
                </span>
              </li>`,
                )
                .join("")}</ul>`
            : `<div class="empty">Save a snippet to persist it in IndexedDB and sync across devices.</div>`
        }
      </div>
      <div>
        <p class="k">// history</p>
        <h2>Recent runs</h2>
        <ul class="list" data-history><li class="row"><span class="muted">No runs yet.</span></li></ul>
      </div>
    </section>
  `;
}
