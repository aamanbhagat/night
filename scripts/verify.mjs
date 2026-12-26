import puppeteer from "puppeteer-core";
import { mkdirSync } from "node:fs";

const BASE = "http://localhost:5173";
const OUT = "/tmp/night-verify";
mkdirSync(OUT, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: "/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
  headless: true,
  args: ["--no-sandbox", "--disable-gpu"],
});

const page = await browser.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (err) => errors.push(String(err)));
page.on("console", (msg) => {
  if (msg.type() === "error") errors.push(msg.text());
});

async function shot(name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: true });
}

async function text() {
  return page.$eval("body", (el) => el.innerText);
}

await page.setViewport({ width: 1280, height: 900 });
await page.goto(`${BASE}/#/`, { waitUntil: "networkidle0" });
await page.waitForSelector("h1");
let body = await text();
if (!body.includes("night") || !body.includes("maths") || !body.includes("programming")) {
  throw new Error(`Home missing expected copy:\n${body}`);
}
await shot("01-home-desktop");

await page.goto(`${BASE}/#/s/${await page.$eval('a[href^="#/s/"]', (a) => a.getAttribute("href").split("/")[2])}`, {
  waitUntil: "networkidle0",
});
await page.waitForSelector("[data-add-chapter]");
await page.type("[data-add-chapter] input[name=name]", "kinematics");
await page.click("[data-add-chapter] button[type=submit]");
await page.waitForSelector("[data-add-item]");
body = await text();
if (!body.includes("kinematics")) throw new Error("Chapter page missing kinematics");
await shot("02-chapter");

await page.select("[data-add-item] select[name=type]", "note");
await page.type("[data-add-item] input[name=title]", "velocity");
await page.click("[data-add-item] button[type=submit]");
await page.waitForSelector("[data-save-item]");
await page.type("[data-save-item] textarea[name=markdown]", "Speed is $v = d/t$.");
await page.click("[data-save-item] button[type=submit]");
await page.waitForSelector(".katex");
await page.waitForFunction(() => document.body.innerText.includes("Mark done"));
body = await text();
if (!body.includes("velocity")) throw new Error("Note did not save");
await shot("03-note");

await page.click("[data-toggle-done]");
await page.waitForFunction(() => document.body.innerText.includes("Mark undone"));

const chapterUrl = await page.$eval(".kicker a:nth-of-type(2)", (a) => a.getAttribute("href"));
await page.goto(`${BASE}/${chapterUrl}`, { waitUntil: "networkidle0" });
await page.select("[data-add-item] select[name=type]", "flash");
await page.$eval("[data-add-item] input[name=title]", (el) => {
  el.value = "";
});
await page.type("[data-add-item] input[name=title]", "si unit");
await page.click("[data-add-item] button[type=submit]");
await page.waitForSelector("textarea[name=front]");
await page.type("textarea[name=front]", "unit of force");
await page.type("textarea[name=back]", "newton");
await page.click("[data-save-item] button[type=submit]");
await page.waitForFunction(() => document.body.innerText.includes("unit of force"));
await page.click("[data-flash]");
await page.waitForFunction(() => document.body.innerText.includes("newton"));

await page.goto(`${BASE}/${chapterUrl}`, { waitUntil: "networkidle0" });
await page.select("[data-add-item] select[name=type]", "quiz");
await page.$eval("[data-add-item] input[name=title]", (el) => {
  el.value = "";
});
await page.type("[data-add-item] input[name=title]", "force unit");
await page.click("[data-add-item] button[type=submit]");
await page.waitForSelector("textarea[name=prompt]");
await page.type("textarea[name=prompt]", "SI unit of force?");
await page.type("textarea[name=choices]", "newton\njoule\nwatt");
await page.$eval("input[name=answer]", (el) => {
  el.value = "";
});
await page.type("input[name=answer]", "newton");
await page.click("[data-save-item] button[type=submit]");
await page.waitForFunction(() => document.body.innerText.includes("SI unit of force?"));
await page.waitForSelector("[data-choice]");
await page.click('[data-choice="newton"]');
await page.waitForFunction(() => document.body.innerText.includes("Right."));

