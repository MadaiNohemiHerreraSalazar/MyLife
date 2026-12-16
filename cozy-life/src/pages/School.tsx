import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Timestamp } from "firebase/firestore";
import { format } from "date-fns";
import {
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Circle,
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { useCollection } from "../lib/useCollection";
import { Band } from "../components/ui/Window";
import type { WithId } from "../types";

export type AssignmentStatus = "todo" | "in-progress" | "done";

export interface Course {
  title: string;
  code?: string;
  teacher?: string;
  emoji: string;
  color: string;
  credits?: number;
  archived?: boolean;
  createdAt?: Timestamp;
}

export interface Assignment {
  courseId: string;
  courseName?: string;
  title: string;
  status: AssignmentStatus;
  dueDate?: Timestamp | null;
  score?: number | null;
  maxScore?: number | null;
  weight?: number | null;
  notes?: string;
  createdAt?: Timestamp;
}

export interface Exam {
  courseId: string;
  courseName?: string;
  title: string;
  examDate: Timestamp;
  location?: string;
  topics?: string;
  score?: number | null;
  maxScore?: number | null;
  weight?: number | null;
  createdAt?: Timestamp;
}

export interface StudyNote {
  courseId: string;
  courseName?: string;
  title: string;
  content: string;
  tags?: string[];
  updatedAt?: Timestamp;
  createdAt?: Timestamp;
}

const COURSE_COLORS = [
  { name: "Rose", hex: "#f7dbe4" },
  { name: "Leaf", hex: "#cfe2a8" },
  { name: "Sky", hex: "#bae6fd" },
  { name: "Lavender", hex: "#ddd6fe" },
  { name: "Butter", hex: "#fde68a" },
  { name: "Peach", hex: "#fed7aa" },
];

type TabKey = "assignments" | "exams" | "notes";

function toDateInput(ts?: Timestamp | null): string {
  if (!ts) return "";
  return format(ts.toDate(), "yyyy-MM-dd");
}

function fromDateInput(val: string): Timestamp | null {
  if (!val) return null;
  const [y, m, d] = val.split("-").map(Number);
  if (!y || !m || !d) return null;
  return Timestamp.fromDate(new Date(y, m - 1, d, 12, 0, 0));
}

function calcGradeAverage(
  items: { score?: number | null; maxScore?: number | null; weight?: number | null }[]
): { percent: number | null; gradedCount: number } {
  const graded = items.filter(
    (it) =>
      typeof it.score === "number" &&
      !Number.isNaN(it.score) &&
      typeof it.maxScore === "number" &&
      it.maxScore > 0
  );
  if (graded.length === 0) return { percent: null, gradedCount: 0 };

  const allWeighted = graded.every((it) => typeof it.weight === "number" && (it.weight ?? 0) > 0);
  if (allWeighted) {
    const totalWeight = graded.reduce((acc, it) => acc + (it.weight ?? 0), 0);
    const weightedSum = graded.reduce(
      (acc, it) => acc + ((it.score ?? 0) / (it.maxScore ?? 1)) * (it.weight ?? 0),
      0
    );
    return {
      percent: totalWeight > 0 ? Math.round((weightedSum / totalWeight) * 1000) / 10 : null,
      gradedCount: graded.length,
    };
  }

  const avg =
    graded.reduce((acc, it) => acc + ((it.score ?? 0) / (it.maxScore ?? 1)) * 100, 0) /
    graded.length;
  return { percent: Math.round(avg * 10) / 10, gradedCount: graded.length };
}

export default function School() {
  const coursesCol = useCollection<Course>("courses");
  const assignmentsCol = useCollection<Assignment>("assignments");
  const examsCol = useCollection<Exam>("exams");
  const notesCol = useCollection<StudyNote>("studyNotes");

  const activeCourses = useMemo(
    () => coursesCol.items.filter((c) => !c.archived),
    [coursesCol.items]
  );

  const [selectedCourseId, setSelectedCourseId] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<TabKey>("assignments");
  const [noteQuery, setNoteQuery] = useState("");

  const [courseModal, setCourseModal] = useState<WithId<Course> | "new" | null>(null);
  const [assignmentModal, setAssignmentModal] = useState<WithId<Assignment> | "new" | null>(null);
  const [examModal, setExamModal] = useState<WithId<Exam> | "new" | null>(null);
  const [noteModal, setNoteModal] = useState<WithId<StudyNote> | "new" | null>(null);

  const courseMap = useMemo(() => {
    const m = new Map<string, WithId<Course>>();
    for (const c of coursesCol.items) m.set(c.id, c);
    return m;
  }, [coursesCol.items]);

  const filteredAssignments = useMemo(() => {
    return assignmentsCol.items
      .filter((a) => selectedCourseId === "all" || a.courseId === selectedCourseId)
      .sort((a, b) => {
        if (a.status === "done" && b.status !== "done") return 1;
        if (a.status !== "done" && b.status === "done") return -1;
        const ta = a.dueDate?.toMillis() ?? Number.MAX_SAFE_INTEGER;
        const tb = b.dueDate?.toMillis() ?? Number.MAX_SAFE_INTEGER;
        return ta - tb;
      });
  }, [assignmentsCol.items, selectedCourseId]);

  const filteredExams = useMemo(() => {
    return examsCol.items
      .filter((ex) => selectedCourseId === "all" || ex.courseId === selectedCourseId)
      .sort((a, b) => a.examDate.toMillis() - b.examDate.toMillis());
  }, [examsCol.items, selectedCourseId]);

  const filteredNotes = useMemo(() => {
    const q = noteQuery.trim().toLowerCase();
    return notesCol.items
      .filter((n) => selectedCourseId === "all" || n.courseId === selectedCourseId)
      .filter((n) => {
        if (!q) return true;
        const tagsText = (n.tags ?? []).join(" ").toLowerCase();
        return (
          n.title.toLowerCase().includes(q) ||
          n.content.toLowerCase().includes(q) ||
          tagsText.includes(q)
        );
      })
      .sort((a, b) => (b.updatedAt?.toMillis() ?? 0) - (a.updatedAt?.toMillis() ?? 0));
  }, [notesCol.items, selectedCourseId, noteQuery]);

  const averageInfo = useMemo(() => {
    const combined = [
      ...filteredAssignments.map((a) => ({
        score: a.score,
        maxScore: a.maxScore,
        weight: a.weight,
      })),
      ...filteredExams.map((e) => ({
        score: e.score,
        maxScore: e.maxScore,
        weight: e.weight,
      })),
    ];
    return calcGradeAverage(combined);
  }, [filteredAssignments, filteredExams]);

  const openAssignmentsCount = filteredAssignments.filter((a) => a.status !== "done").length;
  const upcomingExamsCount = filteredExams.filter(
    (e) => e.examDate.toDate() >= new Date(new Date().setHours(0, 0, 0, 0))
  ).length;

  async function cycleAssignmentStatus(item: WithId<Assignment>) {
    const next: AssignmentStatus =
      item.status === "todo"
        ? "in-progress"
        : item.status === "in-progress"
        ? "done"
        : "todo";
    await assignmentsCol.update(item.id, { status: next });
  }

  async function ensureCourseId(courseId: string, inlineCourseName?: string): Promise<string> {
    if (courseId) return courseId;
    const cleanName = (inlineCourseName ?? "").trim() || "General";
    const existing = activeCourses.find(
      (c) => c.title.trim().toLowerCase() === cleanName.toLowerCase()
    );
    if (existing) return existing.id;
    const created = await coursesCol.add({
      title: cleanName,
      emoji: "📘",
      color: COURSE_COLORS[0].hex,
      archived: false,
    });
    return created?.id ?? "";
  }

  const defaultCourseId =
    selectedCourseId !== "all" ? selectedCourseId : activeCourses[0]?.id ?? "";

  function openItemModalForCurrentTab() {
    if (activeTab === "exams") setExamModal("new");
    else if (activeTab === "notes") setNoteModal("new");
    else setAssignmentModal("new");
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] px-5 py-4 shadow-cozy">
        <div className="space-y-0.5">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl text-cocoa-800">Study hub</h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-cocoa/25 bg-[#f7dbe4] px-2.5 py-0.5 font-display text-xs text-cocoa-800">
              <GraduationCap size={13} /> School
            </span>
          </div>
          <p className="text-sm italic text-cocoa">
            Courses, assignments, exams, grades &amp; study notes
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            className="cozy-btn-ghost !px-3.5 !py-1.5 text-xs"
            onClick={() => setCourseModal("new")}
          >
            <Plus size={15} /> Course
          </button>
          <button
            type="button"
            className="cozy-btn"
            onClick={openItemModalForCurrentTab}
          >
            <Plus size={16} />
            {activeTab === "exams"
              ? "Add exam"
              : activeTab === "notes"
              ? "Add note"
              : "Add assignment"}
          </button>
        </div>
      </header>

      {/* Course filter pills */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => setSelectedCourseId("all")}
          className={`rounded-full border px-3.5 py-1.5 font-display text-xs transition ${
            selectedCourseId === "all"
              ? "border-cocoa-800 bg-[#f2c6d4] text-cocoa-800 shadow-cozy"
              : "border-cocoa/25 bg-[#fdf3f6] text-cocoa hover:bg-[#f7dbe4]"
          }`}
        >
          All courses ({activeCourses.length})
        </button>

        {activeCourses.map((c) => {
          const active = selectedCourseId === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCourseId(c.id)}
              style={{ backgroundColor: active ? c.color : undefined }}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-display text-xs transition ${
                active
                  ? "border-cocoa-800 text-cocoa-800 shadow-cozy"
                  : "border-cocoa/25 bg-[#fdf3f6] text-cocoa hover:bg-[#f7dbe4]"
              }`}
            >
              <span>{c.emoji}</span>
              <span>{c.title}</span>
              {c.code && <span className="opacity-70">· {c.code}</span>}
            </button>
          );
        })}
      </div>

      {/* Overview stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
          <div className="dotted-bar bg-[#f2c6d4] px-4 py-1.5 font-display text-xs text-cocoa-800">
            Open assignments
          </div>
          <div className="p-4">
            <div className="font-display text-2xl text-cocoa-800">{openAssignmentsCount}</div>
            <div className="text-xs text-cocoa-300">{filteredAssignments.length} total in view</div>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
          <div className="dotted-bar bg-[#f2c6d4] px-4 py-1.5 font-display text-xs text-cocoa-800">
            Exams scheduled
          </div>
          <div className="p-4">
            <div className="font-display text-2xl text-cocoa-800">{upcomingExamsCount}</div>
            <div className="text-xs text-cocoa-300">{filteredExams.length} total logged</div>
          </div>
        </div>

        <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
          <div className="dotted-bar bg-[#f2c6d4] px-4 py-1.5 font-display text-xs text-cocoa-800">
            Current average
          </div>
          <div className="p-4">
            <div className="font-display text-2xl text-cocoa-800">
              {averageInfo.percent !== null ? `${averageInfo.percent}%` : "–"}
            </div>
            <div className="text-xs text-cocoa-300">
              {averageInfo.gradedCount > 0
                ? `Based on ${averageInfo.gradedCount} graded item${
                    averageInfo.gradedCount === 1 ? "" : "s"
                  }`
                : "Add scores to calculate"}
            </div>
          </div>
        </div>
      </div>

      {/* Main layout: Courses sidebar + Tabs workspace */}
      <div className="grid items-start gap-4 lg:grid-cols-12">
        {/* Left: Courses list */}
        <aside className="space-y-3 lg:col-span-4">
          <Band tone="gray">courses</Band>
          <div className="space-y-2 rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] p-3 shadow-cozy">
            {activeCourses.length === 0 ? (
              <div className="space-y-2 p-2">
                <p className="text-xs text-cocoa-300">
                  No courses yet. Create your first subject to start tracking.
                </p>
                <button
                  type="button"
                  onClick={() => setCourseModal("new")}
                  className="rounded-xl border border-cocoa/35 bg-cream-50 px-3 py-1.5 font-display text-xs text-cocoa-800 shadow-cozy"
                >
                  + Create course
                </button>
              </div>
            ) : (
              activeCourses.map((course) => {
                const cAssignments = assignmentsCol.items.filter((a) => a.courseId === course.id);
                const cExams = examsCol.items.filter((e) => e.courseId === course.id);
                const cAvg = calcGradeAverage([
                  ...cAssignments.map((a) => ({
                    score: a.score,
                    maxScore: a.maxScore,
                    weight: a.weight,
                  })),
                  ...cExams.map((e) => ({
                    score: e.score,
                    maxScore: e.maxScore,
                    weight: e.weight,
                  })),
                ]);

                return (
                  <div
                    key={course.id}
                    className="flex items-center justify-between gap-2 rounded-2xl border border-cocoa/15 bg-cream-50 p-3"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedCourseId(course.id)}
                      className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                    >
                      <span
                        className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-cocoa/20 text-base"
                        style={{ backgroundColor: course.color || "#f7dbe4" }}
                      >
                        {course.emoji}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-sm text-cocoa-800">
                          {course.title}
                        </div>
                        <div className="truncate text-[11px] text-cocoa-300">
                          {course.teacher || course.code || "Course"} ·{" "}
                          {cAvg.percent !== null ? `${cAvg.percent}% avg` : "No grades"}
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => setCourseModal(course)}
                      aria-label={`Edit ${course.title}`}
                      className="rounded-lg p-1.5 text-cocoa-300 hover:bg-[#f7dbe4] hover:text-cocoa-800"
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </aside>

        {/* Right: Assignments / Exams / Study notes */}
        <section className="space-y-3 lg:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setActiveTab("assignments")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-display text-xs transition ${
                  activeTab === "assignments"
                    ? "border-cocoa-800 bg-[#f2c6d4] text-cocoa-800 shadow-cozy"
                    : "border-cocoa/20 bg-[#fdf3f6] text-cocoa-300 hover:text-cocoa-800"
                }`}
              >
                <BookOpen size={14} /> Assignments ({filteredAssignments.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("exams")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-display text-xs transition ${
                  activeTab === "exams"
                    ? "border-cocoa-800 bg-[#f2c6d4] text-cocoa-800 shadow-cozy"
                    : "border-cocoa/20 bg-[#fdf3f6] text-cocoa-300 hover:text-cocoa-800"
                }`}
              >
                <CalendarClock size={14} /> Exams ({filteredExams.length})
              </button>

              <button
                type="button"
                onClick={() => setActiveTab("notes")}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-display text-xs transition ${
                  activeTab === "notes"
                    ? "border-cocoa-800 bg-[#f2c6d4] text-cocoa-800 shadow-cozy"
                    : "border-cocoa/20 bg-[#fdf3f6] text-cocoa-300 hover:text-cocoa-800"
                }`}
              >
                <FileText size={14} /> Study notes ({filteredNotes.length})
              </button>
            </div>
          </div>

          {/* Assignments Tab */}
          {activeTab === "assignments" && (
            <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
              <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 text-cocoa-800">
                <h2 className="font-display text-sm">Assignments &amp; grades</h2>
                <button
                  type="button"
                  onClick={() => setAssignmentModal("new")}
                  className="rounded-xl border border-cocoa/35 bg-cream-50 px-2.5 py-0.5 font-display text-[11px] text-cocoa-800 shadow-cozy"
                >
                  + New assignment
                </button>
              </div>

              <div className="space-y-2.5 p-4">
                {filteredAssignments.length === 0 ? (
                  <p className="text-xs italic text-cocoa-300">No assignments in this view.</p>
                ) : (
                  <ul className="space-y-2">
                    {filteredAssignments.map((item) => {
                      const course = courseMap.get(item.courseId);
                      const done = item.status === "done";
                      const hasGrade =
                        typeof item.score === "number" &&
                        typeof item.maxScore === "number" &&
                        item.maxScore > 0;

                      return (
                        <li
                          key={item.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cocoa/15 bg-cream-50 px-3.5 py-2.5 text-sm"
                        >
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            <button
                              type="button"
                              onClick={() => cycleAssignmentStatus(item)}
                              aria-label="Toggle assignment status"
                              className="shrink-0"
                            >
                              {done ? (
                                <CheckCircle2 size={18} className="text-[#c97490]" />
                              ) : (
                                <Circle size={18} className="text-cocoa-300" />
                              )}
                            </button>

                            <div className="min-w-0 flex-1">
                              <div
                                className={`truncate ${
                                  done
                                    ? "text-cocoa-300 line-through"
                                    : "font-display text-cocoa-800"
                                }`}
                              >
                                {item.title}
                              </div>
                              <div className="flex flex-wrap items-center gap-2 text-[11px] text-cocoa-300">
                                {course ? (
                                  <span
                                    className="rounded-full px-2 py-0.5 font-display text-cocoa-800"
                                    style={{ backgroundColor: course.color || "#f7dbe4" }}
                                  >
                                    {course.emoji} {course.title}
                                  </span>
                                ) : (
                                  item.courseName && (
                                    <span className="rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-cocoa-800">
                                      {item.courseName}
                                    </span>
                                  )
                                )}
                                <span>Status: {item.status}</span>
                                {item.dueDate && (
                                  <span>Due {format(item.dueDate.toDate(), "MMM d")}</span>
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            {hasGrade && (
                              <span className="rounded-full bg-[#fdf3f6] px-2.5 py-0.5 font-display text-xs text-cocoa-800">
                                {item.score}/{item.maxScore}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setAssignmentModal(item)}
                              className="text-xs text-cocoa-300 hover:text-cocoa-800"
                            >
                              Edit
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Exams Tab */}
          {activeTab === "exams" && (
            <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
              <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 text-cocoa-800">
                <h2 className="font-display text-sm">Exam dates &amp; results</h2>
                <button
                  type="button"
                  onClick={() => setExamModal("new")}
                  className="rounded-xl border border-cocoa/35 bg-cream-50 px-2.5 py-0.5 font-display text-[11px] text-cocoa-800 shadow-cozy"
                >
                  + New exam
                </button>
              </div>

              <div className="space-y-2.5 p-4">
                {filteredExams.length === 0 ? (
                  <p className="text-xs italic text-cocoa-300">No exams scheduled in this view.</p>
                ) : (
                  <ul className="space-y-2">
                    {filteredExams.map((ex) => {
                      const course = courseMap.get(ex.courseId);
                      const hasGrade =
                        typeof ex.score === "number" &&
                        typeof ex.maxScore === "number" &&
                        ex.maxScore > 0;

                      return (
                        <li
                          key={ex.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cocoa/15 bg-cream-50 px-3.5 py-2.5 text-sm"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="font-display text-cocoa-800">{ex.title}</div>
                            <div className="flex flex-wrap items-center gap-2 text-[11px] text-cocoa-300">
                              {course ? (
                                <span
                                  className="rounded-full px-2 py-0.5 font-display text-cocoa-800"
                                  style={{ backgroundColor: course.color || "#f7dbe4" }}
                                >
                                  {course.emoji} {course.title}
                                </span>
                              ) : (
                                ex.courseName && (
                                  <span className="rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-cocoa-800">
                                    {ex.courseName}
                                  </span>
                                )
                              )}
                              <span>{format(ex.examDate.toDate(), "EEE, MMM d, yyyy")}</span>
                              {ex.location && <span>· {ex.location}</span>}
                            </div>
                            {ex.topics && (
                              <p className="mt-1 text-xs text-cocoa">{ex.topics}</p>
                            )}
                          </div>

                          <div className="flex items-center gap-2">
                            {hasGrade && (
                              <span className="rounded-full bg-[#fdf3f6] px-2.5 py-0.5 font-display text-xs text-cocoa-800">
                                {ex.score}/{ex.maxScore}
                              </span>
                            )}
                            <button
                              type="button"
                              onClick={() => setExamModal(ex)}
                              className="text-xs text-cocoa-300 hover:text-cocoa-800"
                            >
                              Edit
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </div>
          )}

          {/* Study Notes Repository Tab */}
          {activeTab === "notes" && (
            <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
              <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 text-cocoa-800">
                <h2 className="font-display text-sm">Study notes repository</h2>
                <button
                  type="button"
                  onClick={() => setNoteModal("new")}
                  className="rounded-xl border border-cocoa/35 bg-cream-50 px-2.5 py-0.5 font-display text-[11px] text-cocoa-800 shadow-cozy"
                >
                  + New study note
                </button>
              </div>

              <div className="space-y-3 p-4">
                <div className="relative">
                  <Search
                    size={15}
                    className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-cocoa-300"
                  />
                  <input
                    className="cozy-input !pl-9 text-xs"
                    placeholder="Search notes by title, content, or tag..."
                    value={noteQuery}
                    onChange={(e) => setNoteQuery(e.target.value)}
                  />
                </div>

                {filteredNotes.length === 0 ? (
                  <p className="text-xs italic text-cocoa-300">No study notes found.</p>
                ) : (
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {filteredNotes.map((note) => {
                      const course = courseMap.get(note.courseId);
                      return (
                        <article
                          key={note.id}
                          className="flex flex-col justify-between rounded-2xl border border-cocoa/15 bg-cream-50 p-3.5"
                        >
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <h3 className="font-display text-sm text-cocoa-800">{note.title}</h3>
                              <button
                                type="button"
                                onClick={() => setNoteModal(note)}
                                className="text-xs text-cocoa-300 hover:text-cocoa-800"
                              >
                                Edit
                              </button>
                            </div>

                            {course ? (
                              <span
                                className="mt-1 inline-block rounded-full px-2 py-0.5 font-display text-[10px] text-cocoa-800"
                                style={{ backgroundColor: course.color || "#f7dbe4" }}
                              >
                                {course.emoji} {course.title}
                              </span>
                            ) : (
                              note.courseName && (
                                <span className="mt-1 inline-block rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[10px] text-cocoa-800">
                                  {note.courseName}
                                </span>
                              )
                            )}

                            <p className="mt-2 whitespace-pre-line text-xs text-cocoa line-clamp-4">
                              {note.content}
                            </p>
                          </div>

                          {note.tags && note.tags.length > 0 && (
                            <div className="mt-3 flex flex-wrap gap-1">
                              {note.tags.map((tag) => (
                                <span
                                  key={tag}
                                  className="rounded-full bg-[#fdf3f6] px-2 py-0.5 text-[10px] text-cocoa-300"
                                >
                                  #{tag}
                                </span>
                              ))}
                            </div>
                          )}
                        </article>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* Course Modal */}
      {courseModal && (
        <CourseModal
          course={courseModal === "new" ? null : courseModal}
          onClose={() => setCourseModal(null)}
          onSave={async (data) => {
            if (courseModal === "new") await coursesCol.add(data);
            else await coursesCol.update(courseModal.id, data);
          }}
          onDelete={
            courseModal !== "new"
              ? async () => await coursesCol.remove(courseModal.id)
              : undefined
          }
        />
      )}

      {/* Assignment Modal */}
      {assignmentModal && (
        <AssignmentModal
          assignment={assignmentModal === "new" ? null : assignmentModal}
          courses={activeCourses}
          defaultCourseId={defaultCourseId}
          onClose={() => setAssignmentModal(null)}
          onSave={async (data) => {
            const resolvedId = await ensureCourseId(data.courseId, data.courseName);
            const payload: Assignment = { ...data, courseId: resolvedId };
            if (assignmentModal === "new") await assignmentsCol.add(payload);
            else await assignmentsCol.update(assignmentModal.id, payload);
          }}
          onDelete={
            assignmentModal !== "new"
              ? async () => await assignmentsCol.remove(assignmentModal.id)
              : undefined
          }
        />
      )}

      {/* Exam Modal */}
      {examModal && (
        <ExamModal
          exam={examModal === "new" ? null : examModal}
          courses={activeCourses}
          defaultCourseId={defaultCourseId}
          onClose={() => setExamModal(null)}
          onSave={async (data) => {
            const resolvedId = await ensureCourseId(data.courseId, data.courseName);
            const payload: Exam = { ...data, courseId: resolvedId };
            if (examModal === "new") await examsCol.add(payload);
            else await examsCol.update(examModal.id, payload);
          }}
          onDelete={
            examModal !== "new" ? async () => await examsCol.remove(examModal.id) : undefined
          }
        />
      )}

      {/* Study Note Modal */}
      {noteModal && (
        <StudyNoteModal
          note={noteModal === "new" ? null : noteModal}
          courses={activeCourses}
          defaultCourseId={defaultCourseId}
          onClose={() => setNoteModal(null)}
          onSave={async (data) => {
            const resolvedId = await ensureCourseId(data.courseId, data.courseName);
            const payload: StudyNote = { ...data, courseId: resolvedId };
            if (noteModal === "new") await notesCol.add(payload);
            else await notesCol.update(noteModal.id, payload);
          }}
          onDelete={
            noteModal !== "new" ? async () => await notesCol.remove(noteModal.id) : undefined
          }
        />
      )}
    </div>
  );
}

function ModalShell({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-800/40 p-3 sm:p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cozy-card flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden"
      >
        <div className="dotted-bar flex shrink-0 items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
          <h3 className="font-display text-sm">{title}</h3>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>
        <div className="overflow-y-auto p-4">{children}</div>
      </div>
    </div>
  );
}

function CourseModal({
  course,
  onClose,
  onSave,
  onDelete,
}: {
  course: WithId<Course> | null;
  onClose: () => void;
  onSave: (data: Course) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [title, setTitle] = useState(course?.title ?? "");
  const [code, setCode] = useState(course?.code ?? "");
  const [teacher, setTeacher] = useState(course?.teacher ?? "");
  const [emoji, setEmoji] = useState(course?.emoji ?? "📘");
  const [color, setColor] = useState(course?.color ?? COURSE_COLORS[0].hex);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      await onSave({
        title: title.trim(),
        code: code.trim(),
        teacher: teacher.trim(),
        emoji: emoji.trim() || "📘",
        color,
        archived: false,
      });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title={course ? "Edit course" : "New course"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        <div className="grid grid-cols-[72px_1fr] gap-2">
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Icon</label>
            <input
              className="cozy-input text-center"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Course name</label>
            <input
              className="cozy-input"
              placeholder="e.g. Biology, Calculus"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
              autoFocus
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Code</label>
            <input
              className="cozy-input"
              placeholder="BIO-101"
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Instructor</label>
            <input
              className="cozy-input"
              placeholder="Prof. Smith"
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
            />
          </div>
        </div>

        <div>
          <span className="mb-1.5 block font-display text-xs text-cocoa">Color</span>
          <div className="flex gap-2">
            {COURSE_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setColor(c.hex)}
                className={`h-7 w-7 rounded-full border-2 ${
                  color === c.hex ? "scale-110 border-cocoa-800" : "border-cocoa/25"
                }`}
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between pt-2">
          {onDelete ? (
            <button
              type="button"
              onClick={async () => {
                setBusy(true);
                try {
                  await onDelete();
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              className="inline-flex items-center gap-1 text-xs text-berry underline"
            >
              <Trash2 size={13} /> Delete
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="cozy-btn" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function AssignmentModal({
  assignment,
  courses,
  defaultCourseId,
  onClose,
  onSave,
  onDelete,
}: {
  assignment: WithId<Assignment> | null;
  courses: WithId<Course>[];
  defaultCourseId: string;
  onClose: () => void;
  onSave: (data: Assignment) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [courseId, setCourseId] = useState(assignment?.courseId || defaultCourseId || courses[0]?.id || "");
  const [inlineCourseName, setInlineCourseName] = useState(assignment?.courseName ?? "");
  const [title, setTitle] = useState(assignment?.title ?? "");
  const [status, setStatus] = useState<AssignmentStatus>(assignment?.status ?? "todo");
  const [dueDateStr, setDueDateStr] = useState(toDateInput(assignment?.dueDate));
  const [score, setScore] = useState(
    assignment?.score !== undefined && assignment?.score !== null ? String(assignment.score) : ""
  );
  const [maxScore, setMaxScore] = useState(
    assignment?.maxScore !== undefined && assignment?.maxScore !== null
      ? String(assignment.maxScore)
      : "100"
  );
  const [notes, setNotes] = useState(assignment?.notes ?? "");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!courseId && courses[0]?.id) {
      setCourseId(courses[0].id);
    }
  }, [courseId, courses]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      const selectedCourse = courses.find((c) => c.id === courseId);
      await onSave({
        courseId,
        courseName: selectedCourse?.title ?? inlineCourseName.trim(),
        title: title.trim(),
        status,
        dueDate: fromDateInput(dueDateStr),
        score: score === "" ? null : Number(score),
        maxScore: maxScore === "" ? null : Number(maxScore),
        notes: notes.trim(),
      });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell
      title={assignment ? "Edit assignment" : "New assignment"}
      onClose={onClose}
    >
      <form onSubmit={handleSubmit} className="space-y-3">
        {courses.length > 0 ? (
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Course</label>
            <select
              className="cozy-input"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.title}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Course name</label>
            <input
              className="cozy-input"
              placeholder="e.g. Biology"
              value={inlineCourseName}
              onChange={(e) => setInlineCourseName(e.target.value)}
            />
          </div>
        )}

        <div>
          <label className="mb-1 block font-display text-xs text-cocoa">Assignment title</label>
          <input
            className="cozy-input"
            placeholder="Lab report #2"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Status</label>
            <select
              className="cozy-input"
              value={status}
              onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
            >
              <option value="todo">To do</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Due date</label>
            <input
              type="date"
              className="cozy-input"
              value={dueDateStr}
              onChange={(e) => setDueDateStr(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Score (grade)</label>
            <input
              type="number"
              step="any"
              className="cozy-input"
              placeholder="e.g. 92"
              value={score}
              onChange={(e) => setScore(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Out of (max)</label>
            <input
              type="number"
              step="any"
              className="cozy-input"
              placeholder="100"
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
            />
          </div>
        </div>

        <textarea
          rows={2}
          className="w-full rounded-2xl border-2 border-cocoa/40 bg-cream-50 px-3.5 py-2 text-sm outline-none focus:border-leaf"
          placeholder="Notes or rubric details..."
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <div className="flex items-center justify-between pt-1">
          {onDelete ? (
            <button
              type="button"
              onClick={async () => {
                setBusy(true);
                try {
                  await onDelete();
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              className="text-xs text-berry underline"
            >
              Delete
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="cozy-btn" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function ExamModal({
  exam,
  courses,
  defaultCourseId,
  onClose,
  onSave,
  onDelete,
}: {
  exam: WithId<Exam> | null;
  courses: WithId<Course>[];
  defaultCourseId: string;
  onClose: () => void;
  onSave: (data: Exam) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [courseId, setCourseId] = useState(exam?.courseId || defaultCourseId || courses[0]?.id || "");
  const [inlineCourseName, setInlineCourseName] = useState(exam?.courseName ?? "");
  const [title, setTitle] = useState(exam?.title ?? "");
  const [examDateStr, setExamDateStr] = useState(
    toDateInput(exam?.examDate) || format(new Date(), "yyyy-MM-dd")
  );
  const [location, setLocation] = useState(exam?.location ?? "");
  const [topics, setTopics] = useState(exam?.topics ?? "");
  const [score, setScore] = useState(
    exam?.score !== undefined && exam?.score !== null ? String(exam.score) : ""
  );
  const [maxScore, setMaxScore] = useState(
    exam?.maxScore !== undefined && exam?.maxScore !== null ? String(exam.maxScore) : "100"
  );
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!courseId && courses[0]?.id) {
      setCourseId(courses[0].id);
    }
  }, [courseId, courses]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !examDateStr || busy) return;
    setBusy(true);
    try {
      const selectedCourse = courses.find((c) => c.id === courseId);
      await onSave({
        courseId,
        courseName: selectedCourse?.title ?? inlineCourseName.trim(),
        title: title.trim(),
        examDate: fromDateInput(examDateStr) ?? Timestamp.now(),
        location: location.trim(),
        topics: topics.trim(),
        score: score === "" ? null : Number(score),
        maxScore: maxScore === "" ? null : Number(maxScore),
      });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title={exam ? "Edit exam" : "New exam"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {courses.length > 0 ? (
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Course</label>
            <select
              className="cozy-input"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.title}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Course name</label>
            <input
              className="cozy-input"
              placeholder="e.g. Calculus"
              value={inlineCourseName}
              onChange={(e) => setInlineCourseName(e.target.value)}
            />
          </div>
        )}

        <div>
          <label className="mb-1 block font-display text-xs text-cocoa">Exam title</label>
          <input
            className="cozy-input"
            placeholder="Midterm exam"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Date</label>
            <input
              type="date"
              className="cozy-input"
              value={examDateStr}
              onChange={(e) => setExamDateStr(e.target.value)}
              required
            />
          </div>
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Room / location</label>
            <input
              className="cozy-input"
              placeholder="Room 204"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Score (grade)</label>
            <input
              type="number"
              step="any"
              className="cozy-input"
              placeholder="Optional"
              value={score}
              onChange={(e) => setScore(e.target.value)}
            />
          </div>
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Out of (max)</label>
            <input
              type="number"
              step="any"
              className="cozy-input"
              placeholder="100"
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
            />
          </div>
        </div>

        <textarea
          rows={2}
          className="w-full rounded-2xl border-2 border-cocoa/40 bg-cream-50 px-3.5 py-2 text-sm outline-none focus:border-leaf"
          placeholder="Chapters or topics to study..."
          value={topics}
          onChange={(e) => setTopics(e.target.value)}
        />

        <div className="flex items-center justify-between pt-1">
          {onDelete ? (
            <button
              type="button"
              onClick={async () => {
                setBusy(true);
                try {
                  await onDelete();
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              className="text-xs text-berry underline"
            >
              Delete
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="cozy-btn" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </ModalShell>
  );
}

function StudyNoteModal({
  note,
  courses,
  defaultCourseId,
  onClose,
  onSave,
  onDelete,
}: {
  note: WithId<StudyNote> | null;
  courses: WithId<Course>[];
  defaultCourseId: string;
  onClose: () => void;
  onSave: (data: StudyNote) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [courseId, setCourseId] = useState(note?.courseId || defaultCourseId || courses[0]?.id || "");
  const [inlineCourseName, setInlineCourseName] = useState(note?.courseName ?? "");
  const [title, setTitle] = useState(note?.title ?? "");
  const [content, setContent] = useState(note?.content ?? "");
  const [tagsText, setTagsText] = useState((note?.tags ?? []).join(", "));
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!courseId && courses[0]?.id) {
      setCourseId(courses[0].id);
    }
  }, [courseId, courses]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    try {
      const selectedCourse = courses.find((c) => c.id === courseId);
      const parsedTags = tagsText
        .split(",")
        .map((t) => t.trim().replace(/^#/, ""))
        .filter(Boolean);

      await onSave({
        courseId,
        courseName: selectedCourse?.title ?? inlineCourseName.trim(),
        title: title.trim(),
        content: content.trim(),
        tags: parsedTags,
        updatedAt: Timestamp.now(),
      });
      onClose();
    } finally {
      setBusy(false);
    }
  }

  return (
    <ModalShell title={note ? "Edit study note" : "New study note"} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-3">
        {courses.length > 0 ? (
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Course</label>
            <select
              className="cozy-input"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.title}
                </option>
              ))}
            </select>
          </div>
        ) : (
          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Course name</label>
            <input
              className="cozy-input"
              placeholder="e.g. History"
              value={inlineCourseName}
              onChange={(e) => setInlineCourseName(e.target.value)}
            />
          </div>
        )}

        <div>
          <label className="mb-1 block font-display text-xs text-cocoa">Note title</label>
          <input
            className="cozy-input"
            placeholder="Chapter 4 summary & formulas"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
            autoFocus
          />
        </div>

        <div>
          <label className="mb-1 block font-display text-xs text-cocoa">Tags (comma separated)</label>
          <input
            className="cozy-input"
            placeholder="midterm, formulas, chapter-4"
            value={tagsText}
            onChange={(e) => setTagsText(e.target.value)}
          />
        </div>

        <textarea
          rows={6}
          className="w-full rounded-2xl border-2 border-cocoa/40 bg-cream-50 px-3.5 py-2 text-sm outline-none focus:border-leaf"
          placeholder="Write your study notes here..."
          value={content}
          onChange={(e) => setContent(e.target.value)}
        />

        <div className="flex items-center justify-between pt-1">
          {onDelete ? (
            <button
              type="button"
              onClick={async () => {
                setBusy(true);
                try {
                  await onDelete();
                  onClose();
                } finally {
                  setBusy(false);
                }
              }}
              className="text-xs text-berry underline"
            >
              Delete
            </button>
          ) : (
            <span />
          )}
          <button type="submit" className="cozy-btn" disabled={busy}>
            Save
          </button>
        </div>
      </form>
    </ModalShell>
  );
}