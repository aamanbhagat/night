import { computeHinglishCoverage } from "../coverage";
import {
  listChapters,
  listDuckSessions,
  listExamHistory,
  listItems,
  listMarks,
  listReviewLogs,
  listReviews,
  listSessions,
  listStats,
  listSubjects,
  listTopicReviews,
} from "../db";
import { decayingTopics, leechTopics } from "../revision";
import { forecastLoad, isLeech } from "../srs";
import { esc, formatMinutes, todayKey } from "../util";

function renderHeatmapSvg(dayCounts: Map<string, number>): string {
  const weeks = 16;
  const cell = 13;
  const gap = 3;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(today.getDate() - (weeks * 7 - 1));
  // Align to Monday
  const offset = (start.getDay() + 6) % 7;
  start.setDate(start.getDate() - offset);

  const rects: string[] = [];
  let maxCol = 0;
  for (let w = 0; w < weeks; w += 1) {
    for (let d = 0; d < 7; d += 1) {
      const cur = new Date(start);
      cur.setDate(start.getDate() + w * 7 + d);
      if (cur > today) continue;
      const key = todayKey(cur);
      const val = dayCounts.get(key) ?? 0;
      const fill =
        val === 0
          ? "var(--soft)"
          : val < 20
            ? "#f5b8a4"
            : val < 45
              ? "#ff8461"
              : "var(--hot)";
      const x = w * (cell + gap);
      const y = d * (cell + gap);
      maxCol = Math.max(maxCol, x + cell);
      rects.push(`<rect x="${x}" y="${y}" width="${cell}" height="${cell}" fill="${fill}" stroke="var(--ink)" stroke-width="0.7"><title>${key}: ${val} min/pts</title></rect>`);
    }
  }
  const width = maxCol + 4;
  const height = 7 * (cell + gap);
  return `<svg viewBox="0 0 ${width} ${height}" class="chart-svg heatmap-svg" role="img" aria-label="Study activity heatmap">${rects.join("")}</svg>`;
}

export function renderForecastSvg(data: Array<{ date: string; label: string; count: number }>): string {
  const max = Math.max(1, ...data.map((d) => d.count));
  const width = 620;
  const height = 140;
  const padB = 22;
  const barW = Math.floor((width - 16) / data.length) - 2;
  const bars = data.map((d, i) => {
    const h = Math.max(d.count ? 4 : 1, Math.round((d.count / max) * (height - padB - 18)));
    const x = 8 + i * (barW + 2);
    const y = height - padB - h;
    const lbl = i % 5 === 0 || i === data.length - 1
      ? `<text x="${x + barW / 2}" y="${height - 6}" font-size="9" fill="var(--muted)" text-anchor="middle">${d.label}</text>`
      : "";
    return `<rect x="${x}" y="${y}" width="${Math.max(4, barW)}" height="${h}" fill="${i === 0 ? "var(--hot)" : "var(--ink)"}"><title>${d.date}: ${d.count} due</title></rect>${lbl}`;
  });
  return `<svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="30-day review load forecast">${bars.join("")}</svg>`;
}

