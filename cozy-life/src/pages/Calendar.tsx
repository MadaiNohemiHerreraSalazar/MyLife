import { useMemo, useState } from "react";
import {
  addDays,
  addMonths,
  addWeeks,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  isToday,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import {
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Circle,
  Clock,
  ListTodo,
  Plus,
  Repeat,
} from "lucide-react";
import { useCollection } from "../lib/useCollection";
import { Band } from "../components/ui/Window";
import { CALENDAR_COLORS, EventFormModal } from "../components/calendar/EventFormModal";
import { TaskRoutineModal } from "../components/calendar/TaskRoutineModal";
import {
  CYCLE_PHASES,
  getCyclePhaseForDate,
  type CycleConfig,
  type CyclePhaseId,
} from "../components/period/PeriodModule";
import type { CalEvent, Milestone, Task, WithId } from "../types";

const MINI_WEEKDAYS = ["S", "M", "T", "W", "T", "F", "S"];
const HOURS = Array.from({ length: 18 }, (_, i) => i + 6); // 6 AM to 11 PM
const LEGEND_PHASE_IDS: CyclePhaseId[] = ["menstrual", "follicular", "ovulatory", "luteal"];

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

type DayOccurrence =
  | {
      kind: "event";
      key: string;
      id: string;
      title: string;
      color: string;
      start: Date;
      end: Date;
      allDay: boolean;
      notes?: string;
      isRoutine: boolean;
      raw: WithId<CalEvent>;
    }
  | {
      kind: "task";
      key: string;
      id: string;
      title: string;
      color: string;
      date: Date;
      hour: number | null;
      minute: number;
      timeLabel: string | null;
      done: boolean;
      isRoutine: boolean;
      raw: WithId<Task>;
    }
  | {
      kind: "milestone";
      key: string;
      id: string;
      title: string;
      color: string;
      date: Date;
      done: boolean;
      isRoutine: false;
      raw: WithId<Milestone>;
    };

export default function Calendar() {
  const eventsCol = useCollection<CalEvent>("calendarEvents");
  const tasksCol = useCollection<Task>("tasks");
  const milestonesCol = useCollection<Milestone>("milestones");
  const cycleCol = useCollection<CycleConfig>("cycleRecords");

  const [currentMonth, setCurrentMonth] = useState<Date>(() => new Date());
  const [selectedDate, setSelectedDate] = useState<Date>(() => new Date());
  const [slotStep, setSlotStep] = useState<15 | 30>(30);

  const [eventModal, setEventModal] = useState<{
    event: WithId<CalEvent> | null;
    date?: Date;
    startTime?: string;
  } | null>(null);

  const [taskModal, setTaskModal] = useState<{
    task: WithId<Task> | null;
    date?: Date;
    startTime?: string;
  } | null>(null);

  const activeCycleConfig: CycleConfig = useMemo(
    () =>
      cycleCol.items[0] ?? {
        lastStartDateStr: format(new Date(), "yyyy-MM-dd"),
        cycleLengthDays: 28,
        periodLengthDays: 5,
      },
    [cycleCol.items]
  );

  const miniMonthDays = useMemo(() => {
    const start = startOfWeek(startOfMonth(currentMonth), { weekStartsOn: 0 });
    const end = endOfWeek(endOfMonth(currentMonth), { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [currentMonth]);

  const weekDays = useMemo(() => {
    const start = startOfWeek(selectedDate, { weekStartsOn: 0 });
    const end = endOfWeek(selectedDate, { weekStartsOn: 0 });
    return eachDayOfInterval({ start, end });
  }, [selectedDate]);

  function getOccurrencesForDay(day: Date): DayOccurrence[] {
    const dayKey = format(day, "yyyy-MM-dd");
    const list: DayOccurrence[] = [];

    for (const ev of eventsCol.items) {
      const baseStart = ev.start.toDate();
      const baseEnd = ev.end ? ev.end.toDate() : addDays(baseStart, 0);
      const isRoutine = Boolean(ev.repeatDays && ev.repeatDays.length > 0);

      if (!matchesDayOrRoutine(baseStart, day, ev.repeatDays)) continue;

      const durationMs = Math.max(15 * 60 * 1000, baseEnd.getTime() - baseStart.getTime());
      const occStart = isSameDay(baseStart, day) ? baseStart : buildOccurrenceDate(baseStart, day);
      const occEnd = ev.allDay ? baseEnd : new Date(occStart.getTime() + durationMs);

      list.push({
        kind: "event",
        key: `ev-${ev.id}-${dayKey}`,
        id: ev.id,
        title: ev.title,
        color: ev.color || CALENDAR_COLORS[1].hex,
        start: occStart,
        end: occEnd,
        allDay: ev.allDay,
        notes: ev.notes,
        isRoutine,
        raw: ev,
      });
    }

    for (const t of tasksCol.items) {
      if (!t.dueAt) continue;
      const baseDue = t.dueAt.toDate();
      const isRoutine = Boolean(t.repeatDays && t.repeatDays.length > 0);

      if (!matchesDayOrRoutine(baseDue, day, t.repeatDays)) continue;

      const isDoneForDay = isRoutine
        ? Boolean(t.completedDates?.includes(dayKey))
        : t.status === "done";

      let hour: number | null = null;
      let minute = 0;
      let timeLabel: string | null = null;
      if (t.repeatTime) {
        const [hh, mm] = t.repeatTime.split(":").map(Number);
        hour = hh;
        minute = mm || 0;
        const sample = new Date(2026, 0, 1, hh || 0, mm || 0);
        timeLabel = format(sample, "h:mm a");
      } else if (t.dueHasTime) {
        hour = baseDue.getHours();
        minute = baseDue.getMinutes();
        timeLabel = format(baseDue, "h:mm a");
      }

      list.push({
        kind: "task",
        key: `task-${t.id}-${dayKey}`,
        id: t.id,
        title: t.title,
        color: "#fde68a",
        date: day,
        hour,
        minute,
        timeLabel,
        done: isDoneForDay,
        isRoutine,
        raw: t,
      });
    }

    for (const m of milestonesCol.items) {
      if (!m.targetDate) continue;
      const target = m.targetDate.toDate();
      if (!isSameDay(target, day)) continue;

      list.push({
        kind: "milestone",
        key: `ms-${m.id}-${dayKey}`,
        id: m.id,
        title: `🎯 ${m.title}`,
        color: "#ddd6fe",
        date: day,
        done: m.completed,
        isRoutine: false,
        raw: m,
      });
    }

    return list;
  }

  const visibleDays = useMemo(() => {
    const map = new Map<string, Date>();
    for (const d of miniMonthDays) map.set(format(d, "yyyy-MM-dd"), d);
    for (const d of weekDays) map.set(format(d, "yyyy-MM-dd"), d);
    return Array.from(map.values());
  }, [miniMonthDays, weekDays]);

  const occurrencesByDayKey = useMemo(() => {
    const map = new Map<string, DayOccurrence[]>();
    for (const d of visibleDays) {
      map.set(format(d, "yyyy-MM-dd"), getOccurrencesForDay(d));
    }
    return map;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visibleDays, eventsCol.items, tasksCol.items, milestonesCol.items]);

  const selectedDayKey = format(selectedDate, "yyyy-MM-dd");
  const selectedDayItems = occurrencesByDayKey.get(selectedDayKey) ?? [];
  const selectedDayPhase = useMemo(
    () => getCyclePhaseForDate(selectedDate, activeCycleConfig),
    [selectedDate, activeCycleConfig]
  );

  const checklistForDay = useMemo(() => {
    return selectedDayItems.filter(
      (i): i is Extract<DayOccurrence, { kind: "task" | "milestone" }> =>
        i.kind === "task" || i.kind === "milestone"
    );
  }, [selectedDayItems]);

  const pendingTasksCount = checklistForDay.filter((i) => !i.done).length;

  function handleSelectDay(day: Date) {
    setSelectedDate(day);
    if (!isSameMonth(day, currentMonth)) {
      setCurrentMonth(day);
    }
  }

  async function toggleChecklistItem(item: Extract<DayOccurrence, { kind: "task" | "milestone" }>) {
    if (item.kind === "task") {
      if (item.isRoutine) {
        const current = item.raw.completedDates ?? [];
        const nextDates = current.includes(selectedDayKey)
          ? current.filter((d) => d !== selectedDayKey)
          : [...current, selectedDayKey];
        await tasksCol.update(item.raw.id, { completedDates: nextDates });
      } else {
        await tasksCol.update(item.raw.id, {
          status: item.raw.status === "done" ? "todo" : "done",
        });
      }
    } else {
      await milestonesCol.update(item.raw.id, { completed: !item.raw.completed });
    }
  }

  return (
    <div className="space-y-4">
      {/* Top toolbar matching Google Calendar + Cozy Life */}
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <h1 className="rounded-xl border-2 border-cocoa/70 bg-leaf px-3 py-1 font-display text-xl text-cream-50 shadow-cozy">
            Calendar
          </h1>
          <button
            type="button"
            className="cozy-btn-ghost !px-3 !py-1.5 text-xs"
            onClick={() => {
              const now = new Date();
              setCurrentMonth(now);
              setSelectedDate(now);
            }}
          >
            Today
          </button>
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous week"
              onClick={() => {
                const prev = subWeeks(selectedDate, 1);
                setSelectedDate(prev);
                setCurrentMonth(prev);
              }}
              className="rounded-full border border-cocoa/25 bg-cream-50 p-1.5 text-cocoa hover:bg-cream-100"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              type="button"
              aria-label="Next week"
              onClick={() => {
                const next = addWeeks(selectedDate, 1);
                setSelectedDate(next);
                setCurrentMonth(next);
              }}
              className="rounded-full border border-cocoa/25 bg-cream-50 p-1.5 text-cocoa hover:bg-cream-100"
            >
              <ChevronRight size={16} />
            </button>
          </div>
          <span className="rounded-xl border-2 border-cocoa/40 bg-cream-50 px-3 py-1 font-display text-sm text-cocoa-800 shadow-cozy">
            {format(selectedDate, "MMMM yyyy")}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-full border border-cocoa/20 bg-cream-50 px-2.5 py-1 text-xs text-cocoa-300">
            <Clock size={13} />
            <button
              type="button"
              onClick={() => setSlotStep(15)}
              className={`rounded-full px-2 py-0.5 font-display ${
                slotStep === 15 ? "bg-leaf text-cream-50" : "text-cocoa"
              }`}
            >
              15m
            </button>
            <button
              type="button"
              onClick={() => setSlotStep(30)}
              className={`rounded-full px-2 py-0.5 font-display ${
                slotStep === 30 ? "bg-leaf text-cream-50" : "text-cocoa"
              }`}
            >
              30m
            </button>
          </div>

          <button
            type="button"
            className="cozy-btn-ghost !px-3.5 !py-1.5 text-xs"
            onClick={() => setTaskModal({ task: null, date: selectedDate })}
          >
            <Plus size={15} /> Task / routine
          </button>

          <button
            type="button"
            className="cozy-btn"
            onClick={() => setEventModal({ event: null, date: selectedDate })}
          >
            <Plus size={16} /> Create
          </button>
        </div>
      </header>

      {/* Main Google Calendar layout: Left mini-calendar & tasks + Right full week grid */}
      <div className="grid gap-4 lg:grid-cols-12">
        {/* Left column (3 cols): Mini monthly calendar + selected day tasks */}
        <aside className="space-y-4 lg:col-span-3">
          <div className="cozy-card p-3">
            <div className="mb-2 flex items-center justify-between px-1">
              <span className="font-display text-xs text-cocoa-800">
                {format(currentMonth, "MMMM yyyy")}
              </span>
              <div className="flex items-center gap-0.5">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
                  className="rounded-full p-1 text-cocoa hover:bg-cream-200"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
                  className="rounded-full p-1 text-cocoa hover:bg-cream-200"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>

            <div className="mb-1 grid grid-cols-7 text-center font-display text-[10px] text-cocoa-300">
              {MINI_WEEKDAYS.map((d, idx) => (
                <div key={`${d}-${idx}`} className="py-0.5">
                  {d}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-7 gap-0.5 text-center">
              {miniMonthDays.map((day) => {
                const inMonth = isSameMonth(day, currentMonth);
                const selected = isSameDay(day, selectedDate);
                const todayFlag = isToday(day);
                const phase = getCyclePhaseForDate(day, activeCycleConfig);

                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    onClick={() => handleSelectDay(day)}
                    title={`${format(day, "MMM d")} · ${phase.name}`}
                    className={`relative flex h-8 w-full flex-col items-center justify-center rounded-xl font-display text-xs transition ${
                      todayFlag
                        ? "bg-berry text-cream-50"
                        : selected
                        ? "bg-leaf text-cream-50"
                        : "text-cocoa-800 hover:bg-cream-200"
                    } ${!inMonth ? "opacity-35" : ""}`}
                  >
                    <span className="leading-none">{format(day, "d")}</span>
                    <span
                      aria-label={phase.name}
                      className="mt-1 h-1.5 w-1.5 rounded-full border border-cocoa/30"
                      style={{ backgroundColor: phase.dotColor }}
                    />
                  </button>
                );
              })}
            </div>
          </div>

          {/* Pending tasks & milestones for selected day */}
          <div className="cozy-card p-3.5">
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-display text-xs text-cocoa-800">
                <ListTodo size={14} className="text-leaf-600" />
                <span>{format(selectedDate, "MMM d")} tasks</span>
              </div>
              <span className="rounded-full bg-cream-200 px-2 py-0.5 font-display text-[10px] text-cocoa">
                {pendingTasksCount} pending
              </span>
            </div>

            <div className="mb-2.5 flex items-center gap-1.5 rounded-xl border border-cocoa/15 bg-cream-100/80 px-2.5 py-1.5 text-[11px] text-cocoa">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-cocoa/30"
                style={{ backgroundColor: selectedDayPhase.dotColor }}
              />
              <span className="truncate font-display text-cocoa-800">
                {selectedDayPhase.name}
              </span>
            </div>

            {checklistForDay.length === 0 ? (
              <p className="text-xs italic text-cocoa-300">No tasks or milestones today.</p>
            ) : (
              <ul className="space-y-1.5">
                {checklistForDay.map((item) => (
                  <li
                    key={item.key}
                    className="flex items-center justify-between gap-2 rounded-xl border border-cocoa/15 bg-cream-100/70 px-2.5 py-1.5 text-xs"
                  >
                    <button
                      type="button"
                      onClick={() => toggleChecklistItem(item)}
                      className="flex min-w-0 items-center gap-1.5 text-left"
                    >
                      {item.done ? (
                        <CheckCircle2 size={15} className="shrink-0 text-leaf-600" />
                      ) : (
                        <Circle size={15} className="shrink-0 text-cocoa-300" />
                      )}
                      <span
                        className={`truncate ${
                          item.done ? "text-cocoa-300 line-through" : "text-cocoa-800"
                        }`}
                      >
                        {item.title}
                      </span>
                    </button>

                    {item.kind === "task" && (
                      <button
                        type="button"
                        onClick={() => setTaskModal({ task: item.raw, date: selectedDate })}
                        className="shrink-0 text-[11px] text-cocoa-300 hover:text-cocoa-800"
                      >
                        Edit
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        {/* Right column (9 cols): Full 7-day week schedule */}
        <section className="space-y-2 lg:col-span-9">
          <Band tone="gray">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-display">
                {format(weekDays[0], "MMM d")} – {format(weekDays[6], "MMM d, yyyy")}
              </span>

              <div className="flex flex-wrap items-center gap-3 text-[11px]">
                {LEGEND_PHASE_IDS.map((phaseId) => {
                  const phase = CYCLE_PHASES[phaseId];
                  return (
                    <span key={phase.id} className="inline-flex items-center gap-1">
                      <span
                        className="h-2 w-2 rounded-full border border-cocoa/35"
                        style={{ backgroundColor: phase.dotColor }}
                      />
                      <span>{phase.name.replace(" Phase", "")}</span>
                    </span>
                  );
                })}
                <span className="opacity-75">· {slotStep}-min grid</span>
              </div>
            </div>
          </Band>

          <div className="cozy-card overflow-x-auto p-2 sm:p-3">
            <div className="min-w-[680px]">
              {/* Week day headers (SUN - SAT) */}
              <div className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] border-b border-cocoa/15 pb-2">
                <div className="flex items-end justify-end pr-2 text-[10px] text-cocoa-300">
                  {format(new Date(), "O")}
                </div>

                {weekDays.map((day) => {
                  const selected = isSameDay(day, selectedDate);
                  const todayFlag = isToday(day);
                  const dKey = format(day, "yyyy-MM-dd");
                  const phase = getCyclePhaseForDate(day, activeCycleConfig);
                  const dayPending = (occurrencesByDayKey.get(dKey) ?? []).filter(
                    (i) => (i.kind === "task" || i.kind === "milestone") && !i.done
                  ).length;

                  return (
                    <button
                      key={dKey}
                      type="button"
                      onClick={() => handleSelectDay(day)}
                      title={`${phase.name} — ${phase.seasonTagline}`}
                      className={`flex flex-col items-center rounded-xl py-1 transition ${
                        selected ? "bg-cream-200/80" : "hover:bg-cream-100"
                      }`}
                    >
                      <span className="font-display text-[10px] text-cocoa-300">
                        {format(day, "EEE").toUpperCase()}
                      </span>
                      <span
                        className={`mt-0.5 inline-flex h-7 w-7 items-center justify-center rounded-full font-display text-xs ${
                          todayFlag
                            ? "bg-berry text-cream-50"
                            : selected
                            ? "bg-leaf text-cream-50"
                            : "text-cocoa-800"
                        }`}
                      >
                        {format(day, "d")}
                      </span>
                      <span
                        aria-label={phase.name}
                        className="mt-1 h-2 w-2 rounded-full border border-cocoa/35"
                        style={{ backgroundColor: phase.dotColor }}
                      />
                      {dayPending > 0 && (
                        <span className="mt-1 rounded-full bg-cream-200 px-1.5 py-0.2 text-[9px] font-display text-cocoa">
                          {dayPending} tasks
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Time rows across all 7 days */}
              <div className="max-h-[620px] overflow-y-auto divide-y divide-cocoa/10">
                {HOURS.map((hour) => {
                  const hourLabel = format(new Date(2026, 0, 1, hour, 0), "h a");
                  const subSlots = Array.from({ length: 60 / slotStep }, (_, idx) => idx * slotStep);

                  return (
                    <div
                      key={hour}
                      className="grid grid-cols-[54px_repeat(7,minmax(0,1fr))] divide-x divide-cocoa/10"
                    >
                      <div className="pt-1 pr-2 text-right font-display text-[10px] text-cocoa-300">
                        {hourLabel}
                      </div>

                      {weekDays.map((day) => {
                        const dKey = format(day, "yyyy-MM-dd");
                        const dayItems = occurrencesByDayKey.get(dKey) ?? [];
                        const timedEvents = dayItems.filter(
                          (i): i is Extract<DayOccurrence, { kind: "event" }> =>
                            i.kind === "event" && !i.allDay
                        );
                        const timedTasks = dayItems.filter(
                          (i): i is Extract<DayOccurrence, { kind: "task" }> =>
                            i.kind === "task" && i.hour !== null
                        );

                        return (
                          <div key={`${dKey}-${hour}`} className="space-y-0.5 p-1">
                            {subSlots.map((mins) => {
                              const hh = String(hour).padStart(2, "0");
                              const mm = String(mins).padStart(2, "0");
                              const timeVal = `${hh}:${mm}`;
                              const slotStartMins = hour * 60 + mins;

                              const slotEvents = timedEvents.filter(
                                (ev) =>
                                  ev.start.getHours() === hour &&
                                  Math.floor(ev.start.getMinutes() / slotStep) * slotStep === mins
                              );

                              const isCoveredByEarlierEvent = timedEvents.some((ev) => {
                                const evStartMins = ev.start.getHours() * 60 + ev.start.getMinutes();
                                const evEndMins = Math.max(
                                  evStartMins + slotStep,
                                  ev.end.getHours() * 60 + ev.end.getMinutes()
                                );
                                return evStartMins < slotStartMins && evEndMins > slotStartMins;
                              });

                              const slotTasks = timedTasks.filter(
                                (tk) =>
                                  tk.hour === hour &&
                                  Math.floor(tk.minute / slotStep) * slotStep === mins
                              );

                              const hasItems = slotEvents.length > 0 || slotTasks.length > 0;
                              if (isCoveredByEarlierEvent && !hasItems) return null;

                              return (
                                <div key={timeVal} className="space-y-0.5">
                                  {slotEvents.map((ev) => {
                                    const startFmt = format(ev.start, "h:mm");
                                    const endFmt = format(ev.end, "h:mma").toLowerCase();
                                    const startTotal =
                                      ev.start.getHours() * 60 + ev.start.getMinutes();
                                    const endTotal = Math.max(
                                      startTotal + slotStep,
                                      ev.end.getHours() * 60 + ev.end.getMinutes()
                                    );
                                    const spanCount = Math.max(
                                      1,
                                      Math.ceil((endTotal - startTotal) / slotStep)
                                    );
                                    const minHeightPx = spanCount * 24 + (spanCount - 1) * 2;

                                    return (
                                      <button
                                        key={ev.key}
                                        type="button"
                                        onClick={() =>
                                          setEventModal({ event: ev.raw, date: day })
                                        }
                                        style={{
                                          backgroundColor: ev.color,
                                          minHeight: `${minHeightPx}px`,
                                        }}
                                        className="flex w-full flex-col justify-between rounded-lg border border-cocoa/20 px-1.5 py-1 text-left transition hover:brightness-95"
                                      >
                                        <div className="flex items-start justify-between gap-1 font-display text-[10px] leading-tight text-cocoa-800">
                                          <span className="line-clamp-2">{ev.title}</span>
                                          {ev.isRoutine && (
                                            <Repeat size={10} className="mt-0.5 shrink-0" />
                                          )}
                                        </div>
                                        <div className="text-[9px] leading-tight text-cocoa">
                                          {startFmt}–{endFmt}
                                        </div>
                                      </button>
                                    );
                                  })}

                                  {slotTasks.map((tk) => (
                                    <button
                                      key={tk.key}
                                      type="button"
                                      onClick={() =>
                                        setTaskModal({ task: tk.raw, date: day })
                                      }
                                      className="flex w-full items-center justify-between rounded-lg border border-dashed border-cocoa/30 bg-[#fef3c7] px-1.5 py-0.5 text-left text-[10px] text-cocoa-800 transition hover:brightness-95"
                                    >
                                      <span
                                        className={`truncate ${
                                          tk.done ? "line-through opacity-60" : "font-display"
                                        }`}
                                      >
                                        ✓ {tk.title}
                                      </span>
                                    </button>
                                  ))}

                                  {!hasItems && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setEventModal({
                                          event: null,
                                          date: day,
                                          startTime: timeVal,
                                        })
                                      }
                                      aria-label={`Add event on ${format(day, "MMM d")} at ${timeVal}`}
                                      className="h-3.5 w-full rounded transition hover:bg-cream-200/70"
                                    />
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      </div>

      {eventModal && (
        <EventFormModal
          event={eventModal.event}
          defaultDate={eventModal.date ?? selectedDate}
          defaultStartTime={eventModal.startTime}
          onClose={() => setEventModal(null)}
          onSave={(data) =>
            eventModal.event
              ? eventsCol.update(eventModal.event.id, data)
              : eventsCol.add({ ...data, ref: null, rrule: null })
          }
          onDelete={
            eventModal.event ? () => eventsCol.remove(eventModal.event!.id) : undefined
          }
        />
      )}

      {taskModal && (
        <TaskRoutineModal
          task={taskModal.task}
          defaultDate={taskModal.date ?? selectedDate}
          defaultTime={taskModal.startTime}
          onClose={() => setTaskModal(null)}
          onSave={(data) =>
            taskModal.task
              ? tasksCol.update(taskModal.task.id, data)
              : tasksCol.add({ ...data, order: tasksCol.items.length })
          }
        />
      )}
    </div>
  );
}