await page.goto(`${BASE}/${chapterUrl}`, { waitUntil: "networkidle0" });
await page.select("[data-add-item] select[name=type]", "problem");
await page.$eval("[data-add-item] input[name=title]", (el) => {
  el.value = "";
});
await page.type("[data-add-item] input[name=title]", "find v");
await page.click("[data-add-item] button[type=submit]");
await page.waitForSelector("textarea[name=prompt]");
await page.type("textarea[name=prompt]", "A car travels 10 m in 2 s. Find v.");
await page.type("textarea[name=solution]", "$v = 5$ m/s");
await page.click("[data-save-item] button[type=submit]");
await page.waitForFunction(() => document.body.innerText.includes("A car travels 10 m"));
await page.click("[data-reveal]");
await page.waitForFunction(() => {
  const box = document.querySelector("[data-solution]");
  return box instanceof HTMLElement && !box.hidden && box.innerText.includes("5");
});

await page.goto(`${BASE}/#/practice`, { waitUntil: "networkidle0" });
await page.waitForFunction(() => document.body.innerText.includes("Due flashcards"));
body = await text();
if (!body.includes("Due flashcards")) throw new Error("Practice page missing");
await shot("04-practice");
await page.goto(`${BASE}/#/practice/review`, { waitUntil: "networkidle0" });
await page.waitForSelector("[data-flash]");
await page.click("[data-flash]");
await page.waitForSelector("[data-grade]:not([hidden])");
await page.click('[data-grade-card="good"]');
await page.waitForFunction(() => document.body.innerText.includes("No cards due") || document.body.innerText.includes("due"));

await page.goto(`${BASE}/#/practice/quiz/all`, { waitUntil: "networkidle0" });
await page.waitForSelector("[data-choice]");
await shot("05-quiz");

await page.goto(`${BASE}/#/plan`, { waitUntil: "networkidle0" });
await page.type("[data-add-plan] input[name=title]", "physics problems");
await page.click("[data-add-plan] button[type=submit]");
await page.waitForFunction(() => document.body.innerText.includes("physics problems"));
await shot("06-plan");

await page.goto(`${BASE}/#/timer`, { waitUntil: "networkidle0" });
await page.waitForSelector("[data-timer-toggle]");
await page.click("[data-timer-toggle]");
await page.waitForFunction(() => document.querySelector("[data-timer-toggle]")?.textContent === "Pause");
await page.click("[data-timer-toggle]");
await page.waitForFunction(() => document.querySelector("[data-timer-toggle]")?.textContent === "Start");
await shot("07-timer");

await page.goto(`${BASE}/#/play`, { waitUntil: "networkidle0" });
await page.waitForSelector("[data-run]");
await page.click("[data-run]");
await page.waitForFunction(() => document.querySelector("[data-console]")?.textContent?.includes("night"));
await page.click('[data-lang="rs"]');
await page.waitForFunction(() => document.querySelector("[data-run]")?.hidden === true);
await shot("08-play");

await page.goto(`${BASE}/#/search`, { waitUntil: "networkidle0" });
await page.type("[data-search] input[name=q]", "velocity");
await page.click("[data-search] button[type=submit]");
await page.waitForFunction(() => document.body.innerText.includes("velocity"));
await shot("09-search");

await page.goto(`${BASE}/#/backup`, { waitUntil: "networkidle0" });
body = await text();
if (!body.includes("Export backup")) throw new Error("Backup page missing");
await shot("10-backup");

await page.setViewport({ width: 390, height: 844 });
await page.goto(`${BASE}/#/`, { waitUntil: "networkidle0" });
await shot("11-home-mobile");
await page.goto(`${BASE}/#/plan`, { waitUntil: "networkidle0" });
await shot("12-plan-mobile");

const fatal = errors.filter((line) => !line.includes("favicon") && !line.includes("Pyodide"));
await browser.close();
if (fatal.length) {
  console.error(fatal.join("\n"));
  process.exit(1);
}
console.log("VERIFY_OK");
console.log(OUT);
