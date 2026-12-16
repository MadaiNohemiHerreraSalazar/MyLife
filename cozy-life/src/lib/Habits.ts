import { addDays, eachDayOfInterval, format, startOfDay, startOfWeek } from "date-fns";
import type { Habit, HabitLog, WithId } from "../types";

export type H = WithId<Habit>;
export type DoneFn = (habitId: string, key: string) => boolean;
export interface Tally {
  done: number;
  total: number;
}

export const dayKey = (d: Date) => format(d, "yyyy-MM-dd");
/** Weeks start on Sunday, like the Notion reference. */
export const weekStartOf = (d: Date) => startOfWeek(d, { weekStartsOn: 0 });
/** One doc per habit per day (daily) or per habit per week (weekly, keyed by the week's Sunday). */
export const logId = (habitId: string, key: string) => `${habitId}_${key}`;

export function parseKey(k: string): Date {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function makeDone(logs: WithId<HabitLog>[]): DoneFn {
  const set = new Set(logs.filter((l) => l.done).map((l) => l.id));
  return (habitId, key) => set.has(logId(habitId, key));
}

/** A daily habit is due on its selected weekdays (none selected = every day). Weekly habits are never "due" on a day. */
export const isDue = (h: Habit, d: Date) =>
  h.frequency === "daily" && (h.weekdays.length === 0 || h.weekdays.includes(d.getDay()));

/** First day this habit counts from: creation day or earliest logged day, whichever is earlier. */
export function firstDay(h: H, logs: WithId<HabitLog>[], today: Date): Date {
  let first: Date | null = h.createdAt ? startOfDay(h.createdAt.toDate()) : null;
  for (const l of logs) {
    if (l.habitId !== h.id || !l.done) continue;
    const d = parseKey(l.date);
    if (!first || d < first) first = d;
  }
  return first ?? startOfDay(today);
}

export function tally(h: H, from: Date, to: Date, done: DoneFn): Tally {
  from = startOfDay(from);
  to = startOfDay(to);
  if (from > to) return { done: 0, total: 0 };
  let d = 0;
  let t = 0;
  if (h.frequency === "daily") {
    for (const day of eachDayOfInterval({ start: from, end: to })) {
      if (!isDue(h, day)) continue;
      t++;
      if (done(h.id, dayKey(day))) d++;
    }
  } else {
    for (let w = weekStartOf(from); w <= to; w = addDays(w, 7)) {
      t++;
      if (done(h.id, dayKey(w))) d++;
    }
  }
  return { done: d, total: t };
}

export const sumTallies = (ts: Tally[]): Tally =>
  ts.reduce((a, t) => ({ done: a.done + t.done, total: a.total + t.total }), { done: 0, total: 0 });

export const pct = (t: Tally) => (t.total ? Math.round((100 * t.done) / t.total) : 0);

export function streaks(h: H, done: DoneFn, today: Date, start: Date): { current: number; best: number } {
  today = startOfDay(today);
  start = startOfDay(start);
  if (start > today) return { current: 0, best: 0 };

  if (h.frequency === "daily") {
    // Current: walk back from today. Today not done yet doesn't break the streak (you can still do it).
    let day = today;
    if (isDue(h, day) && !done(h.id, dayKey(day))) day = addDays(day, -1);
    let current = 0;
    while (day >= start) {
      if (!isDue(h, day)) {
        day = addDays(day, -1);
        continue;
      }
      if (!done(h.id, dayKey(day))) break;
      current++;
      day = addDays(day, -1);
    }
    let best = 0;
    let run = 0;
    for (const d of eachDayOfInterval({ start, end: today })) {
      if (!isDue(h, d)) continue;
      if (done(h.id, dayKey(d))) {
        run++;
        best = Math.max(best, run);
      } else run = 0;
    }
    return { current, best: Math.max(best, current) };
  }

  const thisWeek = weekStartOf(today);
  const first = weekStartOf(start);
  let w = thisWeek;
  if (!done(h.id, dayKey(w))) w = addDays(w, -7);
  let current = 0;
  while (w >= first && done(h.id, dayKey(w))) {
    current++;
    w = addDays(w, -7);
  }
  let best = 0;
  let run = 0;
  for (let x = first; x <= thisWeek; x = addDays(x, 7)) {
    if (done(h.id, dayKey(x))) {
      run++;
      best = Math.max(best, run);
    } else run = 0;
  }
  return { current, best: Math.max(best, current) };
}