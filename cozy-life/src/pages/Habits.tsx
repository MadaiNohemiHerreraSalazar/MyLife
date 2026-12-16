import { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  format,
  isSameDay,
  startOfDay,
  startOfMonth,
} from "date-fns";
import { ChevronLeft, ChevronRight, Flame, Pencil, Plus, Trophy } from "lucide-react";
import { useCollection } from "../lib/useCollection";
import type { Habit, HabitLog } from "../types";
import {
  dayKey,
  firstDay,
  isDue,
  logId,
  makeDone,
  pct,
  streaks,
  sumTallies,
  tally,
  weekStartOf,
  type H,
  type Tally,
} from "../lib/Habits";
import { Band, ProgressBar } from "../components/ui/Window";
import { CheckBox } from "../components/habits/CheckBox";
import { HabitForm } from "../components/habits/HabitForm";

const DOW = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const byCreated = (a: H, b: H) => (a.createdAt?.seconds ?? 9e15) - (b.createdAt?.seconds ?? 9e15);
const schedule = (h: H) =>
  h.frequency === "weekly"
    ? "once a week"
    : h.weekdays.length === 0 || h.weekdays.length === 7
      ? "every day"
      : h.weekdays.map((d) => DOW[d]).join(" · ");

export default function Habits() {
  const habitsCol = useCollection<Habit>("habits");
  const logsCol = useCollection<HabitLog>("habitLogs");

  const today = startOfDay(new Date());
  const [year, setYear] = useState(today.getFullYear());
  const [weekOffset, setWeekOffset] = useState(0);
  const [month, setMonth] = useState(startOfMonth(today));
  const [editing, setEditing] = useState<H | "new" | null>(null);

  const habits = useMemo(() => habitsCol.items.filter((h) => !h.archived).sort(byCreated), [habitsCol.items]);
  const archived = habitsCol.items.filter((h) => h.archived);
  const daily = habits.filter((h) => h.frequency === "daily");
  const weekly = habits.filter((h) => h.frequency === "weekly");
  const done = useMemo(() => makeDone(logsCol.items), [logsCol.items]);

  const firstOf = useMemo(
    () => new Map(habits.map((h) => [h.id, firstDay(h, logsCol.items, today)])),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [habits, logsCol.items]
  );
  const clipped = (h: H, from: Date, to: Date): Tally => {
    const first = firstOf.get(h.id)!;
    return tally(h, from < first ? first : from, to, done);
  };

  async function toggle(h: H, key: string) {
    const id = logId(h.id, key);
    if (done(h.id, key)) await logsCol.remove(id);
    else await logsCol.set(id, { habitId: h.id, date: key, done: true });
  }

  async function removeHabit(h: H) {
    await Promise.all(logsCol.items.filter((l) => l.habitId === h.id).map((l) => logsCol.remove(l.id)));
    await habitsCol.remove(h.id);
  }

  // ---- derived data ----
  const todayKey = dayKey(today);
  const dailyToday = daily.filter((h) => isDue(h, today));
  const todayT = sumTallies(dailyToday.map((h) => clipped(h, today, today)));
  const thisWeekT = sumTallies(daily.map((h) => clipped(h, weekStartOf(today), today)));
  const monthT = sumTallies(daily.map((h) => clipped(h, startOfMonth(today), today)));

  const weekStart = addDays(weekStartOf(today), weekOffset * 7);
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(weekStart, i));
  const weekKey = dayKey(weekStart);
  const weeklyDone = weekly.filter((h) => done(h.id, weekKey)).length;

  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year, 11, 31);
  const yearTo = yearEnd < today ? yearEnd : today;

  const rows = habits.map((h) => {
    const first = firstOf.get(h.id)!;
    return {
      h,
      st: streaks(h, done, today, first),
      month: clipped(h, startOfMonth(today), today),
      yr: clipped(h, yearStart, yearTo),
    };
  });
  const bestNow = rows
    .filter((r) => r.h.frequency === "daily")
    .reduce<(typeof rows)[number] | null>((b, r) => (!b || r.st.current > b.st.current ? r : b), null);

  const dayScore = (day: Date): Tally => {
    let d = 0;
    let t = 0;
    for (const h of daily) {
      if (firstOf.get(h.id)! > day || !isDue(h, day)) continue;
      t++;
      if (done(h.id, dayKey(day))) d++;
    }
    return { done: d, total: t };
  };

  const monthDays = eachDayOfInterval({ start: startOfMonth(month), end: endOfMonth(month) });
  const lead = startOfMonth(month).getDay();

  const last8 = Array.from({ length: 8 }, (_, i) => {
    const ws = addDays(weekStartOf(today), (i - 7) * 7);
    const we = addDays(ws, 6);
    const t = sumTallies(daily.map((h) => clipped(h, ws, we < today ? we : today)));
    return { label: format(ws, "d/M"), value: pct(t), has: t.total > 0 };
  });

  const loading = habitsCol.loading || logsCol.loading;

  return (
    <div className="space-y-4">
      <div className="cozy-card flex items-center justify-between px-5 py-4">
        <h1 className="font-display text-2xl">Habit tracker ✿</h1>
        <button className="cozy-btn" onClick={() => setEditing("new")}>
          <Plus size={16} /> New habit
        </button>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[300px_minmax(0,1fr)]">
        {/* ---------- today ---------- */}
        <section className="space-y-3 lg:col-start-1 lg:row-start-1">
          <Band>today's habits °.✿</Band>
          <div className="cozy-card p-4">
            <h3 className="mb-3 font-display lowercase">{format(today, "EEEE")}</h3>
            <ul className="space-y-2.5">
              {dailyToday.map((h) => (
                <li key={h.id} className="flex items-center gap-3">
                  <CheckBox checked={done(h.id, todayKey)} color={h.color} onChange={() => toggle(h, todayKey)} label={h.name} />
                  <span className="min-w-0 flex-1 truncate">
                    {h.emoji} {h.name}
                  </span>
                  <button onClick={() => setEditing(h)} aria-label={`Edit ${h.name}`} className="text-cocoa-300 hover:text-cocoa">
                    <Pencil size={14} />
                  </button>
                </li>
              ))}
              {!loading && dailyToday.length === 0 && (
                <li className="text-sm text-cocoa-300">
                  {habits.length === 0 ? "No habits yet. Create your first one!" : "Nothing due today. (Edit any habit in “my habits”.)"}
                </li>
              )}
            </ul>
            {dailyToday.length > 0 && (
              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs text-cocoa-300">
                  <span>
                    {todayT.done}/{todayT.total}
                  </span>
                  <span>{pct(todayT)}%</span>
                </div>
                <ProgressBar value={todayT.done} max={todayT.total} />
              </div>
            )}
          </div>
          <button
            onClick={() => setEditing("new")}
            className="w-full rounded-2xl border-2 border-dashed border-cocoa/30 py-2.5 text-cocoa-300 hover:bg-cream-100"
          >
            + New habit
          </button>
        </section>

        {/* ---------- all habits (manage) ---------- */}
        <section className="space-y-3 lg:col-start-1 lg:row-start-2">
          <Band>my habits ✿</Band>
          <div className="cozy-card p-3">
            <ul className="space-y-0.5">
              {habits.map((h) => (
                <li key={h.id}>
                  <button
                    onClick={() => setEditing(h)}
                    className="flex w-full items-center gap-3 rounded-xl px-2 py-1.5 text-left hover:bg-cream-100"
                  >
                    <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: h.color }} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">
                        {h.emoji} {h.name}
                      </span>
                      <span className="block text-xs text-cocoa-300">{schedule(h)}</span>
                    </span>
                    <Pencil size={14} className="shrink-0 text-cocoa-300" />
                  </button>
                </li>
              ))}
              {!loading && habits.length === 0 && <li className="px-2 py-1 text-sm text-cocoa-300">No habits yet.</li>}
            </ul>

            {archived.length > 0 && (
              <div className="mt-3 border-t border-cocoa/10 pt-3">
                <h3 className="mb-1 px-2 text-xs text-cocoa-300">archived</h3>
                <ul className="space-y-1 text-sm">
                  {archived.map((h) => (
                    <li key={h.id} className="flex items-center justify-between gap-2 px-2">
                      <span className="min-w-0 flex-1 truncate text-cocoa-300">
                        {h.emoji} {h.name}
                      </span>
                      <button className="text-leaf-600 underline" onClick={() => habitsCol.update(h.id, { archived: false })}>
                        Restore
                      </button>
                      <button
                        className="text-berry underline"
                        onClick={() => window.confirm(`Delete "${h.name}" and its history?`) && removeHabit(h)}
                      >
                        Delete
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>

        {/* ---------- right column ---------- */}
        <div className="space-y-4 lg:col-start-2 lg:row-span-3 lg:row-start-1">
          {/* week board */}
          <section className="space-y-3">
            <Band tone="gray">daily habits ✧˖°</Band>
            <div className="cozy-card p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1 rounded-full bg-cream-100 px-3 py-1.5 font-display text-sm">
                  {format(weekStart, "MMM d")} – {format(addDays(weekStart, 6), "MMM d, yyyy")}
                </div>
                <div className="flex items-center gap-1">
                  <button className="cozy-btn-ghost !px-2 !py-1" onClick={() => setWeekOffset((w) => w - 1)} aria-label="Previous week">
                    <ChevronLeft size={16} />
                  </button>
                  <button className="cozy-btn-ghost !px-3 !py-1" onClick={() => setWeekOffset(0)}>
                    Today
                  </button>
                  <button className="cozy-btn-ghost !px-2 !py-1" onClick={() => setWeekOffset((w) => w + 1)} aria-label="Next week">
                    <ChevronRight size={16} />
                  </button>
                </div>
              </div>

              <div className="overflow-x-auto">
                <div className="grid min-w-[620px] grid-cols-7 gap-1.5">
                  {weekDays.map((day) => {
                    const key = dayKey(day);
                    const isToday = isSameDay(day, today);
                    const future = day > today;
                    const score = dayScore(day);
                    return (
                      <div key={key} className="flex flex-col">
                        <div className="mb-1 text-center text-xs text-cocoa-300">{DOW[day.getDay()]}</div>
                        <div className="mb-1.5 flex justify-center">
                          <span
                            className={`grid h-8 w-8 place-items-center rounded-full font-display ${
                              isToday ? "bg-berry text-cream-50" : ""
                            }`}
                          >
                            {format(day, "d")}
                          </span>
                        </div>
                        <div className={`min-h-[7rem] flex-1 rounded-2xl border-2 border-cocoa/20 bg-cream-100/60 p-2 ${future ? "opacity-60" : ""}`}>
                          <ul className="space-y-1.5">
                            {daily.map((h) => {
                              const due = isDue(h, day);
                              return (
                                <li key={h.id} className="flex items-center gap-1.5">
                                  {due ? (
                                    <CheckBox
                                      size={20}
                                      checked={done(h.id, key)}
                                      color={h.color}
                                      disabled={future}
                                      onChange={() => toggle(h, key)}
                                      label={`${h.name} ${key}`}
                                    />
                                  ) : (
                                    <span className="grid h-5 w-5 place-items-center text-cocoa/30">·</span>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => setEditing(h)}
                                    className={`truncate text-left text-xs hover:underline ${due ? "" : "text-cocoa/30"}`}
                                    title={`Edit ${h.name}`}
                                  >
                                    {h.emoji} {h.name}
                                  </button>
                                </li>
                              );
                            })}
                          </ul>
                          {score.total > 0 && !future && (
                            <div className="mt-2 text-center text-[10px] text-cocoa-300">
                              {score.done}/{score.total}
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
              {daily.length === 0 && !loading && <p className="mt-3 text-sm text-cocoa-300">Add a daily habit to fill the week.</p>}
            </div>
          </section>

          {/* weekly habits */}
          <section className="space-y-3">
            <Band tone="gray">weekly habits ₊˚ʚ</Band>
            <div className="cozy-card p-4">
              <h3 className="mb-3 font-display lowercase">
                {weekOffset === 0 ? "this week" : `week of ${format(weekStart, "MMM d")}`} ⋆
              </h3>
              <ul className="space-y-2.5">
                {weekly.map((h) => (
                  <li key={h.id} className="flex items-center gap-3">
                    <CheckBox
                      checked={done(h.id, weekKey)}
                      color={h.color}
                      disabled={weekStart > today}
                      onChange={() => toggle(h, weekKey)}
                      label={h.name}
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {h.emoji} {h.name}
                    </span>
                    <button onClick={() => setEditing(h)} aria-label={`Edit ${h.name}`} className="text-cocoa-300 hover:text-cocoa">
                      <Pencil size={14} />
                    </button>
                  </li>
                ))}
                {weekly.length === 0 && <li className="text-sm text-cocoa-300">No weekly habits. (laundry, groceries, meal prep…)</li>}
              </ul>
              {weekly.length > 0 && (
                <div className="mt-4 flex items-center gap-3">
                  <span className="w-10 text-sm">{Math.round((100 * weeklyDone) / weekly.length)}%</span>
                  <div className="flex-1">
                    <ProgressBar value={weeklyDone} max={weekly.length} />
                  </div>
                </div>
              )}
            </div>
          </section>

          {/* stats */}
          <section className="space-y-3">
            <Band tone="gray">stats ⋆˙⟡</Band>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <Stat label="today" value={`${pct(todayT)}%`} sub={`${todayT.done}/${todayT.total} done`} />
              <Stat label="this week" value={`${pct(thisWeekT)}%`} sub={`${thisWeekT.done}/${thisWeekT.total}`} />
              <Stat label="this month" value={`${pct(monthT)}%`} sub={`${monthT.done}/${monthT.total}`} />
              <Stat
                label="best streak now"
                value={bestNow ? `${bestNow.st.current}` : "0"}
                sub={bestNow && bestNow.st.current > 0 ? `${bestNow.h.emoji} ${bestNow.h.name}` : "start one today!"}
                icon={<Flame size={16} className="text-berry" />}
              />
            </div>

            <div className="grid gap-3 xl:grid-cols-2">
              {/* month heatmap */}
              <div className="cozy-card p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display">{format(month, "MMMM yyyy")}</h3>
                  <div className="flex gap-1">
                    <button className="cozy-btn-ghost !px-2 !py-1" onClick={() => setMonth((m) => addMonths(m, -1))} aria-label="Previous month">
                      <ChevronLeft size={16} />
                    </button>
                    <button className="cozy-btn-ghost !px-2 !py-1" onClick={() => setMonth((m) => addMonths(m, 1))} aria-label="Next month">
                      <ChevronRight size={16} />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1 text-center text-[11px] text-cocoa-300">
                  {DOW.map((d) => (
                    <div key={d}>{d[0]}</div>
                  ))}
                </div>
                <div className="mt-1 grid grid-cols-7 gap-1">
                  {Array.from({ length: lead }, (_, i) => (
                    <div key={`b${i}`} />
                  ))}
                  {monthDays.map((day) => {
                    const s = dayScore(day);
                    const ratio = s.total ? s.done / s.total : 0;
                    const future = day > today;
                    return (
                      <div
                        key={dayKey(day)}
                        title={`${format(day, "MMM d")}: ${s.done}/${s.total}`}
                        className={`grid aspect-square place-items-center rounded-lg text-[11px] ${
                          future ? "border border-dashed border-cocoa/20 text-cocoa/40" : ratio > 0.55 ? "text-cream-50" : ""
                        } ${isSameDay(day, today) ? "ring-2 ring-berry" : ""}`}
                        style={{
                          background: future ? "transparent" : ratio === 0 ? "#f3e5b8" : `rgba(122,154,60,${0.25 + 0.75 * ratio})`,
                        }}
                      >
                        {format(day, "d")}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-cocoa-300">Darker green = more of that day's habits completed.</p>
              </div>

              {/* last 8 weeks */}
              <div className="cozy-card p-4">
                <h3 className="mb-3 font-display">last 8 weeks</h3>
                <div className="flex h-40 items-end gap-2">
                  {last8.map((w) => (
                    <div key={w.label} className="flex h-full flex-1 flex-col items-center justify-end gap-1">
                      <span className="text-[10px] text-cocoa-300">{w.has ? `${w.value}%` : ""}</span>
                      <div
                        className="w-full rounded-t-lg bg-leaf"
                        style={{ height: `${Math.max(w.has ? w.value : 0, 2)}%`, opacity: w.has ? 1 : 0.2 }}
                      />
                      <span className="text-[10px] text-cocoa-300">{w.label}</span>
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs text-cocoa-300">Share of daily habits completed each week.</p>
              </div>
            </div>

            {/* per-habit table */}
            <div className="cozy-card overflow-x-auto p-4">
              <table className="w-full min-w-[420px] text-sm">
                <thead>
                  <tr className="text-left text-xs text-cocoa-300">
                    <th className="pb-2 font-normal">habit</th>
                    <th className="pb-2 text-center font-normal">
                      <Flame size={14} className="mx-auto" aria-label="current streak" />
                    </th>
                    <th className="pb-2 text-center font-normal">
                      <Trophy size={14} className="mx-auto" aria-label="best streak" />
                    </th>
                    <th className="pb-2 text-center font-normal">month</th>
                    <th className="pb-2 text-center font-normal">{year}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ h, st, month: m, yr }) => (
                    <tr key={h.id} className="border-t border-cocoa/10">
                      <td className="py-2">
                        <button className="text-left hover:underline" onClick={() => setEditing(h)}>
                          {h.emoji} {h.name}
                          {h.frequency === "weekly" && <span className="ml-1 text-xs text-cocoa-300">(weekly)</span>}
                        </button>
                      </td>
                      <td className="text-center font-display">
                        {st.current}
                        <span className="text-xs text-cocoa-300">{h.frequency === "weekly" ? "w" : "d"}</span>
                      </td>
                      <td className="text-center font-display">
                        {st.best}
                        <span className="text-xs text-cocoa-300">{h.frequency === "weekly" ? "w" : "d"}</span>
                      </td>
                      <td className="text-center">{m.total ? `${pct(m)}%` : "–"}</td>
                      <td className="text-center">{yr.total ? `${pct(yr)}%` : "–"}</td>
                    </tr>
                  ))}
                  {rows.length === 0 && (
                    <tr>
                      <td colSpan={5} className="py-3 text-cocoa-300">
                        Stats show up here once you have habits.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

        </div>

        {/* ---------- yearly overview ---------- */}
        <section className="space-y-3 lg:col-start-1 lg:row-start-3">
          <Band>yearly overview ☆•.</Band>
          <div className="flex gap-2">
            {[today.getFullYear() - 1, today.getFullYear(), today.getFullYear() + 1].map((y) => (
              <button
                key={y}
                onClick={() => setYear(y)}
                className={`rounded-full px-4 py-1.5 font-display text-sm ${year === y ? "bg-cream-200" : "text-cocoa-300 hover:bg-cream-100"}`}
              >
                {y}
              </button>
            ))}
          </div>
          <div className="cozy-card p-4">
            <ul className="space-y-3">
              {rows.map(({ h, yr }) => (
                <li key={h.id}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>
                      {h.emoji} {h.name}
                    </span>
                    <span>{yr.total ? `${pct(yr)}%` : "–"}</span>
                  </div>
                  <ProgressBar value={yr.done} max={yr.total} />
                </li>
              ))}
              {rows.length === 0 && <li className="text-sm text-cocoa-300">Nothing to show yet.</li>}
            </ul>
          </div>
        </section>
      </div>

      {editing && (
        <HabitForm
          habit={editing === "new" ? null : editing}
          onClose={() => setEditing(null)}
          onSave={(data) => (editing === "new" ? habitsCol.add(data) : habitsCol.update(editing.id, data))}
          onArchive={editing === "new" ? undefined : () => habitsCol.update(editing.id, { archived: true })}
          onDelete={editing === "new" ? undefined : () => removeHabit(editing)}
        />
      )}
    </div>
  );
}

function Stat({ label, value, sub, icon }: { label: string; value: string; sub: string; icon?: React.ReactNode }) {
  return (
    <div className="cozy-card p-3">
      <div className="flex items-center gap-1 text-xs text-cocoa-300">
        {icon}
        {label}
      </div>
      <div className="font-display text-2xl">{value}</div>
      <div className="truncate text-xs text-cocoa-300">{sub}</div>
    </div>
  );
}