import { t } from "../i18n";

export function renderBackup(): string {
  return `
    <p class="kicker">// backup &amp; exports</p>
    <h1>${t("backupTitle")}</h1>
    <p class="sub">${t("backupSub")} Exports use v4 JSON bundles (imports still accept v1, v2, v3, and v4).</p>
    <div class="actions">
      <button class="hotbtn" type="button" data-export>${t("exportBackup")}</button>
      <button class="ghost" type="button" data-export-anki>Export Anki (.txt)</button>
      <button class="ghost" type="button" data-export-csv>Export flashcards (.csv)</button>
      <a class="ghost" href="/cheatsheet">Printable cheat sheet</a>
    </div>
    <form class="form" data-import>
      <label>import bundle<input name="file" type="file" accept="application/json,.json" required></label>
      <p class="hint">Import replaces the shelves, progress, files, plan, exams, snippets, and log in this browser.</p>
      <div class="actions"><button class="ghost" type="submit">${t("importBackup")}</button></div>
    </form>
    <p class="muted" data-backup-msg></p>
    <section class="block">
      <p class="k">// lesson files</p>
      <h2>Drop a lesson onto a topic</h2>
      <form class="form" data-shelf-import>
        <label>subject<input name="subject" placeholder="maths" required></label>
        <label>chapter<input name="chapter" placeholder="§1 Arithmetic and number sense" required></label>
        <label>topic<input name="topic" placeholder="topic title" required></label>
        <label>English, Hinglish, or shelf JSON<input name="files" type="file" accept=".md,.json,text/markdown,application/json" multiple required></label>
        <div class="drop" data-shelf-drop>Drop the files here, or choose them above.</div>
        <div class="actions"><button class="hotbtn" type="submit">Save onto the topic</button></div>
      </form>
      <p class="muted" data-shelf-msg></p>
    </section>
  `;
}
