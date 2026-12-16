import { useMemo } from "react";
import { Link } from "react-router-dom";
import { addDays, format, isSameDay, startOfDay } from "date-fns";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  Circle,
  FolderKanban,
  Repeat,
  Sparkles,
} from "lucide-react";
import { useCollection } from "../lib/useCollection";
import { dayKey, isDue, logId, makeDone, pct, sumTallies, tally } from "../lib/Habits";
import type { CalEvent, Habit, HabitLog, Milestone, Project, Task } from "../types";

interface HomeBoardPhoto {
  title: string;
  caption?: string;
  imageUrl: string;
  postToHome?: boolean;
  createdAtLabel?: string;
}

function matchesDayOrRoutine(baseDate: Date, targetDay: Date, repeatDays?: number[]): boolean {
  if (isSameDay(baseDate, targetDay)) return true;
  if (repeatDays && repeatDays.length > 0) {
    return repeatDays.includes(targetDay.getDay());
  }
  return false;
}

function buildOccurrenceDate(template: Date, targetDay: Date): Date {
  return new Date(
    targetDay.getFullYear(),
    targetDay.getMonth(),
    targetDay.getDate(),
    template.getHours(),
    template.getMinutes(),
    template.getSeconds()
  );
}

export default function Dashboard() {
  const habitsCol = useCollection<Habit>("habits");
  const logsCol = useCollection<HabitLog>("habitLogs");
  const eventsCol = useCollection<CalEvent>("calendarEvents");
  const tasksCol = useCollection<Task>("tasks");
  const projectsCol = useCollection<Project>("projects");
  const milestonesCol = useCollection<Milestone>("milestones");
  const boardPhotosCol = useCollection<HomeBoardPhoto>("personalPhotos");

  const today = startOfDay(new Date());
  const todayKey = dayKey(today);

  const homeBoardPhotos = useMemo(
    () => boardPhotosCol.items.filter((photo) => Boolean(photo.postToHome)),
    [boardPhotosCol.items]
  );

  const activeHabits = useMemo(
    () => habitsCol.items.filter((h) => !h.archived),
    [habitsCol.items]
  );
  const dailyToday = useMemo(
    () => activeHabits.filter((h) => h.frequency === "daily" && isDue(h, today)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeHabits, todayKey]
  );
  const done = useMemo(() => makeDone(logsCol.items), [logsCol.items]);
  const todayTally = useMemo(
    () => sumTallies(dailyToday.map((h) => tally(h, today, today, done))),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [dailyToday, done, todayKey]
  );

  async function toggleHabitToday(h: Habit & { id: string }) {
    const id = logId(h.id, todayKey);
    if (done(h.id, todayKey)) await logsCol.remove(id);
    else await logsCol.set(id, { habitId: h.id, date: todayKey, done: true });
  }

  const todaySchedule = useMemo(() => {
    const items: {
      key: string;
      title: string;
      timeText: string;
      sortMs: number;
      color: string;
      isRoutine: boolean;
      kind: "event" | "task";
    }[] = [];

    for (const ev of eventsCol.items) {
      const baseStart = ev.start.toDate();
      const baseEnd = ev.end ? ev.end.toDate() : addDays(baseStart, 0);
      const isRoutine = Boolean(ev.repeatDays && ev.repeatDays.length > 0);
      if (!matchesDayOrRoutine(baseStart, today, ev.repeatDays)) continue;

      const durationMs = Math.max(15 * 60 * 1000, baseEnd.getTime() - baseStart.getTime());
      const occStart = isSameDay(baseStart, today)
        ? baseStart
        : buildOccurrenceDate(baseStart, today);
      const occEnd = ev.allDay ? baseEnd : new Date(occStart.getTime() + durationMs);

      items.push({
        key: `ev-${ev.id}`,
        title: ev.title,
        timeText: ev.allDay
          ? "All day"
          : `${format(occStart, "h:mm a")} – ${format(occEnd, "h:mm a")}`,
        sortMs: ev.allDay ? 0 : occStart.getTime(),
        color: ev.color || "#fbcfe8",
        isRoutine,
        kind: "event",
      });
    }

    for (const t of tasksCol.items) {
      if (!t.dueAt) continue;
      const baseDue = t.dueAt.toDate();
      const isRoutine = Boolean(t.repeatDays && t.repeatDays.length > 0);
      if (!matchesDayOrRoutine(baseDue, today, t.repeatDays)) continue;

      let sortMs = buildOccurrenceDate(baseDue, today).getTime();
      let timeText: string | null = null;
      if (t.repeatTime) {
        const [hh, mm] = t.repeatTime.split(":").map(Number);
        const dt = new Date(today.getFullYear(), today.getMonth(), today.getDate(), hh || 0, mm || 0);
        sortMs = dt.getTime();
        timeText = format(dt, "h:mm a");
      } else if (t.dueHasTime) {
        const dt = buildOccurrenceDate(baseDue, today);
        sortMs = dt.getTime();
        timeText = format(dt, "h:mm a");
      }

      if (timeText) {
        items.push({
          key: `task-${t.id}`,
          title: t.title,
          timeText,
          sortMs,
          color: "#fde68a",
          isRoutine,
          kind: "task",
        });
      }
    }

    return items.sort((a, b) => a.sortMs - b.sortMs);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventsCol.items, tasksCol.items, todayKey]);

  const urgentTasks = useMemo(() => {
    return tasksCol.items.filter((t) => {
      const isRoutine = Boolean(t.repeatDays && t.repeatDays.length > 0);
      const isDone = isRoutine ? Boolean(t.completedDates?.includes(todayKey)) : t.status === "done";
      if (isDone) return false;
      const matchesToday = t.dueAt ? matchesDayOrRoutine(t.dueAt.toDate(), today, t.repeatDays) : false;
      return t.priority === "urgent" || matchesToday;
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tasksCol.items, todayKey]);

  async function toggleTask(t: Task & { id: string }) {
    const isRoutine = Boolean(t.repeatDays && t.repeatDays.length > 0);
    if (isRoutine) {
      const curr = t.completedDates ?? [];
      const next = curr.includes(todayKey) ? curr.filter((d) => d !== todayKey) : [...curr, todayKey];
      await tasksCol.update(t.id, { completedDates: next });
    } else {
      await tasksCol.update(t.id, { status: t.status === "done" ? "todo" : "done" });
    }
  }

  const activeProjects = useMemo(() => {
    return projectsCol.items
      .filter((p) => !p.archived)
      .slice(0, 4)
      .map((p) => {
        const projMilestones = milestonesCol.items.filter((m) => m.projectId === p.id);
        const projTasks = tasksCol.items.filter((t) => t.projectId === p.id);
        const doneMilestones = projMilestones.filter((m) => m.completed).length;
        const doneTasks = projTasks.filter((t) => t.status === "done").length;
        const total = projMilestones.length + projTasks.length;
        const completed = doneMilestones + doneTasks;
        return {
          project: p,
          milestonesCount: projMilestones.length,
          tasksCount: projTasks.length,
          progressPct: total > 0 ? Math.round((completed / total) * 100) : 0,
        };
      });
  }, [projectsCol.items, milestonesCol.items, tasksCol.items]);

  const chipBtnClass =
    "rounded-xl border border-cocoa/35 bg-cream-50 px-2.5 py-1 font-display text-[11px] text-cocoa-800 shadow-cozy transition hover:bg-cream-100";

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] px-5 py-4 shadow-cozy">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl text-cocoa-800">Welcome back!</h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-cocoa/25 bg-[#f7dbe4] px-2.5 py-0.5 font-display text-xs text-cocoa-800">
              <Sparkles size={12} /> Cozy Life
            </span>
          </div>
          <p className="text-sm italic text-cocoa">Here&apos;s your day at a glance</p>
        </div>

        <span className="rounded-2xl border border-cocoa/25 bg-cream-50 px-3.5 py-1.5 font-display text-xs text-cocoa-800 shadow-cozy">
          {format(today, "EEE, d MMM")}
        </span>
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-6">
          <section className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
              <span className="font-display text-sm">Habits today</span>
              <Link to="/habits" className={chipBtnClass}>
                Open habits
              </Link>
            </div>

            <div className="space-y-3 p-4">
              <div className="flex items-center justify-between text-xs text-cocoa">
                <span className="font-display">
                  {todayTally.done} / {todayTally.total} done
                </span>
                <span>{pct(todayTally)}%</span>
              </div>

              <div className="h-2.5 w-full overflow-hidden rounded-full border border-cocoa/20 bg-cream-50">
                <div
                  className="h-full rounded-full bg-[#e5a8bc] transition-all"
                  style={{ width: `${pct(todayTally)}%` }}
                />
              </div>

              {dailyToday.length === 0 ? (
                <p className="text-sm text-cocoa-300">No daily habits scheduled for today.</p>
              ) : (
                <ul className="space-y-2 pt-1">
                  {dailyToday.map((h) => {
                    const isDone = done(h.id, todayKey);
                    return (
                      <li key={h.id}>
                        <button
                          type="button"
                          onClick={() => toggleHabitToday(h)}
                          className="flex w-full items-center gap-2.5 rounded-2xl border border-cocoa/15 bg-cream-50/90 px-3 py-2 text-left text-sm transition hover:bg-cream-50"
                        >
                          {isDone ? (
                            <CheckCircle2 size={17} className="shrink-0 text-[#c97490]" />
                          ) : (
                            <Circle size={17} className="shrink-0 text-cocoa-300" />
                          )}
                          <span
                            className={`truncate ${
                              isDone ? "text-cocoa-300 line-through" : "text-cocoa-800"
                            }`}
                          >
                            {h.emoji} {h.name}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
              <span className="flex items-center gap-1.5 font-display text-sm">
                <AlertCircle size={15} /> Urgent tasks
              </span>
              <Link to="/projects" className={chipBtnClass}>
                View board
              </Link>
            </div>

            <div className="p-4">
              {urgentTasks.length === 0 ? (
                <p className="text-sm text-cocoa-300">All clear!</p>
              ) : (
                <ul className="space-y-2">
                  {urgentTasks.map((t) => {
                    const isRoutine = Boolean(t.repeatDays && t.repeatDays.length > 0);
                    const isDone = isRoutine
                      ? Boolean(t.completedDates?.includes(todayKey))
                      : t.status === "done";
                    return (
                      <li
                        key={t.id}
                        className="flex items-center justify-between gap-2 rounded-2xl border border-cocoa/15 bg-cream-50 px-3 py-2 text-sm"
                      >
                        <button
                          type="button"
                          onClick={() => toggleTask(t)}
                          className="flex min-w-0 items-center gap-2 text-left"
                        >
                          {isDone ? (
                            <CheckCircle2 size={16} className="shrink-0 text-leaf-600" />
                          ) : (
                            <Circle size={16} className="shrink-0 text-berry" />
                          )}
                          <span
                            className={`truncate ${
                              isDone ? "text-cocoa-300 line-through" : "text-cocoa-800"
                            }`}
                          >
                            {t.title}
                          </span>
                        </button>

                        {t.priority === "urgent" && (
                          <span className="shrink-0 rounded-full bg-berry/15 px-2 py-0.5 font-display text-[10px] text-berry">
                            urgent
                          </span>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        </div>

        <div className="space-y-4 lg:col-span-6">
          <section className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
              <span className="flex items-center gap-1.5 font-display text-sm">
                <CalendarDays size={15} /> Today&apos;s schedule
              </span>
              <Link to="/calendar" className={chipBtnClass}>
                Open calendar
              </Link>
            </div>

            <div className="p-4">
              {todaySchedule.length === 0 ? (
                <p className="text-sm text-cocoa-300">Nothing scheduled.</p>
              ) : (
                <ul className="space-y-2">
                  {todaySchedule.map((item) => (
                    <li
                      key={item.key}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-cocoa/20 px-3.5 py-2 text-sm text-cocoa-800"
                      style={{ backgroundColor: item.color }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 font-display text-xs">
                          <span className="truncate">{item.title}</span>
                          {item.isRoutine && <Repeat size={11} className="shrink-0" />}
                        </div>
                        <div className="text-[11px] text-cocoa">{item.timeText}</div>
                      </div>
                      <span className="shrink-0 rounded-full bg-cream-50/80 px-2 py-0.5 text-[10px] font-display text-cocoa">
                        {item.kind}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </section>

          <section className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
              <span className="flex items-center gap-1.5 font-display text-sm">
                <FolderKanban size={15} /> Projects &amp; milestones
              </span>
              <Link to="/projects" className={chipBtnClass}>
                All projects
              </Link>
            </div>

            <div className="p-4">
              {activeProjects.length === 0 ? (
                <p className="text-sm text-cocoa-300">No active projects yet.</p>
              ) : (
                <div className="space-y-2.5">
                  {activeProjects.map(({ project, milestonesCount, tasksCount, progressPct }) => (
                    <Link
                      key={project.id}
                      to="/projects"
                      className="block rounded-2xl border border-cocoa/20 bg-cream-50 p-3 transition hover:bg-cream-100"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate font-display text-sm text-cocoa-800">
                          {project.emoji} {project.title}
                        </span>
                        <span className="shrink-0 rounded-full bg-[#fdf3f6] px-2 py-0.5 font-display text-[11px] text-cocoa-800">
                          {progressPct}%
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-cocoa-300">
                        {milestonesCount} milestones · {tasksCount} tasks
                      </p>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* Widgets individuais postados no Home */}
      {homeBoardPhotos.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {homeBoardPhotos.map((photo) => (
            <article
              key={photo.id}
              className="overflow-hidden rounded-3xl border border-cocoa/20 bg-[#f7efe6] p-3.5 shadow-cozy"
            >
              <img
                src={photo.imageUrl}
                alt={photo.title}
                className="h-56 w-full rounded-2xl object-cover"
              />
              <div className="mt-2.5 space-y-0.5 px-0.5">
                <h3 className="font-display text-sm text-cocoa-800">{photo.title}</h3>
                {photo.caption && <p className="text-xs text-cocoa">{photo.caption}</p>}
                {photo.createdAtLabel && (
                  <p className="pt-0.5 text-[11px] text-cocoa-300">{photo.createdAtLabel}</p>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}