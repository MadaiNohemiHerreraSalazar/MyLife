// Study tools for the School page.
// Keep this file in the same folder as School.tsx
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import { addDays, differenceInCalendarDays, format, startOfWeek } from "date-fns";
import { Flame, Pause, Play, RotateCcw, Trash2 } from "lucide-react";
import { useCollection } from "../lib/useCollection";
import type { WithId } from "../types";

interface CourseLite {
  title: string;
  emoji: string;
  color: string;
}
type Courses = WithId<CourseLite>[];

interface StudyGoal {
  countdownTitle?: string;
  countdownDate?: string;
  weeklyHours?: number;
}
interface StudySession {
  courseId: string;
  minutes: number;
  dateKey: string;
}
interface Flashcard {
  courseId: string;
  front: string;
  back: string;
  box: number;
  dueKey: string;
}
interface StudyError {
  courseId: string;
  question: string;
  answer: string;
  explanation: string;
  box: number;
  dueKey: string;
}
interface MockExam {
  name: string;
  dateKey: string;
  ling: number;
  hum: number;
  nat: number;
  mat: number;
  essay: number;
}
type TopicStatus = "new" | "doing" | "done";
interface Topic {
  courseId: string;
  title: string;
  status: TopicStatus;
}

export type ToolTab = "flashcards" | "errors" | "mocks" | "syllabus";

export interface TodayItem {
  id: string;
  icon: string;
  title: string;
  detail: string;
  tab: "assignments" | "exams" | ToolTab;
}

// Spaced repetition: each correct answer moves the card up a box, so it returns later
const INTERVALS = [0, 1, 3, 7, 14, 30];
const keyOf = (d: Date) => format(d, "yyyy-MM-dd");
const todayKey = () => keyOf(new Date());
const fromKey = (k: string) => new Date(`${k}T12:00:00`);

function review(box: number, knew: boolean) {
  const next = knew ? Math.min(box + 1, INTERVALS.length - 1) : 0;
  return { box: next, dueKey: keyOf(addDays(new Date(), INTERVALS[next])) };
}

/* ---------- Building blocks in the page style ---------- */

const field = "cozy-input text-xs";
const smallBtn =
  "rounded-full border border-cocoa/25 bg-[#f7efe6] px-3 py-1 font-display text-xs text-cocoa-800 transition hover:bg-[#f7dbe4]";

export function Card({ title, extra, children }: { title: string; extra?: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
      <div className="dotted-bar flex flex-wrap items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 text-cocoa-800">
        <h2 className="font-display text-sm">{title}</h2>
        {extra}
      </div>
      <div className="space-y-3 p-4">{children}</div>
    </div>
  );
}

function Bar({ value, color = "#d9708f" }: { value: number; color?: string }) {
  return (
    <div className="h-2.5 overflow-hidden rounded-full border border-cocoa/15 bg-cream-50">
      <div className="h-full rounded-full transition-all" style={{ width: `${Math.min(100, value)}%`, backgroundColor: color }} />
    </div>
  );
}

function Remove({ onClick }: { onClick: () => void }) {
  return (
    <button
      type="button"
      aria-label="Delete"
      onClick={() => window.confirm("Delete this?") && onClick()}
      className="shrink-0 p-1 text-cocoa-300 hover:text-berry"
    >
      <Trash2 size={14} />
    </button>
  );
}

function CourseSelect({ courses, value, onChange }: { courses: Courses; value: string; onChange: (v: string) => void }) {
  return (
    <select className={field} value={value} onChange={(e) => onChange(e.target.value)} aria-label="Subject">
      <option value="">📚 General</option>
      {courses.map((c) => (
        <option key={c.id} value={c.id}>
          {c.emoji} {c.title}
        </option>
      ))}
    </select>
  );
}

const courseLabel = (courses: Courses, id: string) => {
  const c = courses.find((x) => x.id === id);
  return c ? `${c.emoji} ${c.title}` : "📚 General";
};

/* ---------- For today + countdown ---------- */