function renderTrendSvg(points: Array<{ label: string; pct: number }>): string {
  if (!points.length) return `<p class="muted">Complete quizzes, exams, or duck checks to plot accuracy trends.</p>`;
  const width = 600;
  const height = 140;
  const pad = 26;
  const stepX = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  const coords = points.map((p, i) => {
    const x = points.length > 1 ? pad + i * stepX : width / 2;
    const y = height - pad - (Math.max(0, Math.min(100, p.pct)) / 100) * (height - pad * 2);
    return { x, y, ...p };
  });
  const d = coords.map((c, i) => `${i === 0 ? "M" : "L"}${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");
  const dots = coords
    .map((c) => `<circle cx="${c.x.toFixed(1)}" cy="${c.y.toFixed(1)}" r="4" fill="var(--hot)" stroke="var(--ink)" stroke-width="1.2"><title>${esc(c.label)}: ${c.pct}%</title></circle>`)
    .join("");
  return `<svg viewBox="0 0 ${width} ${height}" class="chart-svg" role="img" aria-label="Accuracy trend">
    <line x1="${pad}" y1="${height - pad}" x2="${width - pad}" y2="${height - pad}" stroke="var(--ink)" stroke-width="1"/>
    <line x1="${pad}" y1="${pad}" x2="${width - pad}" y2="${pad}" stroke="var(--soft)" stroke-dasharray="3 3"/>
    <text x="4" y="${pad + 4}" font-size="9" fill="var(--muted)">100%</text>
    <text x="10" y="${height - pad + 4}" font-size="9" fill="var(--muted)">0%</text>
    <path d="${d}" fill="none" stroke="var(--ink)" stroke-width="2"/>
    ${dots}
  </svg>`;
}

export async function renderStats(): Promise<string> {
  const [subjects, chapters, items, sessions, reviews, topicReviews, stats, marks, ducks, exams, logs, decaying, leeches, coverage] =
    await Promise.all([
      listSubjects(),
      listChapters(),
      listItems(),
      listSessions(),
      listReviews(),
      listTopicReviews(),
      listStats(),
      listMarks(),
      listDuckSessions(),
      listExamHistory(),
      listReviewLogs(),
      decayingTopics(80, 10),
      leechTopics(),
      computeHinglishCoverage(12),
    ]);

  // Daily study heatmap (minutes + review activity)
  const dayActivity = new Map<string, number>();
  for (const s of sessions) {
    if (s.kind !== "focus") continue;
    const key = todayKey(new Date(s.startedAt));
    dayActivity.set(key, (dayActivity.get(key) ?? 0) + s.minutes);
  }
  for (const l of logs) {
    const key = todayKey(new Date(l.at));
    dayActivity.set(key, (dayActivity.get(key) ?? 0) + 5);
  }

  // Time per subject
  const subjectById = new Map(subjects.map((s) => [s.id, s]));
  const chapterById = new Map(chapters.map((c) => [c.id, c]));
  const minutesBySubject = new Map<string, number>();
  let totalFocusMin = 0;
  for (const s of sessions) {
    if (s.kind !== "focus") continue;
    totalFocusMin += s.minutes;
    const sid = s.subjectId || (s.chapterId ? chapterById.get(s.chapterId)?.subjectId : "") || "untagged";
    minutesBySubject.set(sid, (minutesBySubject.get(sid) ?? 0) + s.minutes);
  }
  const maxMin = Math.max(1, ...minutesBySubject.values());
  const subjectBars = [...minutesBySubject.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([sid, mins]) => {
      const name = subjectById.get(sid)?.name ?? "general";
      const pct = Math.round((mins / maxMin) * 100);
      return `<div class="bar-row"><span>${esc(name)}</span><div class="bar-track"><i style="width:${pct}%"></i></div><b>${formatMinutes(mins)}</b></div>`;
    })
    .join("");

  // Accuracy trend from exams, duck sessions, and quiz logs
  const trendPoints: Array<{ label: string; pct: number; at: number }> = [];
  for (const ex of exams.slice(0, 10)) {
    trendPoints.push({ label: `Exam: ${ex.label}`, pct: ex.accuracy, at: ex.completedAt });
  }
  for (const d of ducks.slice(0, 10)) {
    if (d.result) trendPoints.push({ label: `Duck: ${d.topic}`, pct: Math.round(d.result.score * 10), at: d.createdAt });
  }
  trendPoints.sort((a, b) => a.at - b.at);

  // 30-day FSRS load forecast
  const forecast = forecastLoad([...reviews, ...topicReviews], 30);
  const dueCards = reviews.filter((r) => r.due <= Date.now()).length;
  const dueTopics = topicReviews.filter((r) => r.due <= Date.now()).length;
  const cardLeeches = reviews.filter((r) => isLeech(r)).length;
  const right = stats.reduce((a, s) => a + s.right, 0);
  const wrong = stats.reduce((a, s) => a + s.wrong, 0);
  const quizPct = right + wrong ? Math.round((right / (right + wrong)) * 100) : 0;
  const solid = marks.filter((m) => m.confidence === "solid").length;

  return `
    <p class="kicker">// analytics & retention</p>
    <h1>How recall is <span>holding up.</span></h1>
    <p class="sub">FSRS retrievability, study consistency, time per subject, exam accuracy trends, and Hinglish coverage.</p>

    <ul class="feats">
      <li><span class="n">01</span><h3>Focus logged</h3><p>${formatMinutes(totalFocusMin)} across ${sessions.filter((s) => s.kind === "focus").length} blocks</p></li>
      <li><span class="n">02</span><h3>Quiz accuracy</h3><p>${quizPct}% (${right} right · ${wrong} wrong · ${solid} solid topics)</p></li>
      <li><span class="n">03</span><h3>Due right now</h3><p>${dueCards} cards · ${dueTopics} topics · ${leeches.length + cardLeeches} leeches</p></li>
      <li><span class="n">04</span><h3>Hinglish coverage</h3><p>${coverage.covered} / ${coverage.totalTopics} topics (${coverage.percent}%)</p><div class="actions"><a class="mini" href="/generate">Fill missing pairs →</a></div></li>
    </ul>

    <section class="block">
      <p class="k">// activity</p>
      <h2>16-week study heatmap</h2>
      <div class="panel"><div class="body">${renderHeatmapSvg(dayActivity)}</div></div>
    </section>

    <section class="block">
      <p class="k">// fsrs forecast</p>
      <h2>30-day review load</h2>
      <p class="sub">Cards and topics coming due over the next 30 days under FSRS scheduling.</p>
      <div class="panel"><div class="body">${renderForecastSvg(forecast)}</div></div>
    </section>

    <section class="block split">
      <div>
        <p class="k">// time</p>
        <h2>Minutes per subject</h2>
        <div class="panel"><div class="body">${subjectBars || `<p class="muted">Start a timer from a timetable block or topic to log subject time.</p>`}</div></div>
      </div>
      <div>
        <p class="k">// trend</p>
        <h2>Exam & duck accuracy</h2>
        <div class="panel"><div class="body">${renderTrendSvg(trendPoints)}</div></div>
      </div>
    </section>

    <section class="block split">
      <div>
        <p class="k">// decay alerts</p>
        <h2>Retrievability below 80%</h2>
        ${
          decaying.length
            ? `<ul class="list">${decaying
                .map(
                  (row, i) =>
                    `<li><a class="row" href="/item/${row.item.id}"><span class="num">${String(i + 1).padStart(2, "0")}</span><span><b>${esc(row.item.title)}</b><div class="muted">${esc(row.subjectName)} · ${row.retrievability}% recall est.</div></span><span class="meta-r">${row.leech ? "leech" : "review"}</span></a></li>`,
                )
                .join("")}</ul>`
            : `<div class="empty">All tracked topics are above 80% estimated retrievability.</div>`
        }
      </div>
      <div>
        <p class="k">// leeches</p>
        <h2>Repeatedly missed topics</h2>
        ${
          leeches.length
            ? `<ul class="list">${leeches
                .map(
                  (row, i) =>
                    `<li><a class="row" href="/item/${row.item.id}"><span class="num">${String(i + 1).padStart(2, "0")}</span><span><b>${esc(row.item.title)}</b><div class="muted">${row.review.lapses ?? 0} lapses · break down or rewrite simpler</div></span></a></li>`,
                )
                .join("")}</ul>`
            : `<div class="empty">No leech topics yet (4+ lapses).</div>`
        }
      </div>
    </section>

    <section class="block">
      <p class="k">// history</p>
      <h2>Past exams</h2>
      ${
        exams.length
          ? `<ul class="list">${exams
              .slice(0, 12)
              .map(
                (ex, i) =>
                  `<li class="row"><span class="num">${String(i + 1).padStart(2, "0")}</span><span><b>${esc(ex.label)}</b><div class="muted">${ex.right}/${ex.total} (${ex.accuracy}%) · ${Math.max(1, Math.round(ex.durationSec / 60))} min · ${new Date(ex.completedAt).toLocaleDateString()}</div></span><span class="meta-r">${ex.weakTopics.length ? `${ex.weakTopics.length} weak` : "clean"}</span></li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">No completed exams yet. <a href="/practice/exam">Build a mock exam →</a></div>`
      }
      <div class="actions">
        <a class="ghost" href="/graph">Open concept graph</a>
        <a class="ghost" href="/cheatsheet">Printable cheat sheet</a>
      </div>
    </section>
  `;
}
