import { useEffect, useMemo, type CSSProperties, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { addDays, format, isSameDay, startOfDay } from "date-fns";
import {
  CheckCircle2,
  Circle,
  Repeat,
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

type NoteFontId = "default" | "cormorant" | "playfair" | "lora" | "dancing";

interface HomeQuickNote {
  text: string;
  color?: string;
  postToHome?: boolean;
  fontId?: NoteFontId;
  homeStyle?: number; // turno del estilo de papel en Home
}

const NOTE_FONT_FAMILIES: Record<string, string | undefined> = {
  cormorant: "'Cormorant Garamond', Georgia, serif",
  playfair: "'Playfair Display', Georgia, serif",
  lora: "'Lora', Georgia, serif",
  dancing: "'Dancing Script', cursive",
};

const FONTS_HREF =
  "https://fonts.googleapis.com/css2?family=Dancing+Script:wght@600;700&family=Cormorant+Garamond:wght@500&family=Playfair+Display:wght@500&family=Lora&display=swap";

const cuteFont = { fontFamily: NOTE_FONT_FAMILIES.dancing };

// Borde rasgado a mano: puntos irregulares alrededor de la hoja
const JITTER = [0, 4, 1, 5, 2, 3, 0, 4, 1, 3];
const STEPS = Array.from({ length: 29 }, (_, i) => i);
const j = (i: number) => JITTER[i % JITTER.length];
const DECKLED_EDGE = `polygon(${[
  ...STEPS.map((i) => `${(i / 28) * 100}% ${j(i)}px`),
  ...STEPS.map((i) => `calc(100% - ${j(i + 3)}px) ${(i / 28) * 100}%`),
  ...STEPS.map((i) => `${100 - (i / 28) * 100}% calc(100% - ${j(i + 5)}px)`),
  ...STEPS.map((i) => `${j(i + 7)}px ${100 - (i / 28) * 100}%`),
].join(", ")})`;

// Esquinas cóncavas, como una etiqueta antigua
const TICKET_CORNERS = ["0 0", "100% 0", "0 100%", "100% 100%"]
  .map((corner) => `radial-gradient(circle at ${corner}, transparent 18px, #000 19px) ${corner} / 51% 51% no-repeat`)
  .join(", ");

type PaperKind = "bow" | "ticket" | "stack" | "butterfly";

const PAPERS: Record<PaperKind, CSSProperties> = {
  bow: {
    backgroundColor: "#fffaf3",
    boxShadow: "inset 0 0 28px rgba(217,130,150,0.35)",
    clipPath: DECKLED_EDGE,
  },
  ticket: {
    backgroundColor: "#f3e7d0",
    boxShadow: "inset 0 0 40px rgba(150,110,60,0.25)",
    WebkitMask: TICKET_CORNERS,
    mask: TICKET_CORNERS,
  },
  stack: {
    backgroundColor: "#f6e6e4",
    boxShadow: "inset 0 0 30px rgba(140,80,110,0.22)",
    clipPath: DECKLED_EDGE,
  },
  butterfly: {
    backgroundColor: "#f6e9c6",
    boxShadow: "inset 0 0 26px rgba(140,100,40,0.3)",
    border: "2px solid #a98a5c",
    borderRadius: 16,
  },
};

function Blossom({ className }: { className: string }) {
  return (
    <svg viewBox="-30 -30 60 60" aria-hidden="true" className={`pointer-events-none absolute ${className}`}>
      {[0, 72, 144, 216, 288].map((angle) => (
        <ellipse key={angle} cy="-15" rx="10" ry="14" transform={`rotate(${angle})`} fill="#efb3c1" stroke="#fffaf3" strokeWidth="2" />
      ))}
      <circle r="6" fill="#e9c46a" />
    </svg>
  );
}

function PaperDetail({ kind }: { kind: PaperKind }) {
  if (kind === "bow") {
    return (
      <>
        <svg viewBox="0 0 100 80" aria-hidden="true" className="pointer-events-none absolute left-0 -top-8 h-12 w-14 -rotate-[24deg]">
          <g fill="#f2bcc9" stroke="#c97490" strokeWidth="1.5" strokeLinejoin="round">
            <path d="M46 36L22 76L34 70L40 78L54 40Z" />
            <path d="M54 36L78 74L66 70L60 78L46 40Z" />
            <path d="M50 32C34 4 6 4 8 26C10 48 36 44 50 36Z" />
            <path d="M50 32C66 4 94 4 92 26C90 48 64 44 50 36Z" />
            <rect x="42" y="26" width="16" height="17" rx="6" />
          </g>
        </svg>
        <Blossom className="-bottom-3 -right-2 h-14 w-14" />
        <Blossom className="-bottom-4 right-9 h-9 w-9" />
      </>
    );
  }
  if (kind === "ticket") {
    return <span aria-hidden="true" className="pointer-events-none absolute inset-3 rounded-xl border border-[#a98a5c]/60" />;
  }
  if (kind === "stack") return <Blossom className="-bottom-4 -right-3 h-16 w-16 rotate-12" />;
  return (
    <svg viewBox="0 0 100 90" aria-hidden="true" className="pointer-events-none absolute bottom-1 right-3 h-12 w-14 opacity-50">
      <g fill="none" stroke="#7a5530" strokeWidth="1.5" strokeLinecap="round">
        <path d="M46 50C44 20 78 2 92 8C96 26 76 48 46 50Z" />
        <path d="M46 50C70 52 82 66 74 76C62 82 50 68 46 50Z" />
        <path d="M46 50C22 42 14 20 24 14C36 14 46 32 46 50Z" />
        <path d="M46 50L68 28M46 50L80 18M46 50L64 66M46 50L30 24M40 62L52 38M52 38L50 22M52 38L62 30" />
      </g>
    </svg>
  );
}

// Papel vintage: la base de cada sección
function Paper({
  title,
  to,
  linkLabel,
  kind,
  children,
}: {
  title: string;
  to: string;
  linkLabel: string;
  kind: PaperKind;
  children: ReactNode;
}) {
  return (
    <section className="relative drop-shadow-[0_8px_10px_rgba(110,70,50,0.28)]">
      {kind === "stack" && (
        <>
          <span aria-hidden="true" className="absolute inset-0 rotate-[1.8deg] rounded-md bg-[#d9bfc6]" />
          <span aria-hidden="true" className="absolute inset-0 -rotate-[1.2deg] rounded-md bg-[#ead3cf]" />
        </>
      )}
      <span aria-hidden="true" className="absolute inset-0" style={PAPERS[kind]} />
      <div className="relative px-7 py-6">
        <div className="mb-3 flex items-baseline justify-between gap-3">
          <h2 className="text-3xl font-bold text-[#8f4a63]" style={cuteFont}>
            {title}
          </h2>
          <Link
            to={to}
            className="shrink-0 font-display text-xs text-cocoa underline decoration-dotted underline-offset-4 hover:text-cocoa-800"
          >
            {linkLabel} →
          </Link>
        </div>
        {children}
      </div>
      <PaperDetail kind={kind} />
    </section>
  );
}

const TORN_EDGE =
  "polygon(0 0, 100% 0, 100% 94%, 93% 98%, 85% 94%, 76% 99%, 66% 95%, 57% 100%, 47% 95%, 38% 99%, 28% 94%, 19% 98%, 9% 94%, 0 99%)";

// Cada nota nueva en Home toma el siguiente estilo de esta lista
const NOTE_STYLES: ((color: string) => { paper: CSSProperties; className: string; extra: ReactNode })[] = [
  // 1. Pedacito de hoja de cuaderno
  () => ({
    paper: {
      backgroundColor: "#fffdf9",
      backgroundImage:
        "linear-gradient(90deg, transparent 30px, #eaa0b0 30px 32px, transparent 32px), repeating-linear-gradient(transparent 0 27px, #c9d8e8 27px 28px)",
      clipPath: TORN_EDGE,
    },
    className: "pb-9 pl-11 pr-4 pt-7 leading-7",
    extra: (
      <span aria-hidden="true" className="absolute left-2 top-4 flex flex-col gap-6">
        {[0, 1].map((hole) => (
          <span key={hole} className="block h-3 w-3 rounded-full bg-[#e4dfc0] shadow-inner" />
        ))}
      </span>
    ),
  }),
  // 2. Post-it con washi tape
  (color) => ({
    paper: { backgroundColor: color },
    className: "rounded-sm rounded-br-[2.5rem] px-5 pb-7 pt-8",
    extra: (
      <span aria-hidden="true" className="absolute -top-3 left-1/2 h-6 w-20 -translate-x-1/2 -rotate-3 bg-[#c5d095]/80" />
    ),
  }),
  // 3. Papel cuadriculado con chinche
  () => ({
    paper: {
      backgroundColor: "#fffdf9",
      backgroundImage:
        "linear-gradient(#dfe5c4 1px, transparent 1px), linear-gradient(90deg, #dfe5c4 1px, transparent 1px)",
      backgroundSize: "18px 18px",
    },
    className: "px-5 pb-6 pt-9",
    extra: (
      <span aria-hidden="true" className="absolute left-1/2 top-2 h-4 w-4 -translate-x-1/2 rounded-full bg-[#d9708f] shadow-[inset_-2px_-2px_0_rgba(0,0,0,0.2),0_3px_3px_rgba(0,0,0,0.25)]" />
    ),
  }),
  // 4. Libreta de espiral
  (color) => ({
    paper: { backgroundColor: color },
    className: "rounded-b-xl px-5 pb-6 pt-9",
    extra: (
      <span aria-hidden="true" className="absolute inset-x-4 -top-2 flex justify-between">
        {[0, 1, 2, 3, 4, 5, 6].map((ring) => (
          <span key={ring} className="block h-6 w-2 rounded-full border-2 border-[#8fa05a] bg-[#fffdf9]" />
        ))}
      </span>
    ),
  }),
  // 5. Tarjetita de cuadros con moñito
  (color) => ({
    paper: {
      backgroundColor: color,
      border: "8px solid transparent",
      borderImage: "repeating-linear-gradient(45deg, #e8a0b3 0 6px, #fffdf9 6px 12px) 8",
    },
    className: "px-4 py-6 text-center",
    extra: (
      <span aria-hidden="true" className="absolute -top-5 left-1/2 -translate-x-1/2 text-3xl">
        🎀
      </span>
    ),
  }),
];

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
  const quickNotesCol = useCollection<HomeQuickNote>("quickNotes");

  useEffect(() => {
    if (document.getElementById("google-font-home")) return;
    const link = document.createElement("link");
    link.id = "google-font-home";
    link.rel = "stylesheet";
    link.href = FONTS_HREF;
    document.head.appendChild(link);
  }, []);

  const today = startOfDay(new Date());
  const todayKey = dayKey(today);

  const homeBoardPhotos = useMemo(
    () => boardPhotosCol.items.filter((photo) => Boolean(photo.postToHome)),
    [boardPhotosCol.items]
  );

  const homeQuickNotes = useMemo(
    () => quickNotesCol.items.filter((note) => Boolean(note.postToHome)),
    [quickNotesCol.items]
  );

  // Guarda el turno de estilo de cada nota recién publicada, así no cambia después
  useEffect(() => {
    let turn = Math.max(-1, ...homeQuickNotes.map((n) => n.homeStyle ?? -1));
    for (const note of homeQuickNotes) {
      if (note.homeStyle !== undefined) continue;
      turn += 1;
      void quickNotesCol.update(note.id, { homeStyle: turn });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [homeQuickNotes]);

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

  const row = "flex w-full items-center gap-2.5 border-b border-[#a98a5c]/35 py-2 text-left text-sm last:border-0";

  return (
    <div className="space-y-8 pb-6">
      <header className="flex flex-wrap items-end justify-between gap-3 px-2 pt-2">
        <div>
          <h1 className="text-4xl font-bold text-cocoa-800 sm:text-5xl" style={cuteFont}>
            Welcome back to Maddy&apos;s Archive
          </h1>
          <p className="text-sm italic text-cocoa">Here&apos;s your day at a glance</p>
        </div>

        {/* Fecha en un corazón con moñito */}
        <div
          className="relative mr-2 h-24 w-28 rotate-6 drop-shadow-[0_6px_6px_rgba(110,50,60,0.25)] transition hover:rotate-0"
          aria-label={format(today, "EEEE, d MMMM")}
        >
          <svg viewBox="0 0 120 108" aria-hidden="true" className="absolute inset-0 h-full w-full">
            <path
              d="M60 102C24 80 6 60 6 37C6 20 19 8 34 8C46 8 55 15 60 24C65 15 74 8 86 8C101 8 114 20 114 37C114 60 96 80 60 102Z"
              fill="#f6bfcd"
              stroke="#fffaf3"
              strokeWidth="6"
            />
            <path
              d="M60 93C30 74 15 57 15 38C15 25 24 17 35 17C47 17 55 26 60 36C65 26 73 17 85 17C96 17 105 25 105 38C105 57 90 74 60 93Z"
              fill="none"
              stroke="#fffaf3"
              strokeWidth="2"
              strokeDasharray="1 6"
              strokeLinecap="round"
            />
          </svg>
          <div aria-hidden="true" className="absolute inset-0 flex flex-col items-center justify-center pb-2 text-[#8f4a63]">
            <span className="font-display text-[8px] uppercase tracking-[0.2em]">{format(today, "EEE")}</span>
            <span className="text-2xl font-bold leading-none" style={cuteFont}>
              {format(today, "d")}
            </span>
            <span className="text-xs font-bold leading-tight" style={cuteFont}>
              {format(today, "MMMM")}
            </span>
          </div>
          <svg viewBox="0 0 100 80" aria-hidden="true" className="absolute -right-1 -top-3 h-8 w-10 rotate-[18deg]">
            <g fill="#aab873" stroke="#fffaf3" strokeWidth="3" strokeLinejoin="round">
              <path d="M46 36L24 74L34 70L40 78L54 40Z" />
              <path d="M54 36L76 74L66 70L60 78L46 40Z" />
              <path d="M50 32C34 4 6 4 8 26C10 48 36 44 50 36Z" />
              <path d="M50 32C66 4 94 4 92 26C90 48 64 44 50 36Z" />
              <rect x="42" y="26" width="16" height="17" rx="6" />
            </g>
          </svg>
        </div>
      </header>

      <div className="grid items-start gap-x-6 gap-y-8 lg:grid-cols-2">
        <Paper title="Habits today" to="/habits" linkLabel="Open habits" kind="bow">
          <div className="mb-2 flex items-center gap-3 font-display text-xs text-cocoa">
            <div className="h-2.5 flex-1 overflow-hidden rounded-full bg-[#f7e3e8]">
              <div
                className="h-full rounded-full bg-[#d9708f] transition-all"
                style={{ width: `${pct(todayTally)}%` }}
              />
            </div>
            <span>
              {todayTally.done} / {todayTally.total}
            </span>
          </div>

          {dailyToday.length === 0 ? (
            <p className="text-sm text-cocoa-300">No daily habits scheduled for today.</p>
          ) : (
            <ul>
              {dailyToday.map((h) => {
                const isDone = done(h.id, todayKey);
                return (
                  <li key={h.id}>
                    <button type="button" onClick={() => toggleHabitToday(h)} className={row}>
                      {isDone ? (
                        <CheckCircle2 size={17} className="shrink-0 text-[#c97490]" />
                      ) : (
                        <Circle size={17} className="shrink-0 text-cocoa-300" />
                      )}
                      <span
                        className={`truncate ${isDone ? "text-cocoa-300 line-through" : "text-cocoa-800"}`}
                      >
                        {h.emoji} {h.name}
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </Paper>

        <Paper title="Today's schedule" to="/calendar" linkLabel="Open calendar" kind="ticket">
          {todaySchedule.length === 0 ? (
            <p className="text-sm text-cocoa-300">Nothing scheduled.</p>
          ) : (
            <ul>
              {todaySchedule.map((item) => (
                <li key={item.key} className={row}>
                  <span
                    className="h-3.5 w-3.5 shrink-0 rounded-full border border-cocoa/30"
                    style={{ backgroundColor: item.color }}
                  />
                  <span className="min-w-0 flex-1 truncate text-cocoa-800">{item.title}</span>
                  {item.isRoutine && <Repeat size={11} className="shrink-0 text-cocoa-300" />}
                  <span className="shrink-0 font-display text-[11px] text-cocoa">{item.timeText}</span>
                </li>
              ))}
            </ul>
          )}
        </Paper>

        <Paper title="Urgent tasks" to="/projects" linkLabel="View board" kind="stack">
          {urgentTasks.length === 0 ? (
            <p className="text-sm text-cocoa-300">All clear! ✨</p>
          ) : (
            <ul>
              {urgentTasks.map((t) => (
                <li key={t.id}>
                  <button type="button" onClick={() => toggleTask(t)} className={row}>
                    <Circle size={16} className="shrink-0 text-berry" />
                    <span className="min-w-0 flex-1 truncate text-cocoa-800">{t.title}</span>
                    {t.priority === "urgent" && (
                      <span className="shrink-0 rounded-full bg-berry/15 px-2 py-0.5 font-display text-[10px] text-berry">
                        urgent
                      </span>
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Paper>

        <Paper title="Projects" to="/projects" linkLabel="All projects" kind="butterfly">
          {activeProjects.length === 0 ? (
            <p className="text-sm text-cocoa-300">No active projects yet.</p>
          ) : (
            <div>
              {activeProjects.map(({ project, milestonesCount, tasksCount, progressPct }) => (
                <Link
                  key={project.id}
                  to="/projects"
                  className="block border-b border-[#a98a5c]/35 py-2 last:border-0"
                >
                  <div className="flex items-center justify-between gap-2 text-sm text-cocoa-800">
                    <span className="truncate">
                      {project.emoji} {project.title}
                    </span>
                    <span className="shrink-0 font-display text-[11px]">{progressPct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-[#eef0dc]">
                    <div className="h-full rounded-full bg-[#aab873]" style={{ width: `${progressPct}%` }} />
                  </div>
                  <p className="mt-1 text-[11px] text-cocoa-300">
                    {milestonesCount} milestones · {tasksCount} tasks
                  </p>
                </Link>
              ))}
            </div>
          )}
        </Paper>
      </div>

      {/* Mural: notas y fotos publicadas en Home */}
      {(homeQuickNotes.length > 0 || homeBoardPhotos.length > 0) && (
        <div className="flex flex-wrap items-start justify-center gap-7 pt-2">
          {homeQuickNotes.map((note, i) => {
            const style = NOTE_STYLES[(note.homeStyle ?? i) % NOTE_STYLES.length](note.color || "#fdf3f6");
            return (
              <article
                key={note.id}
                className={`relative w-56 text-lg text-cocoa-800 drop-shadow-[0_8px_8px_rgba(110,70,50,0.3)] ${
                  i % 2 === 0 ? "rotate-2" : "-rotate-2"
                }`}
              >
                <p
                  style={{
                    ...style.paper,
                    fontFamily: note.fontId ? NOTE_FONT_FAMILIES[note.fontId] : undefined,
                  }}
                  className={`whitespace-pre-line break-words ${style.className}`}
                >
                  {note.text}
                </p>
                {style.extra}
              </article>
            );
          })}

          {homeBoardPhotos.map((photo, i) => (
            <figure
              key={photo.id}
              className={`w-40 bg-[#fffdf9] p-2 shadow-[0_10px_22px_-10px_rgba(110,70,50,0.45)] ${
                i % 2 === 0 ? "-rotate-2" : "rotate-2"
              }`}
            >
              <img src={photo.imageUrl} alt={photo.title} className="h-32 w-full object-cover" />
              <figcaption className="pt-1 text-center text-cocoa-800">
                <span className="block break-words text-lg font-bold" style={cuteFont}>
                  {photo.title}
                </span>
                {photo.caption && <span className="block break-words text-[11px] text-cocoa">{photo.caption}</span>}
                {photo.createdAtLabel && (
                  <span className="block text-[9px] text-cocoa-300">{photo.createdAtLabel}</span>
                )}
              </figcaption>
            </figure>
          ))}
        </div>
      )}
    </div>
  );
}