export function TodayPanel({
  items,
  nextExam,
  average,
  onOpen,
  onAddAssignment,
}: {
  items: TodayItem[];
  nextExam: { title: string; date: Date } | null;
  average: number | null;
  onOpen: (tab: TodayItem["tab"]) => void;
  onAddAssignment: () => void;
}) {
  const goalsCol = useCollection<StudyGoal>("studyGoals");
  const cardsCol = useCollection<Flashcard>("flashcards");
  const errorsCol = useCollection<StudyError>("studyErrors");
  const goal = goalsCol.items.find((g) => g.id === "main");
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");

  const today = todayKey();
  const dueCards = cardsCol.items.filter((c) => c.dueKey <= today).length;
  const dueErrors = errorsCol.items.filter((c) => c.dueKey <= today).length;
  const all: TodayItem[] = [...items];
  if (dueCards > 0)
    all.push({ id: "cards", icon: "🃏", title: "Review flashcards", detail: `${dueCards} due today`, tab: "flashcards" });
  if (dueErrors > 0)
    all.push({ id: "errors", icon: "✏️", title: "Review mistakes", detail: `${dueErrors} due today`, tab: "errors" });

  const target = goal?.countdownDate
    ? { title: goal.countdownTitle || "my goal", date: fromKey(goal.countdownDate) }
    : nextExam;
  const daysLeft = target ? differenceInCalendarDays(target.date, new Date()) : null;

  async function saveGoal(e: FormEvent) {
    e.preventDefault();
    await goalsCol.set("main", {
      countdownTitle: title.trim(),
      countdownDate: date,
      weeklyHours: goal?.weeklyHours ?? 10,
    });
    setEditing(false);
  }

  return (
    <div className="grid items-start gap-4 lg:grid-cols-12">
      <div className="lg:col-span-8">
        <Card
          title="🌷 For today"
          extra={average !== null && <span className="font-display text-xs">Average: {average}%</span>}
        >
          {all.length === 0 ? (
            <div className="space-y-2">
              <p className="text-sm text-cocoa-300">Nothing pending ✨</p>
              <button type="button" onClick={onAddAssignment} className={smallBtn}>
                + Add an assignment
              </button>
            </div>
          ) : (
            <ul className="max-h-56 space-y-2 overflow-y-auto">
              {all.map((item) => (
                <li key={item.id}>
                  <button
                    type="button"
                    onClick={() => onOpen(item.tab)}
                    className="flex w-full items-center gap-2.5 rounded-2xl border border-cocoa/15 bg-cream-50 px-3 py-2 text-left"
                  >
                    <span aria-hidden="true">{item.icon}</span>
                    <span className="min-w-0 flex-1 truncate font-display text-sm text-cocoa-800">{item.title}</span>
                    <span className="shrink-0 text-[11px] text-cocoa">{item.detail}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="lg:col-span-4">
        <Card
          title="⏳ Countdown"
          extra={
            <button
              type="button"
              className="font-display text-xs underline"
              onClick={() => {
                setTitle(goal?.countdownTitle ?? "ENEM");
                setDate(goal?.countdownDate ?? "");
                setEditing(!editing);
              }}
            >
              {editing ? "Close" : "Edit"}
            </button>
          }
        >
          {editing ? (
            <form onSubmit={saveGoal} className="space-y-2">
              <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="ENEM, test..." />
              <input className={field} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
              <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
                Save
              </button>
            </form>
          ) : target && daysLeft !== null && daysLeft >= 0 ? (
            <div className="text-center">
              <div className="font-display text-5xl text-[#a8526f]">{daysLeft}</div>
              <p className="font-display text-sm text-cocoa-800">
                {daysLeft === 0 ? "It's today! " : daysLeft === 1 ? "day until " : "days until "}
                {target.title}
              </p>
              <p className="text-[11px] text-cocoa-300">{format(target.date, "dd/MM/yyyy")}</p>
            </div>
          ) : (
            <p className="text-sm text-cocoa-300">Tap “Edit” and set the date of your next exam.</p>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ---------- Pomodoro + weekly goal + streak ---------- */

const FOCUS = 25 * 60;
const BREAK = 5 * 60;
const TIMER_KEY = "study-timer";

interface TimerState {
  mode: "focus" | "break";
  endAt: number | null;
  left: number;
  courseId: string;
}

function loadTimer(): TimerState {
  try {
    const raw = localStorage.getItem(TIMER_KEY);
    if (raw) return JSON.parse(raw) as TimerState;
  } catch {
    /* no storage, start fresh */
  }
  return { mode: "focus", endAt: null, left: FOCUS, courseId: "" };
}

export function FocusAndProgress({ courses }: { courses: Courses }) {
  const sessionsCol = useCollection<StudySession>("studySessions");
  const goalsCol = useCollection<StudyGoal>("studyGoals");
  const goal = goalsCol.items.find((g) => g.id === "main");
  const weeklyHours = goal?.weeklyHours ?? 10;

  const [timer, setTimer] = useState<TimerState>(loadTimer);
  const [now, setNow] = useState(Date.now());
  const running = timer.endAt !== null;
  const left = timer.endAt !== null ? Math.max(0, Math.ceil((timer.endAt - now) / 1000)) : timer.left;

  useEffect(() => {
    try {
      localStorage.setItem(TIMER_KEY, JSON.stringify(timer));
    } catch {
      /* optional */
    }
  }, [timer]);

  useEffect(() => {
    if (!running) return;
    const tick = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(tick);
  }, [running]);

  function saveSession(seconds: number, id: number) {
    const minutes = Math.round(seconds / 60);
    if (minutes < 1) return;
    // a fixed id avoids saving the same session twice
    void sessionsCol.set(`s-${id}`, { courseId: timer.courseId, minutes, dateKey: keyOf(new Date(id)) });
  }

  useEffect(() => {
    if (timer.endAt === null || left > 0) return;
    if (timer.mode === "focus") saveSession(FOCUS, timer.endAt);
    const mode = timer.mode === "focus" ? "break" : "focus";
    setTimer({ ...timer, mode, endAt: null, left: mode === "focus" ? FOCUS : BREAK });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, timer.endAt]);

  function toggle() {
    const t = Date.now();
    setNow(t);
    setTimer(running ? { ...timer, endAt: null, left } : { ...timer, endAt: t + left * 1000 });
  }

  function reset() {
    setTimer({ ...timer, mode: "focus", endAt: null, left: FOCUS });
  }

  const weekStart = keyOf(startOfWeek(new Date(), { weekStartsOn: 1 }));
  const week = sessionsCol.items.filter((s) => s.dateKey >= weekStart);
  const weekMinutes = week.reduce((a, s) => a + s.minutes, 0);
  const byCourse = new Map<string, number>();
  for (const s of week) byCourse.set(s.courseId, (byCourse.get(s.courseId) ?? 0) + s.minutes);

  const days = new Set(sessionsCol.items.map((s) => s.dateKey));
  let cursor = days.has(todayKey()) ? new Date() : addDays(new Date(), -1);
  let streak = 0;
  while (days.has(keyOf(cursor))) {
    streak++;
    cursor = addDays(cursor, -1);
  }

  const clock = `${String(Math.floor(left / 60)).padStart(2, "0")}:${String(left % 60).padStart(2, "0")}`;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-12">
      <div className="lg:col-span-4">
        <Card title={timer.mode === "focus" ? "🍅 Pomodoro · focus" : "☕ Pomodoro · break"}>
          <div className="text-center font-display text-5xl tabular-nums text-cocoa-800">{clock}</div>
          <CourseSelect courses={courses} value={timer.courseId} onChange={(courseId) => setTimer({ ...timer, courseId })} />
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button type="button" onClick={toggle} className="cozy-btn !px-4 !py-1.5 text-xs">
              {running ? <Pause size={14} /> : <Play size={14} />} {running ? "Pause" : "Start"}
            </button>
            {timer.mode === "focus" && FOCUS - left >= 60 && (
              <button
                type="button"
                className={smallBtn}
                onClick={() => {
                  saveSession(FOCUS - left, Date.now());
                  reset();
                }}
              >
                Save
              </button>
            )}
            <button type="button" onClick={reset} aria-label="Reset" className={smallBtn}>
              <RotateCcw size={14} />
            </button>
          </div>
        </Card>
      </div>

      <div className="lg:col-span-8">
        <Card
          title="📈 My week"
          extra={
            <span className="inline-flex items-center gap-1 rounded-full bg-cream-50 px-2.5 py-0.5 font-display text-xs">
              <Flame size={13} className="text-[#d9708f]" /> {streak} day streak
            </span>
          }
        >
          <div className="flex flex-wrap items-center justify-between gap-2 font-display text-sm text-cocoa-800">
            <span>
              {(weekMinutes / 60).toFixed(1)} h of {weeklyHours} h
            </span>
            <label className="flex items-center gap-1 text-xs text-cocoa">
              Weekly goal:
              <select
                className="rounded-full border border-cocoa/25 bg-cream-50 px-2 py-0.5"
                value={weeklyHours}
                onChange={(e) =>
                  void goalsCol.set("main", {
                    countdownTitle: goal?.countdownTitle ?? "",
                    countdownDate: goal?.countdownDate ?? "",
                    weeklyHours: Number(e.target.value),
                  })
                }
              >
                {[3, 5, 8, 10, 15, 20, 25, 30, 40].map((h) => (
                  <option key={h} value={h}>
                    {h} h
                  </option>
                ))}
              </select>
            </label>
          </div>
          <Bar value={(weekMinutes / 60 / weeklyHours) * 100} />

          {byCourse.size === 0 ? (
            <p className="text-xs text-cocoa-300">Do your first Pomodoro to see your hours per subject.</p>
          ) : (
            <ul className="space-y-2">
              {[...byCourse.entries()].map(([id, minutes]) => (
                <li key={id} className="space-y-1">
                  <div className="flex justify-between text-[11px] text-cocoa">
                    <span>{courseLabel(courses, id)}</span>
                    <span>{minutes} min</span>
                  </div>
                  <Bar value={(minutes / weekMinutes) * 100} color="#aab873" />
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>
    </div>
  );
}

/* ---------- Flashcards ---------- */

function Flashcards({ courses, courseId }: { courses: Courses; courseId: string }) {
  const col = useCollection<Flashcard>("flashcards");
  const [course, setCourse] = useState(courseId === "all" ? "" : courseId);
  const [front, setFront] = useState("");
  const [back, setBack] = useState("");
  const [flipped, setFlipped] = useState(false);

  useEffect(() => setCourse(courseId === "all" ? "" : courseId), [courseId]);

  const cards = col.items.filter((c) => courseId === "all" || c.courseId === courseId);
  const due = cards.filter((c) => c.dueKey <= todayKey()).sort((a, b) => a.dueKey.localeCompare(b.dueKey));
  const current = due[0];

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!front.trim() || !back.trim()) return;
    await col.add({ courseId: course, front: front.trim(), back: back.trim(), box: 0, dueKey: todayKey() });
    setFront("");
    setBack("");
  }

  async function answer(knew: boolean) {
    if (!current) return;
    setFlipped(false);
    await col.update(current.id, review(current.box, knew));
  }

  return (
    <div className="space-y-4">
      <Card title="🃏 Today's review" extra={<span className="font-display text-xs">{due.length} due</span>}>
        {current ? (
          <>
            <button
              type="button"
              onClick={() => setFlipped(!flipped)}
              className="flex min-h-[10rem] w-full flex-col items-center justify-center gap-2 rounded-2xl border border-cocoa/20 bg-cream-50 p-5 text-center shadow-cozy"
            >
              <span className="text-[11px] text-cocoa-300">{courseLabel(courses, current.courseId)}</span>
              <span className="whitespace-pre-line break-words font-display text-xl text-cocoa-800">
                {flipped ? current.back : current.front}
              </span>
              <span className="text-[11px] text-cocoa-300">{flipped ? "Answer" : "Tap to see the answer"}</span>
            </button>
            {flipped && (
              <div className="flex justify-center gap-2">
                <button type="button" onClick={() => answer(false)} className="cozy-btn-rose !py-1.5 text-xs">
                  Not yet
                </button>
                <button type="button" onClick={() => answer(true)} className="cozy-btn !py-1.5 text-xs">
                  I knew it!
                </button>
              </div>
            )}
          </>
        ) : (
          <p className="text-sm text-cocoa-300">
            {cards.length === 0 ? "Create your first card below 👇" : "All reviewed for today! 🎉"}
          </p>
        )}
      </Card>

      <Card title="New flashcard" extra={<span className="font-display text-xs">{cards.length} total</span>}>
        <form onSubmit={add} className="space-y-2">
          <CourseSelect courses={courses} value={course} onChange={setCourse} />
          <input className={field} value={front} onChange={(e) => setFront(e.target.value)} placeholder="Front (question or word)" />
          <input className={field} value={back} onChange={(e) => setBack(e.target.value)} placeholder="Back (answer)" />
          <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
            Add
          </button>
        </form>
        {cards.length > 0 && (
          <ul className="max-h-48 space-y-1.5 overflow-y-auto">
            {cards.map((c) => (
              <li key={c.id} className="flex items-center gap-2 rounded-xl bg-cream-50 px-3 py-1.5 text-xs">
                <span className="min-w-0 flex-1 truncate text-cocoa-800">
                  {c.front} → {c.back}
                </span>
                <span className="shrink-0 text-cocoa-300">
                  {c.dueKey <= todayKey() ? "today" : format(fromKey(c.dueKey), "dd/MM")}
                </span>
                <Remove onClick={() => void col.remove(c.id)} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

/* ---------- Mistake notebook ---------- */

function ErrorNotebook({ courses, courseId }: { courses: Courses; courseId: string }) {
  const col = useCollection<StudyError>("studyErrors");
  const [course, setCourse] = useState(courseId === "all" ? "" : courseId);
  const [question, setQuestion] = useState("");
  const [answerText, setAnswerText] = useState("");
  const [explanation, setExplanation] = useState("");
  const [openId, setOpenId] = useState<string | null>(null);

  useEffect(() => setCourse(courseId === "all" ? "" : courseId), [courseId]);

  const list = col.items
    .filter((c) => courseId === "all" || c.courseId === courseId)
    .sort((a, b) => a.dueKey.localeCompare(b.dueKey));

  async function add(e: FormEvent) {
    e.preventDefault();
    if (!question.trim()) return;
    await col.add({
      courseId: course,
      question: question.trim(),
      answer: answerText.trim(),
      explanation: explanation.trim(),
      box: 0,
      dueKey: todayKey(),
    });
    setQuestion("");
    setAnswerText("");
    setExplanation("");
  }

  return (
    <div className="space-y-4">
      <Card title="✏️ Mistake notebook">
        {list.length === 0 && <p className="text-sm text-cocoa-300">Save the questions you got wrong here.</p>}
        {list.map((item) => {
          const due = item.dueKey <= todayKey();
          const open = openId === item.id;
          return (
            <div key={item.id} className="space-y-2 rounded-2xl border border-cocoa/15 bg-cream-50 p-3 text-sm">
              <div className="flex items-start gap-2">
                <button type="button" onClick={() => setOpenId(open ? null : item.id)} className="min-w-0 flex-1 text-left">
                  <span className="block whitespace-pre-line break-words font-display text-cocoa-800">{item.question}</span>
                  <span className="text-[11px] text-cocoa-300">
                    {courseLabel(courses, item.courseId)} · {due ? "review today" : `back on ${format(fromKey(item.dueKey), "dd/MM")}`}
                  </span>
                </button>
                <Remove onClick={() => void col.remove(item.id)} />
              </div>
              {open && (
                <div className="space-y-2 border-t border-cocoa/15 pt-2">
                  <p className="whitespace-pre-line break-words text-cocoa-800">
                    <strong>Answer:</strong> {item.answer || "—"}
                  </p>
                  {item.explanation && <p className="whitespace-pre-line break-words text-xs text-cocoa">{item.explanation}</p>}
                  {due && (
                    <div className="flex gap-2">
                      {[false, true].map((knew) => (
                        <button
                          key={String(knew)}
                          type="button"
                          className={smallBtn}
                          onClick={() => {
                            setOpenId(null);
                            void col.update(item.id, review(item.box, knew));
                          }}
                        >
                          {knew ? "Got it now" : "Still hard"}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </Card>

      <Card title="Log a mistake">
        <form onSubmit={add} className="space-y-2">
          <CourseSelect courses={courses} value={course} onChange={setCourse} />
          <textarea className={`${field} !rounded-2xl`} rows={2} value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="The question you got wrong" />
          <input className={field} value={answerText} onChange={(e) => setAnswerText(e.target.value)} placeholder="Correct answer" />
          <textarea className={`${field} !rounded-2xl`} rows={2} value={explanation} onChange={(e) => setExplanation(e.target.value)} placeholder="Why? (explanation)" />
          <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
            Save
          </button>
        </form>
      </Card>
    </div>
  );
}

/* ---------- Mock exams ---------- */

const AREAS = [
  { key: "ling", label: "Languages", color: "#d9708f" },
  { key: "hum", label: "Humanities", color: "#c9973f" },
  { key: "nat", label: "Nature", color: "#7f9140" },
  { key: "mat", label: "Math", color: "#5b85b5" },
] as const;
type AreaKey = (typeof AREAS)[number]["key"];

function Mocks() {
  const col = useCollection<MockExam>("mockExams");
  const [name, setName] = useState("");
  const [date, setDate] = useState(todayKey());
  const [hits, setHits] = useState<Record<AreaKey | "essay", string>>({ ling: "", hum: "", nat: "", mat: "", essay: "" });

  const list = [...col.items].sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  const recent = list.slice(-6);
  const last = list[list.length - 1];
  const weakest = last ? [...AREAS].sort((a, b) => last[a.key] - last[b.key])[0] : null;
  const x = (i: number) => (recent.length === 1 ? 160 : 30 + (i * 280) / (recent.length - 1));
  const y = (v: number) => 130 - (v / 45) * 115;

  async function add(e: FormEvent) {
    e.preventDefault();
    const num = (v: string, max: number) => Math.max(0, Math.min(max, Number(v) || 0));
    await col.add({
      name: name.trim() || "Mock exam",
      dateKey: date || todayKey(),
      ling: num(hits.ling, 45),
      hum: num(hits.hum, 45),
      nat: num(hits.nat, 45),
      mat: num(hits.mat, 45),
      essay: num(hits.essay, 1000),
    });
    setName("");
    setHits({ ling: "", hum: "", nat: "", mat: "", essay: "" });
  }

  return (
    <div className="space-y-4">
      <Card title="📊 My mock exams">
        {recent.length === 0 ? (
          <p className="text-sm text-cocoa-300">Log your first mock exam to see your progress.</p>
        ) : (
          <>
            <svg viewBox="0 0 330 145" className="w-full" role="img" aria-label="Correct answers per area in your latest mock exams">
              {[0, 15, 30, 45].map((v) => (
                <g key={v}>
                  <line x1="22" x2="320" y1={y(v)} y2={y(v)} stroke="#8a6a5a" strokeOpacity="0.15" />
                  <text x="2" y={y(v) + 3} fontSize="8" fill="#8a6a5a">{v}</text>
                </g>
              ))}
              {AREAS.map((a) => (
                <g key={a.key}>
                  <polyline fill="none" stroke={a.color} strokeWidth="2" points={recent.map((m, i) => `${x(i)},${y(m[a.key])}`).join(" ")} />
                  {recent.map((m, i) => (
                    <circle key={m.id} cx={x(i)} cy={y(m[a.key])} r="3" fill={a.color} />
                  ))}
                </g>
              ))}
              {recent.map((m, i) => (
                <text key={m.id} x={x(i)} y="143" fontSize="8" textAnchor="middle" fill="#8a6a5a">
                  {format(fromKey(m.dateKey), "dd/MM")}
                </text>
              ))}
            </svg>
            <div className="flex flex-wrap justify-center gap-3 text-[11px] text-cocoa">
              {AREAS.map((a) => (
                <span key={a.key} className="inline-flex items-center gap-1">
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: a.color }} /> {a.label}
                </span>
              ))}
            </div>
            {weakest && (
              <p className="rounded-2xl bg-[#f7dbe4] px-3 py-2 text-xs text-cocoa-800">
                💡 In your latest mock exam, your weakest area was <strong>{weakest.label}</strong>.
              </p>
            )}
            <ul className="space-y-1.5">
              {[...list].reverse().map((m) => (
                <li key={m.id} className="flex items-center gap-2 rounded-xl bg-cream-50 px-3 py-1.5 text-xs text-cocoa-800">
                  <span className="min-w-0 flex-1 truncate">
                    {m.name} · {format(fromKey(m.dateKey), "dd/MM")}
                  </span>
                  <span className="shrink-0">
                    {m.ling + m.hum + m.nat + m.mat}/180 · Essay {m.essay}
                  </span>
                  <Remove onClick={() => void col.remove(m.id)} />
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>

      <Card title="Log a mock exam">
        <form onSubmit={add} className="space-y-2">
          <div className="grid gap-2 sm:grid-cols-2">
            <input className={field} value={name} onChange={(e) => setName(e.target.value)} placeholder="Mock exam name" />
            <input className={field} type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {[...AREAS, { key: "essay" as const, label: "Essay" }].map((a) => (
              <label key={a.key} className="text-[11px] text-cocoa">
                {a.label}
                <input
                  className={field}
                  type="number"
                  min={0}
                  max={a.key === "essay" ? 1000 : 45}
                  value={hits[a.key]}
                  placeholder={a.key === "essay" ? "0–1000" : "0–45"}
                  onChange={(e) => setHits({ ...hits, [a.key]: e.target.value })}
                />
              </label>
            ))}
          </div>
          <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
            Save
          </button>
        </form>
      </Card>
    </div>
  );
}

/* ---------- Syllabus ---------- */

const STATUS: Record<TopicStatus, { label: string; color: string; next: TopicStatus }> = {
  new: { label: "To study", color: "#f7efe6", next: "doing" },
  doing: { label: "Studying", color: "#fde68a", next: "done" },
  done: { label: "Mastered", color: "#cfe2a8", next: "new" },
};

function Syllabus({ courses, courseId }: { courses: Courses; courseId: string }) {
  const col = useCollection<Topic>("syllabusTopics");
  const [course, setCourse] = useState(courseId === "all" ? "" : courseId);
  const [title, setTitle] = useState("");

  useEffect(() => setCourse(courseId === "all" ? "" : courseId), [courseId]);

  const list = col.items.filter((t) => courseId === "all" || t.courseId === courseId);
  const groups = [...new Set(list.map((t) => t.courseId))];

  async function add(e: FormEvent) {
    e.preventDefault();
    const names = title.split(",").map((t) => t.trim()).filter(Boolean);
    if (names.length === 0) return;
    for (const name of names) await col.add({ courseId: course, title: name, status: "new" });
    setTitle("");
  }

  return (
    <div className="space-y-4">
      <Card title="📚 Syllabus">
        <form onSubmit={add} className="space-y-2">
          <CourseSelect courses={courses} value={course} onChange={setCourse} />
          <input className={field} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Topics (separate with commas)" />
          <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
            Add topics
          </button>
        </form>
      </Card>

      {groups.map((id) => {
        const topics = list.filter((t) => t.courseId === id);
        const done = topics.filter((t) => t.status === "done").length;
        return (
          <Card key={id} title={courseLabel(courses, id)} extra={<span className="font-display text-xs">{done}/{topics.length} mastered</span>}>
            <Bar value={(done / topics.length) * 100} color="#aab873" />
            <ul className="space-y-1.5">
              {topics.map((t) => (
                <li key={t.id} className="flex items-center gap-2 rounded-xl bg-cream-50 px-3 py-1.5 text-sm text-cocoa-800">
                  <span className="min-w-0 flex-1 break-words">{t.title}</span>
                  <button
                    type="button"
                    title="Change status"
                    onClick={() => void col.update(t.id, { status: STATUS[t.status].next })}
                    className="shrink-0 rounded-full border border-cocoa/25 px-2.5 py-0.5 font-display text-[11px]"
                    style={{ backgroundColor: STATUS[t.status].color }}
                  >
                    {STATUS[t.status].label}
                  </button>
                  <Remove onClick={() => void col.remove(t.id)} />
                </li>
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}

export function ToolPanel({ tab, courses, courseId }: { tab: ToolTab; courses: Courses; courseId: string }) {
  if (tab === "flashcards") return <Flashcards courses={courses} courseId={courseId} />;
  if (tab === "errors") return <ErrorNotebook courses={courses} courseId={courseId} />;
  if (tab === "mocks") return <Mocks />;
  return <Syllabus courses={courses} courseId={courseId} />;
}