import { t } from "../i18n";
import { listSessions } from "../db";
import { currentStreak, formatClock, getTimer, minutesToday } from "../timer";
import { formatMinutes, todayKey } from "../util";

export async function renderTimer(): Promise<string> {
  const timer = getTimer();
  const streak = await currentStreak();
  const minutes = await minutesToday();
  const sessions = (await listSessions()).slice(0, 8);

  return `
    <p class="kicker">// timer</p>
    <h1>${t("timerTitle")}</h1>
    <p class="sub">${t("timerSub")}</p>
    <div class="timerface">
      <div class="muted">${timer.mode}</div>
      <div class="clock" data-clock>${formatClock(timer.remaining)}</div>
      <div class="actions" style="justify-content:center">
        <button class="hotbtn" type="button" data-timer-toggle>${timer.running ? t("pause") : t("start")}</button>
        <button class="ghost" type="button" data-timer-reset>${t("reset")}</button>
      </div>
    </div>
    <form class="form" data-timer-settings>
      <label>${t("focusMin")}<input name="focus" type="number" min="1" max="90" value="${timer.focusMin}"></label>
      <label>${t("breakMin")}<input name="break" type="number" min="1" max="30" value="${timer.breakMin}"></label>
      <div class="actions"><button class="ghost" type="submit">${t("saveLengths")}</button></div>
    </form>
    <section class="block">
      <p class="k">// log</p>
      <h2>Today ${formatMinutes(minutes)} · streak ${streak}</h2>
      ${
        sessions.length
          ? `<ul class="list">${sessions
              .map(
                (session) => `
            <li class="row">
              <span class="num">${session.kind === "focus" ? "f" : "b"}</span>
              <span><b>${session.minutes} min ${session.kind}</b><div class="muted">${todayKey(new Date(session.startedAt))}</div></span>
            </li>`,
              )
              .join("")}</ul>`
          : `<div class="empty">No blocks logged yet.</div>`
      }
    </section>
  `;
}
