import type { Draft, Project } from "./types";

// What the home screen asks the user to do today. Some tasks finish by themselves
// (drafts reviewed, posts shared), the others are ticked off by hand.

export type Task = {
  id: string;
  title: string;
  why: string;
  minutes: number;
  done: boolean;
  href: string;
  /** Can be ticked by hand. */
  manual: boolean;
};

const DAY = 24 * 60 * 60 * 1000;
const FIXES_PER_DAY = 2;

/** Which day of the 7-day plan is today (0 = first). The sample company is always on day 3. */
export function planDay(p: Project, now = Date.now()): number {
  const last = Math.max(p.strategy.firstWeekPlan.length - 1, 0);
  const day = p.showcase ? 2 : Math.floor((now - Date.parse(p.createdAt)) / DAY);
  return Math.min(Math.max(day, 0), last);
}

export function todaysTasks(p: Project, drafts: Draft[], now = Date.now()): Task[] {
  const base = `/p/${p.id}`;
  const done = new Set(p.doneTasks);
  const pending = drafts.filter((d) => d.status === "pending").length;
  const approved = drafts.filter((d) => d.status === "approved").length;
  const day = planDay(p, now);
  const plan = p.strategy.firstWeekPlan[day];

  const tasks: Task[] = [];
  if (drafts.length) {
    tasks.push({
      id: "review", manual: false, done: pending === 0, minutes: pending * 2, href: `${base}/queue`,
      title: pending ? `Say yes or no to ${pending} draft${pending === 1 ? "" : "s"}` : "All drafts reviewed",
      why: "Your agents wrote them. Nothing goes out without you.",
    });
    const posted = drafts.some((d) => d.status === "posted");
    if (approved || posted) tasks.push({
      id: "share", manual: false, done: approved === 0, minutes: approved * 3, href: `${base}/queue?status=approved`,
      title: approved ? `Share ${approved} approved post${approved === 1 ? "" : "s"}` : "All approved posts shared",
      why: "Copy the text, post it, then press “Mark as posted”.",
    });
  } else {
    tasks.push({ id: "run", manual: false, done: false, minutes: 2, href: `${base}/agents`, title: "Let an agent write your first drafts", why: "Pick a channel and press “Run agent”." });
  }
  if (plan) {
    const id = `day:${day}`;
    tasks.push({ id, manual: true, done: done.has(id), minutes: 15, href: `${base}/strategy`, title: plan.task, why: `${plan.day} of your weekly plan.` });
  }
  const fixes = p.audit?.fixes ?? [];
  fixes.slice(day * FIXES_PER_DAY, (day + 1) * FIXES_PER_DAY).forEach((f, i) => {
    const id = `fix:${day * FIXES_PER_DAY + i}`;
    tasks.push({ id, manual: true, done: done.has(id), minutes: 10, href: `${base}/audit`, title: `Website: ${f.issue}`, why: "Send this to whoever looks after your website." });
  });
  return tasks;
}

/** True when `id` is a task of this project that can be ticked by hand. */
export function isManualTask(p: Project, id: unknown): id is string {
  const m = typeof id === "string" && /^(day|fix):(\d{1,3})$/.exec(id);
  if (!m) return false;
  return Number(m[2]) < (m[1] === "day" ? p.strategy.firstWeekPlan.length : (p.audit?.fixes.length ?? 0));
}
