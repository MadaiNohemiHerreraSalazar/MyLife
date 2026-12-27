import { useMemo, useState, type FormEvent } from "react";
import { Timestamp } from "firebase/firestore";
import { format } from "date-fns";
import {
  BookOpen,
  Calculator,
  CalendarClock,
  CheckCircle2,
  Circle,
  Compass,
  FileText,
  GraduationCap,
  Pencil,
  Plus,
  Search,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useCollection } from "../lib/useCollection";
import { FocusAndProgress, TodayPanel, ToolPanel, type TodayItem, type ToolTab } from "./StudyTools";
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

export interface VestibularExamItem {
  name: string;
  category: "ENEM / SiSU" | "Federal" | "Estadual" | "Simulado";
  registrationInfo?: string;
  examDateText: string;
  resultDateText?: string;
  locationOrLink?: string;
  details?: string;
}

const COURSE_COLORS = [
  { name: "Rose", hex: "#f7dbe4" },
  { name: "Leaf", hex: "#cfe2a8" },
  { name: "Sky", hex: "#bae6fd" },
  { name: "Lavender", hex: "#ddd6fe" },
  { name: "Butter", hex: "#fde68a" },
  { name: "Peach", hex: "#fed7aa" },
];

type TabKey = "assignments" | "exams" | "notes" | "vestibulares" | ToolTab;

const TOOL_TABS: { key: ToolTab; label: string }[] = [
  { key: "flashcards", label: "🃏 Flashcards" },
  { key: "errors", label: "✏️ Mistakes" },
  { key: "mocks", label: "📊 Mock exams" },
  { key: "syllabus", label: "📚 Syllabus" },
];

interface EnemAreaConfig {
  key: "ling" | "hum" | "nat" | "mat";
  label: string;
  shortLabel: string;
  baseScore: number;
  maxGain: number;
  exponent: number;
  spread: number;
  focusTip: string;
}

const ENEM_AREAS: EnemAreaConfig[] = [
  {
    key: "ling",
    label: "Languages and Codes",
    shortLabel: "Languages",
    baseScore: 345,
    maxGain: 455,
    exponent: 0.92,
    spread: 26,
    focusTip: "Reading comprehension, figures of speech, text genres and English/Spanish.",
  },
  {
    key: "hum",
    label: "Human Sciences",
    shortLabel: "Humanities",
    baseScore: 350,
    maxGain: 475,
    exponent: 0.9,
    spread: 28,
    focusTip: "Brazilian and world history, critical geography, philosophy and sociology in context.",
  },
  {
    key: "nat",
    label: "Natural Sciences",
    shortLabel: "Nature",
    baseScore: 340,
    maxGain: 515,
    exponent: 0.96,
    spread: 32,
    focusTip: "Ecology, genetics, stoichiometry, electrodynamics, waves and thermodynamics.",
  },
  {
    key: "mat",
    label: "Mathematics and Technologies",
    shortLabel: "Math",
    baseScore: 355,
    maxGain: 605,
    exponent: 0.95,
    spread: 36,
    focusTip: "Ratios and proportion, statistics and graphs, functions, plane and solid geometry.",
  },
];

function estimateAreaScore(hits: number, cfg: EnemAreaConfig) {
  const clampedHits = Math.max(0, Math.min(45, Number.isFinite(hits) ? hits : 0));
  if (clampedHits === 0) {
    return {
      hits: 0,
      estimated: cfg.baseScore,
      min: cfg.baseScore,
      max: cfg.baseScore + 25,
    };
  }
  const ratio = clampedHits / 45;
  const estimated = Math.round(cfg.baseScore + cfg.maxGain * Math.pow(ratio, cfg.exponent));
  const min = Math.max(300, estimated - cfg.spread);
  const max = Math.min(990, estimated + cfg.spread);
  return { hits: clampedHits, estimated, min, max };
}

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
  const vestibularesCol = useCollection<VestibularExamItem>("vestibularExams");

  const activeCourses = useMemo(
    () => coursesCol.items.filter((c) => !c.archived),
    [coursesCol.items]
  );

  const [selectedCourseId, setSelectedCourseId] = useState<string>("all");
  const [activeTab, setActiveTab] = useState<TabKey>("assignments");
  const [noteQuery, setNoteQuery] = useState("");

  // Square note box state in Notes tab
  const [quickNoteTitle, setQuickNoteTitle] = useState("");
  const [quickNoteTags, setQuickNoteTags] = useState("");
  const [quickNoteBody, setQuickNoteBody] = useState("");

  // ENEM Calculator state
  const [lingHits, setLingHits] = useState<number>(28);
  const [humHits, setHumHits] = useState<number>(30);
  const [natHits, setNatHits] = useState<number>(24);
  const [matHits, setMatHits] = useState<number>(26);
  const [essayScore, setEssayScore] = useState<number>(840);
  const [courseWeightPreset, setCourseWeightPreset] = useState<
    "simple" | "saude" | "exatas" | "humanas"
  >("simple");

  // Custom Vestibulares / Exams manager state
  const [showVestibularForm, setShowVestibularForm] = useState(false);
  const [editingVestibularId, setEditingVestibularId] = useState<string | null>(null);
  const [vestName, setVestName] = useState("");
  const [vestCategory, setVestCategory] = useState<VestibularExamItem["category"]>("Federal");
  const [vestRegistration, setVestRegistration] = useState("");
  const [vestExamDate, setVestExamDate] = useState("");
  const [vestResultDate, setVestResultDate] = useState("");
  const [vestLocation, setVestLocation] = useState("");
  const [vestDetails, setVestDetails] = useState("");

  // Modals state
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


  const startOfToday = new Date(new Date().setHours(0, 0, 0, 0));
  const daysUntil = (date: Date) =>
    Math.round((new Date(date).setHours(0, 0, 0, 0) - startOfToday.getTime()) / 86_400_000);
  const whenText = (days: number) =>
    days < 0 ? "overdue" : days === 0 ? "today" : days === 1 ? "tomorrow" : `in ${days} days`;

  const todayItems: TodayItem[] = [
    ...assignmentsCol.items
      .filter((a) => a.status !== "done" && a.dueDate && daysUntil(a.dueDate.toDate()) <= 7)
      .map((a) => ({
        id: a.id,
        icon: "📝",
        title: a.title,
        detail: whenText(daysUntil(a.dueDate!.toDate())),
        tab: "assignments" as const,
        days: daysUntil(a.dueDate!.toDate()),
      })),
    ...examsCol.items
      .filter((e) => daysUntil(e.examDate.toDate()) >= 0 && daysUntil(e.examDate.toDate()) <= 14)
      .map((e) => ({
        id: e.id,
        icon: "🎓",
        title: e.title,
        detail: whenText(daysUntil(e.examDate.toDate())),
        tab: "exams" as const,
        days: daysUntil(e.examDate.toDate()),
      })),
  ].sort((a, b) => a.days - b.days);

  const nextExamItem = examsCol.items
    .filter((e) => e.examDate.toDate() >= startOfToday)
    .sort((a, b) => a.examDate.toMillis() - b.examDate.toMillis())[0];
  const nextExam = nextExamItem
    ? { title: nextExamItem.title, date: nextExamItem.examDate.toDate() }
    : null;

  const isToolTab = TOOL_TABS.some((t) => t.key === activeTab);

  const enemEstimate = useMemo(() => {
    const hitsMap = {
      ling: lingHits,
      hum: humHits,
      nat: natHits,
      mat: matHits,
    };
    const areas = ENEM_AREAS.map((cfg) => ({
      cfg,
      ...estimateAreaScore(hitsMap[cfg.key], cfg),
    }));

    const redacao = Math.max(0, Math.min(1000, Number.isFinite(essayScore) ? essayScore : 0));

    const weights =
      courseWeightPreset === "saude"
        ? { ling: 1.5, hum: 1, nat: 3, mat: 2, red: 2.5 }
        : courseWeightPreset === "exatas"
        ? { ling: 1, hum: 1, nat: 2.5, mat: 3.5, red: 2 }
        : courseWeightPreset === "humanas"
        ? { ling: 2.5, hum: 3, nat: 1, mat: 1.5, red: 2 }
        : { ling: 1, hum: 1, nat: 1, mat: 1, red: 1 };

    const byKey = new Map(areas.map((a) => [a.cfg.key, a.estimated]));
    const l = byKey.get("ling") ?? 500;
    const h = byKey.get("hum") ?? 500;
    const n = byKey.get("nat") ?? 500;
    const m = byKey.get("mat") ?? 500;

    const totalWeight = weights.ling + weights.hum + weights.nat + weights.mat + weights.red;
    const weightedAvg =
      (l * weights.ling +
        h * weights.hum +
        n * weights.nat +
        m * weights.mat +
        redacao * weights.red) /
      totalWeight;

    const simpleAvg = (l + h + n + m + redacao) / 5;
    const totalHits = lingHits + humHits + natHits + matHits;

    return {
      areas,
      redacao,
      totalHits,
      simpleAvg: Math.round(simpleAvg * 10) / 10,
      weightedAvg: Math.round(weightedAvg * 10) / 10,
    };
  }, [lingHits, humHits, natHits, matHits, essayScore, courseWeightPreset]);

  function openNewVestibularForm() {
    setEditingVestibularId(null);
    setVestName("");
    setVestCategory("Federal");
    setVestRegistration("");
    setVestExamDate("");
    setVestResultDate("");
    setVestLocation("");
    setVestDetails("");
    setShowVestibularForm(true);
  }

  function openEditVestibularForm(item: WithId<VestibularExamItem>) {
    setEditingVestibularId(item.id);
    setVestName(item.name);
    setVestCategory(item.category);
    setVestRegistration(item.registrationInfo || "");
    setVestExamDate(item.examDateText);
    setVestResultDate(item.resultDateText || "");
    setVestLocation(item.locationOrLink || "");
    setVestDetails(item.details || "");
    setShowVestibularForm(true);
  }

  async function handleSaveVestibular(e: FormEvent) {
    e.preventDefault();
    if (!vestName.trim() || !vestExamDate.trim()) return;

    const payload: VestibularExamItem = {
      name: vestName.trim(),
      category: vestCategory,
      registrationInfo: vestRegistration.trim(),
      examDateText: vestExamDate.trim(),
      resultDateText: vestResultDate.trim(),
      locationOrLink: vestLocation.trim(),
      details: vestDetails.trim(),
    };

    if (editingVestibularId) {
      await vestibularesCol.update(editingVestibularId, payload);
    } else {
      await vestibularesCol.add(payload);
    }

    setEditingVestibularId(null);
    setShowVestibularForm(false);
  }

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

  async function handleQuickNoteSubmit(e: FormEvent) {
    e.preventDefault();
    if (!quickNoteBody.trim()) return;
    const cid = await ensureCourseId(defaultCourseId, "Study");
    const cObj = courseMap.get(cid);
    const now = Timestamp.now();
    const parsedTags = quickNoteTags
      .split(",")
      .map((t) => t.trim().replace(/^#/, ""))
      .filter(Boolean);

    await notesCol.add({
      courseId: cid,
      courseName: cObj?.title ?? "Study",
      title: quickNoteTitle.trim() || format(new Date(), "MMM d · Study note"),
      content: quickNoteBody.trim(),
      tags: parsedTags,
      createdAt: now,
      updatedAt: now,
    });

    setQuickNoteTitle("");
    setQuickNoteTags("");
    setQuickNoteBody("");
  }

  function handleHeaderPrimaryAction() {
    if (activeTab === "exams") setExamModal("new");
    else if (activeTab === "notes") setNoteModal("new");
    else if (activeTab === "vestibulares") openNewVestibularForm();
    else setAssignmentModal("new");
  }

  return (
    <div className="space-y-4">
      {/* Header */}
      <header className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] px-5 py-4 shadow-cozy">
        <div className="space-y-0.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-2xl text-cocoa-800">Study hub</h1>
            <span className="inline-flex items-center gap-1 rounded-full border border-cocoa/25 bg-[#f7dbe4] px-2.5 py-0.5 font-display text-xs text-cocoa-800">
              <GraduationCap size={13} /> School &amp; Federais
            </span>
          </div>
          <p className="text-sm italic text-cocoa">
            Courses, assignments, exams, study notes &amp; ENEM / Vestibular prep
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
          {!isToolTab && (
            <button type="button" className="cozy-btn" onClick={handleHeaderPrimaryAction}>
              <Plus size={16} />
              {activeTab === "exams"
                ? "Add exam"
                : activeTab === "notes"
                ? "Add note"
                : activeTab === "vestibulares"
                ? "Add vestibular"
                : "Add assignment"}
            </button>
          )}
        </div>
      </header>

      <TodayPanel
        items={todayItems}
        nextExam={nextExam}
        average={averageInfo.percent}
        onOpen={(tab) => {
          setSelectedCourseId("all");
          setActiveTab(tab);
        }}
        onAddAssignment={() => setAssignmentModal("new")}
      />

      <FocusAndProgress courses={activeCourses} />

      {/* Primary Workspace Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-cocoa/20 bg-[#f7efe6] p-2">
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setActiveTab("assignments")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-display text-xs transition ${
              activeTab === "assignments"
                ? "border-cocoa-800 bg-[#f2c6d4] text-cocoa-800 shadow-cozy"
                : "border-cocoa/20 bg-[#fdf3f6] text-cocoa hover:bg-[#f7dbe4]"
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
                : "border-cocoa/20 bg-[#fdf3f6] text-cocoa hover:bg-[#f7dbe4]"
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
                : "border-cocoa/20 bg-[#fdf3f6] text-cocoa hover:bg-[#f7dbe4]"
            }`}
          >
            <FileText size={14} /> Notes ({filteredNotes.length})
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("vestibulares")}
            className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-display text-xs transition ${
              activeTab === "vestibulares"
                ? "border-cocoa-800 bg-[#f2c6d4] text-cocoa-800 shadow-cozy"
                : "border-cocoa/20 bg-[#fdf3f6] text-cocoa hover:bg-[#f7dbe4]"
            }`}
          >
            <Compass size={14} /> Vestibulares &amp; ENEM
          </button>

          {TOOL_TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-1.5 rounded-full border px-3.5 py-1.5 font-display text-xs transition ${
                activeTab === t.key
                  ? "border-cocoa-800 bg-[#f2c6d4] text-cocoa-800 shadow-cozy"
                  : "border-cocoa/20 bg-[#fdf3f6] text-cocoa hover:bg-[#f7dbe4]"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {activeTab !== "vestibulares" && (
          <div className="flex flex-wrap items-center gap-1.5 px-1">
            <button
              type="button"
              onClick={() => setSelectedCourseId("all")}
              className={`rounded-full border px-3 py-1 font-display text-[11px] transition ${
                selectedCourseId === "all"
                  ? "border-cocoa-800 bg-cocoa-800 text-cream-50"
                  : "border-cocoa/20 bg-[#fdf3f6] text-cocoa"
              }`}
            >
              All ({activeCourses.length})
            </button>
            {activeCourses.map((c) => {
              const active = selectedCourseId === c.id;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCourseId(c.id)}
                  style={{ backgroundColor: active ? c.color : undefined }}
                  className={`inline-flex items-center gap-1 rounded-full border px-3 py-1 font-display text-[11px] transition ${
                    active
                      ? "border-cocoa-800 text-cocoa-800"
                      : "border-cocoa/20 bg-[#fdf3f6] text-cocoa hover:bg-[#f7dbe4]"
                  }`}
                >
                  <span>{c.emoji}</span>
                  <span>{c.title}</span>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Vestibulares & ENEM dedicated view */}
      {activeTab === "vestibulares" ? (
        <div className="space-y-4">
          {/* ENEM Score Calculator */}
          <section className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
            <div className="dotted-bar flex flex-wrap items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 text-cocoa-800">
              <h2 className="flex items-center gap-1.5 font-display text-sm">
                <Calculator size={15} /> ENEM Score Calculator (TRI estimate + Essay)
              </h2>
              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                <span className="font-display">Weights:</span>
                {(
                  [
                    { id: "simple", label: "Simple average" },
                    { id: "saude", label: "Health / Bio" },
                    { id: "exatas", label: "STEM / Eng" },
                    { id: "humanas", label: "Humanities / Law" },
                  ] as const
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setCourseWeightPreset(w.id)}
                    className={`rounded-full border px-2.5 py-0.5 font-display transition ${
                      courseWeightPreset === w.id
                        ? "border-cocoa-800 bg-cocoa-800 text-cream-50"
                        : "border-cocoa/25 bg-[#f7efe6] text-cocoa-800"
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-4 p-4 lg:grid-cols-12">
              <div className="space-y-3 lg:col-span-7">
                <div className="grid gap-3 sm:grid-cols-2">
                  {ENEM_AREAS.map((area) => {
                    const val =
                      area.key === "ling"
                        ? lingHits
                        : area.key === "hum"
                        ? humHits
                        : area.key === "nat"
                        ? natHits
                        : matHits;
                    const setter =
                      area.key === "ling"
                        ? setLingHits
                        : area.key === "hum"
                        ? setHumHits
                        : area.key === "nat"
                        ? setNatHits
                        : setMatHits;

                    return (
                      <div
                        key={area.key}
                        className="rounded-2xl border border-cocoa/20 bg-[#f7efe6] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <label className="font-display text-xs text-cocoa-800">
                            {area.shortLabel}
                          </label>
                          <span className="rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[11px] text-cocoa-800">
                            {val}/45 acertos
                          </span>
                        </div>
                        <input
                          type="number"
                          min={0}
                          max={45}
                          value={val}
                          onChange={(e) =>
                            setter(Math.max(0, Math.min(45, Number(e.target.value) || 0)))
                          }
                          className="cozy-input mt-2 text-xs"
                        />
                        <input
                          type="range"
                          min={0}
                          max={45}
                          value={val}
                          onChange={(e) => setter(Number(e.target.value))}
                          className="mt-2 w-full accent-[#c97490]"
                        />
                        <p className="mt-1 text-[11px] text-cocoa-300">{area.focusTip}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-2xl border border-cocoa/20 bg-[#f7efe6] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <label className="font-display text-xs text-cocoa-800">
                      Essay (0 to 1000 points)
                    </label>
                    <span className="rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[11px] text-cocoa-800">
                      {essayScore} pts
                    </span>
                  </div>
                  <div className="mt-2 flex items-center gap-3">
                    <input
                      type="number"
                      min={0}
                      max={1000}
                      step={20}
                      value={essayScore}
                      onChange={(e) =>
                        setEssayScore(Math.max(0, Math.min(1000, Number(e.target.value) || 0)))
                      }
                      className="cozy-input w-32 text-xs"
                    />
                    <input
                      type="range"
                      min={0}
                      max={1000}
                      step={20}
                      value={essayScore}
                      onChange={(e) => setEssayScore(Number(e.target.value))}
                      className="flex-1 accent-[#c97490]"
                    />
                  </div>
                </div>
              </div>

              <div className="flex flex-col justify-between space-y-3 rounded-2xl border-2 border-cocoa/25 bg-[#f7efe6] p-4 lg:col-span-5">
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="font-display text-xs text-cocoa-800">
                      Final estimated score
                    </span>
                    <span className="rounded-full bg-[#fdf3f6] px-2.5 py-0.5 font-display text-[11px] text-cocoa">
                      {enemEstimate.totalHits}/180 correct
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div className="rounded-2xl border border-cocoa/15 bg-[#fdf3f6] p-3 text-center">
                      <div className="text-[11px] text-cocoa-300">Simple average</div>
                      <div className="font-display text-2xl text-cocoa-800">
                        {enemEstimate.simpleAvg.toFixed(1)}
                      </div>
                    </div>
                    <div className="rounded-2xl border border-cocoa/15 bg-[#fdf3f6] p-3 text-center">
                      <div className="text-[11px] text-cocoa-300">Weighted average</div>
                      <div className="font-display text-2xl text-cocoa-800">
                        {enemEstimate.weightedAvg.toFixed(1)}
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    {enemEstimate.areas.map((a) => (
                      <div
                        key={a.cfg.key}
                        className="flex items-center justify-between rounded-xl border border-cocoa/15 bg-[#fdf3f6] px-3 py-1.5 text-xs"
                      >
                        <span className="font-display text-cocoa-800">
                          {a.cfg.shortLabel} ({a.hits}/45)
                        </span>
                        <span className="font-display text-cocoa-800">
                          ~{a.estimated}{" "}
                          <span className="text-[11px] font-normal text-cocoa-300">
                            ({a.min}–{a.max})
                          </span>
                        </span>
                      </div>
                    ))}
                    <div className="flex items-center justify-between rounded-xl border border-cocoa/15 bg-[#fdf3f6] px-3 py-1.5 text-xs">
                      <span className="font-display text-cocoa-800">Essay</span>
                      <span className="font-display text-cocoa-800">{enemEstimate.redacao}</span>
                    </div>
                  </div>
                </div>

                <p className="rounded-xl border border-cocoa/15 bg-[#fdf3f6] p-2.5 text-[11px] leading-relaxed text-cocoa-300">
                  Simulated estimate based on TRI ranges and correct answers. The official ENEM score
                  depends on how consistent your answers are and on how all candidates performed.
                </p>
              </div>
            </div>
          </section>

          {/* Custom Vestibulares / Exams Manager + Resources */}
          <div className="grid gap-4 lg:grid-cols-12">
            {/* Vestibulares y Pruebas Personalizadas */}
            <section className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy lg:col-span-6">
              <div className="dotted-bar flex items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 text-cocoa-800">
                <h2 className="font-display text-sm">
                  My Entrance Exams & Tests ({vestibularesCol.items.length})
                </h2>
                <button
                  type="button"
                  onClick={() => {
                    if (showVestibularForm) {
                      setShowVestibularForm(false);
                      setEditingVestibularId(null);
                    } else {
                      openNewVestibularForm();
                    }
                  }}
                  className="rounded-xl border border-cocoa/35 bg-cream-50 px-2.5 py-0.5 font-display text-[11px] text-cocoa-800 shadow-cozy"
                >
                  {showVestibularForm ? "Cancel" : "+ Add exam"}
                </button>
              </div>

              <div className="space-y-3 p-4 text-xs">
                {showVestibularForm && (
                  <form
                    onSubmit={handleSaveVestibular}
                    className="space-y-2.5 rounded-2xl border border-cocoa/20 bg-[#f7efe6] p-3.5"
                  >
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        className="cozy-input text-xs"
                        placeholder="Nombre (ej. ENEM, UFPR, Unioeste)..."
                        value={vestName}
                        onChange={(e) => setVestName(e.target.value)}
                        required
                      />
                      <select
                        className="cozy-input text-xs"
                        value={vestCategory}
                        onChange={(e) =>
                          setVestCategory(e.target.value as VestibularExamItem["category"])
                        }
                      >
                        <option value="ENEM / SiSU">ENEM / SiSU</option>
                        <option value="Federal">Federal</option>
                        <option value="Estadual">State</option>
                        <option value="Simulado">Mock exam</option>
                      </select>
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        className="cozy-input text-xs"
                        placeholder="Exam date(s) (e.g. 08/11 and 15/11)..."
                        value={vestExamDate}
                        onChange={(e) => setVestExamDate(e.target.value)}
                        required
                      />
                      <input
                        className="cozy-input text-xs"
                        placeholder="Registration / official notice (optional)..."
                        value={vestRegistration}
                        onChange={(e) => setVestRegistration(e.target.value)}
                      />
                    </div>

                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        className="cozy-input text-xs"
                        placeholder="Results / admission call (optional)..."
                        value={vestResultDate}
                        onChange={(e) => setVestResultDate(e.target.value)}
                      />
                      <input
                        className="cozy-input text-xs"
                        placeholder="Venue, campus or link to the official notice..."
                        value={vestLocation}
                        onChange={(e) => setVestLocation(e.target.value)}
                      />
                    </div>

                    <textarea
                      rows={4}
                      className="w-full rounded-2xl border-2 border-cocoa/35 bg-cream-50 px-3.5 py-2 text-xs text-cocoa-800 outline-none focus:border-leaf"
                      placeholder="Exam structure, weights, essay, topics or notes..."
                      value={vestDetails}
                      onChange={(e) => setVestDetails(e.target.value)}
                    />

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setShowVestibularForm(false);
                          setEditingVestibularId(null);
                        }}
                        className="rounded-xl border border-cocoa/25 bg-[#fdf3f6] px-3 py-1 font-display text-xs text-cocoa-800"
                      >
                        Cancelar
                      </button>
                      <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                        <Plus size={13} />{" "}
                        {editingVestibularId ? "Save changes" : "Save exam"}
                      </button>
                    </div>
                  </form>
                )}

                {vestibularesCol.items.length === 0 ? (
                  <div className="rounded-2xl border border-dashed border-cocoa/25 bg-[#f7efe6] p-4 text-center">
                    <p className="font-display text-cocoa-800">
                      No entrance exams or tests added yet
                    </p>
                    <p className="mt-1 text-[11px] text-cocoa-300">
                      Click &ldquo;+ Add exam&rdquo; to save dates, registration,
                      venues and details.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {vestibularesCol.items.map((item) => (
                      <article
                        key={item.id}
                        className="space-y-1.5 rounded-2xl border border-cocoa/15 bg-[#f7efe6] p-3.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-display text-sm text-cocoa-800">
                                {item.name}
                              </span>
                              <span className="rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[10px] text-cocoa-800">
                                {item.category}
                              </span>
                            </div>
                            <p className="mt-1 font-display text-xs text-cocoa-800">
                              Prueba: {item.examDateText}
                            </p>
                          </div>

                          <div className="flex shrink-0 items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openEditVestibularForm(item)}
                              aria-label={`Edit ${item.name}`}
                              className="text-cocoa-300 hover:text-cocoa-800"
                            >
                              <Pencil size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => vestibularesCol.remove(item.id)}
                              aria-label={`Delete ${item.name}`}
                              className="text-cocoa-300 hover:text-berry"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </div>

                        {item.registrationInfo && (
                          <p className="text-[11px] text-cocoa">
                            <span className="font-display text-cocoa-800">Registration:</span>{" "}
                            {item.registrationInfo}
                          </p>
                        )}
                        {item.resultDateText && (
                          <p className="text-[11px] text-cocoa">
                            <span className="font-display text-cocoa-800">Results:</span>{" "}
                            {item.resultDateText}
                          </p>
                        )}
                        {item.locationOrLink && (
                          <p className="break-all text-[11px] text-cocoa">
                            <span className="font-display text-cocoa-800">Venue / Notice:</span>{" "}
                            {item.locationOrLink}
                          </p>
                        )}
                        {item.details && (
                          <p className="whitespace-pre-line rounded-xl border border-cocoa/10 bg-[#fdf3f6] p-2.5 text-[11px] text-cocoa">
                            {item.details}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                )}
              </div>
            </section>

            {/* Resources & Strategy */}
            <section className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy lg:col-span-6">
              <div className="dotted-bar bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
                <span className="inline-flex items-center gap-1.5">
                  <Sparkles size={14} /> Resources &amp; Strategy for Federal Universities
                </span>
              </div>
              <div className="space-y-2.5 p-4 text-xs">
                <div className="rounded-2xl border border-cocoa/15 bg-[#f7efe6] p-3">
                  <div className="font-display text-cocoa-800">Essential study resources</div>
                  <ul className="mt-1 space-y-1 text-cocoa">
                    <li>• Past papers and official answer keys from INEP and your regional exam boards.</li>
                    <li>• Annotated 1000-point essays and grading guides by competency.</li>
                    <li>• Spaced review schedule (24h, 7 days, 30 days) + mistake notebook.</li>
                  </ul>
                </div>

                <div className="rounded-2xl border border-cocoa/15 bg-[#f7efe6] p-3">
                  <div className="font-display text-cocoa-800">Admission strategy</div>
                  <ul className="mt-1 space-y-1 text-cocoa">
                    <li>
                      • <span className="font-display text-cocoa-800">Smart TRI:</span> on the
                      ENEM, secure the easy and medium questions before spending 15 minutes on a
                      hard one.
                    </li>
                    <li>
                      • <span className="font-display text-cocoa-800">Course weights:</span> work out
                      your target university's weighted average before choosing priority subjects.
                    </li>
                    <li>
                      • <span className="font-display text-cocoa-800">Realistic mocks:</span> practise
                      the timing (5h30 on day 1 and 5h on day 2, including the answer sheet).
                    </li>
                  </ul>
                </div>
              </div>
            </section>
          </div>
        </div>
      ) : (
        /* Main layout: Courses sidebar + Tabs workspace */
        <div className="grid items-start gap-4 lg:grid-cols-12">
          <aside className="space-y-3 lg:col-span-4">
            <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
            <div className="dotted-bar bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
              Courses
            </div>
            <div className="space-y-2 p-3">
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
            </div>
          </aside>

          <section className="space-y-3 lg:col-span-8">
            {isToolTab && (
              <ToolPanel tab={activeTab as ToolTab} courses={activeCourses} courseId={selectedCourseId} />
            )}

            {/* Assignments Tab */}
            {activeTab === "assignments" && (
              <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
                <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 text-cocoa-800">
                  <h2 className="font-display text-sm">Assignments &amp; grades</h2>
                </div>

                <div className="space-y-2.5 p-4">
                  {filteredAssignments.length === 0 ? (
                    <div className="space-y-2">
                      <p className="text-xs italic text-cocoa-300">No assignments in this view.</p>
                      <button type="button" onClick={() => setAssignmentModal("new")} className="rounded-full border border-cocoa/25 bg-[#f7efe6] px-3 py-1 font-display text-xs text-cocoa-800 hover:bg-[#f7dbe4]">
                        + Add your first assignment
                      </button>
                    </div>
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

            {/* Study Notes Repository Tab (square textarea box) */}
            {activeTab === "notes" && (
              <div className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy">
                <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 text-cocoa-800">
                  <h2 className="font-display text-sm">Study notes repository</h2>
                </div>

                <div className="space-y-4 p-4">
                  <form
                    onSubmit={handleQuickNoteSubmit}
                    className="space-y-2.5 rounded-2xl border-2 border-cocoa/25 bg-[#f7efe6] p-3.5"
                  >
                    <div className="grid gap-2 sm:grid-cols-2">
                      <input
                        className="cozy-input text-xs"
                        placeholder="Note title..."
                        value={quickNoteTitle}
                        onChange={(e) => setQuickNoteTitle(e.target.value)}
                      />
                      <input
                        className="cozy-input text-xs"
                        placeholder="Tags (comma separated, e.g. enem, historia)..."
                        value={quickNoteTags}
                        onChange={(e) => setQuickNoteTags(e.target.value)}
                      />
                    </div>
                    <textarea
                      rows={5}
                      className="w-full rounded-2xl border-2 border-cocoa/35 bg-cream-50 px-3.5 py-2.5 text-xs text-cocoa-800 outline-none focus:border-leaf"
                      placeholder="Write your study note here in a spacious box..."
                      value={quickNoteBody}
                      onChange={(e) => setQuickNoteBody(e.target.value)}
                      required
                    />
                    <div className="flex justify-end">
                      <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                        <Plus size={14} /> Save note
                      </button>
                    </div>
                  </form>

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
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setNoteModal(note)}
                                    className="text-xs text-cocoa-300 hover:text-cocoa-800"
                                  >
                                    Edit
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => notesCol.remove(note.id)}
                                    aria-label="Delete note"
                                    className="text-cocoa-300 hover:text-berry"
                                  >
                                    <Trash2 size={12} />
                                  </button>
                                </div>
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

                              <p className="mt-2 line-clamp-4 whitespace-pre-line text-xs text-cocoa">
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
      )}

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
            courseModal === "new"
              ? undefined
              : async () => {
                  await coursesCol.remove(courseModal.id);
                  if (selectedCourseId === courseModal.id) setSelectedCourseId("all");
                }
          }
        />
      )}

      {/* Assignment Modal */}
      {assignmentModal && (
        <AssignmentModal
          courses={activeCourses}
          defaultCourseId={defaultCourseId}
          item={assignmentModal === "new" ? null : assignmentModal}
          onClose={() => setAssignmentModal(null)}
          onSave={async (data, inlineCourseName) => {
            const cid = await ensureCourseId(data.courseId, inlineCourseName);
            const cObj = courseMap.get(cid);
            const payload = {
              ...data,
              courseId: cid,
              courseName: cObj?.title ?? inlineCourseName ?? "",
            };
            if (assignmentModal === "new") await assignmentsCol.add(payload);
            else await assignmentsCol.update(assignmentModal.id, payload);
          }}
          onDelete={
            assignmentModal === "new"
              ? undefined
              : async () => {
                  await assignmentsCol.remove(assignmentModal.id);
                }
          }
        />
      )}

      {/* Exam Modal */}
      {examModal && (
        <ExamModal
          courses={activeCourses}
          defaultCourseId={defaultCourseId}
          item={examModal === "new" ? null : examModal}
          onClose={() => setExamModal(null)}
          onSave={async (data, inlineCourseName) => {
            const cid = await ensureCourseId(data.courseId, inlineCourseName);
            const cObj = courseMap.get(cid);
            const payload = {
              ...data,
              courseId: cid,
              courseName: cObj?.title ?? inlineCourseName ?? "",
            };
            if (examModal === "new") await examsCol.add(payload);
            else await examsCol.update(examModal.id, payload);
          }}
          onDelete={
            examModal === "new"
              ? undefined
              : async () => {
                  await examsCol.remove(examModal.id);
                }
          }
        />
      )}

      {/* Note Modal (square textarea) */}
      {noteModal && (
        <NoteModal
          courses={activeCourses}
          defaultCourseId={defaultCourseId}
          item={noteModal === "new" ? null : noteModal}
          onClose={() => setNoteModal(null)}
          onSave={async (data, inlineCourseName) => {
            const cid = await ensureCourseId(data.courseId, inlineCourseName);
            const cObj = courseMap.get(cid);
            const payload = {
              ...data,
              courseId: cid,
              courseName: cObj?.title ?? inlineCourseName ?? "",
              updatedAt: Timestamp.now(),
            };
            if (noteModal === "new") {
              await notesCol.add({ ...payload, createdAt: Timestamp.now() });
            } else {
              await notesCol.update(noteModal.id, payload);
            }
          }}
          onDelete={
            noteModal === "new"
              ? undefined
              : async () => {
                  await notesCol.remove(noteModal.id);
                }
          }
        />
      )}
    </div>
  );
}

/* ==================== MODALS ==================== */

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

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onSave({
      title: title.trim(),
      code: code.trim(),
      teacher: teacher.trim(),
      emoji: emoji.trim() || "📘",
      color,
      archived: course?.archived ?? false,
      createdAt: course?.createdAt ?? Timestamp.now(),
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-800/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cozy-card w-full max-w-md overflow-hidden"
      >
        <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
          <h3 className="font-display text-sm">{course ? "Edit course" : "New course"}</h3>
          <button type="button" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3 bg-[#f7efe6] p-4">
          <div className="flex gap-2">
            <input
              className="cozy-input w-16 text-center text-base"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value)}
            />
            <input
              className="cozy-input flex-1 text-xs"
              placeholder="Course title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              required
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              className="cozy-input text-xs"
              placeholder="Code (optional)..."
              value={code}
              onChange={(e) => setCode(e.target.value)}
            />
            <input
              className="cozy-input text-xs"
              placeholder="Teacher (optional)..."
              value={teacher}
              onChange={(e) => setTeacher(e.target.value)}
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {COURSE_COLORS.map((c) => (
              <button
                key={c.hex}
                type="button"
                onClick={() => setColor(c.hex)}
                style={{ backgroundColor: c.hex }}
                className={`h-7 w-7 rounded-full border-2 ${
                  color === c.hex ? "scale-110 border-cocoa-800" : "border-cocoa/25"
                }`}
                title={c.name}
              />
            ))}
          </div>
          <div className="flex items-center justify-between pt-1">
            {onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  await onDelete();
                  onClose();
                }}
                className="text-xs text-berry underline"
              >
                Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-cocoa/25 bg-[#fdf3f6] px-3 py-1 font-display text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function AssignmentModal({
  courses,
  defaultCourseId,
  item,
  onClose,
  onSave,
  onDelete,
}: {
  courses: WithId<Course>[];
  defaultCourseId: string;
  item: WithId<Assignment> | null;
  onClose: () => void;
  onSave: (data: Assignment, inlineCourseName?: string) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [courseId, setCourseId] = useState(item?.courseId ?? defaultCourseId);
  const [inlineCourse, setInlineCourse] = useState("");
  const [title, setTitle] = useState(item?.title ?? "");
  const [status, setStatus] = useState<AssignmentStatus>(item?.status ?? "todo");
  const [dueDate, setDueDate] = useState(toDateInput(item?.dueDate));
  const [score, setScore] = useState(item?.score != null ? String(item.score) : "");
  const [maxScore, setMaxScore] = useState(item?.maxScore != null ? String(item.maxScore) : "");
  const [notes, setNotes] = useState(item?.notes ?? "");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    await onSave(
      {
        courseId,
        title: title.trim(),
        status,
        dueDate: fromDateInput(dueDate),
        score: score.trim() === "" ? null : Number(score),
        maxScore: maxScore.trim() === "" ? null : Number(maxScore),
        notes: notes.trim(),
        createdAt: item?.createdAt ?? Timestamp.now(),
      },
      inlineCourse
    );
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-800/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cozy-card w-full max-w-md overflow-hidden"
      >
        <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
          <h3 className="font-display text-sm">
            {item ? "Edit assignment" : "New assignment"}
          </h3>
          <button type="button" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3 bg-[#f7efe6] p-4">
          {courses.length > 0 ? (
            <select
              className="cozy-input text-xs"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.title}
                </option>
              ))}
            </select>
          ) : (
            <input
              className="cozy-input text-xs"
              placeholder="Course name..."
              value={inlineCourse}
              onChange={(e) => setInlineCourse(e.target.value)}
            />
          )}
          <input
            className="cozy-input text-xs"
            placeholder="Assignment title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <select
              className="cozy-input text-xs"
              value={status}
              onChange={(e) => setStatus(e.target.value as AssignmentStatus)}
            >
              <option value="todo">To do</option>
              <option value="in-progress">In progress</option>
              <option value="done">Done</option>
            </select>
            <input
              type="date"
              className="cozy-input text-xs"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="number"
              step="0.1"
              className="cozy-input text-xs"
              placeholder="Score (optional)"
              value={score}
              onChange={(e) => setScore(e.target.value)}
            />
            <input
              type="number"
              step="0.1"
              className="cozy-input text-xs"
              placeholder="Max score (optional)"
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
            />
          </div>
          <textarea
            rows={3}
            className="w-full rounded-2xl border-2 border-cocoa/35 bg-cream-50 px-3.5 py-2 text-xs text-cocoa-800 outline-none focus:border-leaf"
            placeholder="Notes..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
          <div className="flex items-center justify-between pt-1">
            {onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  await onDelete();
                  onClose();
                }}
                className="text-xs text-berry underline"
              >
                Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-cocoa/25 bg-[#fdf3f6] px-3 py-1 font-display text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function ExamModal({
  courses,
  defaultCourseId,
  item,
  onClose,
  onSave,
  onDelete,
}: {
  courses: WithId<Course>[];
  defaultCourseId: string;
  item: WithId<Exam> | null;
  onClose: () => void;
  onSave: (data: Exam, inlineCourseName?: string) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [courseId, setCourseId] = useState(item?.courseId ?? defaultCourseId);
  const [inlineCourse, setInlineCourse] = useState("");
  const [title, setTitle] = useState(item?.title ?? "");
  const [examDate, setExamDate] = useState(
    toDateInput(item?.examDate) || format(new Date(), "yyyy-MM-dd")
  );
  const [location, setLocation] = useState(item?.location ?? "");
  const [topics, setTopics] = useState(item?.topics ?? "");
  const [score, setScore] = useState(item?.score != null ? String(item.score) : "");
  const [maxScore, setMaxScore] = useState(item?.maxScore != null ? String(item.maxScore) : "");

  async function submit(e: FormEvent) {
    e.preventDefault();
    const ts = fromDateInput(examDate);
    if (!title.trim() || !ts) return;
    await onSave(
      {
        courseId,
        title: title.trim(),
        examDate: ts,
        location: location.trim(),
        topics: topics.trim(),
        score: score.trim() === "" ? null : Number(score),
        maxScore: maxScore.trim() === "" ? null : Number(maxScore),
        createdAt: item?.createdAt ?? Timestamp.now(),
      },
      inlineCourse
    );
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-800/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cozy-card w-full max-w-md overflow-hidden"
      >
        <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
          <h3 className="font-display text-sm">{item ? "Edit exam" : "New exam"}</h3>
          <button type="button" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3 bg-[#f7efe6] p-4">
          {courses.length > 0 ? (
            <select
              className="cozy-input text-xs"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.title}
                </option>
              ))}
            </select>
          ) : (
            <input
              className="cozy-input text-xs"
              placeholder="Course name..."
              value={inlineCourse}
              onChange={(e) => setInlineCourse(e.target.value)}
            />
          )}
          <input
            className="cozy-input text-xs"
            placeholder="Exam title..."
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="date"
              className="cozy-input text-xs"
              value={examDate}
              onChange={(e) => setExamDate(e.target.value)}
              required
            />
            <input
              className="cozy-input text-xs"
              placeholder="Location (optional)..."
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              type="number"
              step="0.1"
              className="cozy-input text-xs"
              placeholder="Score (optional)"
              value={score}
              onChange={(e) => setScore(e.target.value)}
            />
            <input
              type="number"
              step="0.1"
              className="cozy-input text-xs"
              placeholder="Max score (optional)"
              value={maxScore}
              onChange={(e) => setMaxScore(e.target.value)}
            />
          </div>
          <textarea
            rows={3}
            className="w-full rounded-2xl border-2 border-cocoa/35 bg-cream-50 px-3.5 py-2 text-xs text-cocoa-800 outline-none focus:border-leaf"
            placeholder="Topics..."
            value={topics}
            onChange={(e) => setTopics(e.target.value)}
          />
          <div className="flex items-center justify-between pt-1">
            {onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  await onDelete();
                  onClose();
                }}
                className="text-xs text-berry underline"
              >
                Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-cocoa/25 bg-[#fdf3f6] px-3 py-1 font-display text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
                Save
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

function NoteModal({
  courses,
  defaultCourseId,
  item,
  onClose,
  onSave,
  onDelete,
}: {
  courses: WithId<Course>[];
  defaultCourseId: string;
  item: WithId<StudyNote> | null;
  onClose: () => void;
  onSave: (data: StudyNote, inlineCourseName?: string) => Promise<void>;
  onDelete?: () => Promise<void>;
}) {
  const [courseId, setCourseId] = useState(item?.courseId ?? defaultCourseId);
  const [inlineCourse, setInlineCourse] = useState("");
  const [title, setTitle] = useState(item?.title ?? "");
  const [tagsText, setTagsText] = useState((item?.tags ?? []).join(", "));
  const [content, setContent] = useState(item?.content ?? "");

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!content.trim()) return;
    const tags = tagsText
      .split(",")
      .map((t) => t.trim().replace(/^#/, ""))
      .filter(Boolean);
    await onSave(
      {
        courseId,
        title: title.trim() || "Study note",
        content: content.trim(),
        tags,
      },
      inlineCourse
    );
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-800/40 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="cozy-card w-full max-w-lg overflow-hidden"
      >
        <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
          <h3 className="font-display text-sm">
            {item ? "Edit study note" : "New study note"}
          </h3>
          <button type="button" onClick={onClose}>
            <X size={18} />
          </button>
        </div>
        <form onSubmit={submit} className="space-y-3 bg-[#f7efe6] p-4">
          {courses.length > 0 ? (
            <select
              className="cozy-input text-xs"
              value={courseId}
              onChange={(e) => setCourseId(e.target.value)}
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.emoji} {c.title}
                </option>
              ))}
            </select>
          ) : (
            <input
              className="cozy-input text-xs"
              placeholder="Course name..."
              value={inlineCourse}
              onChange={(e) => setInlineCourse(e.target.value)}
            />
          )}
          <div className="grid gap-2 sm:grid-cols-2">
            <input
              className="cozy-input text-xs"
              placeholder="Note title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
            <input
              className="cozy-input text-xs"
              placeholder="Tags (comma separated)..."
              value={tagsText}
              onChange={(e) => setTagsText(e.target.value)}
            />
          </div>
          <textarea
            rows={6}
            className="w-full rounded-2xl border-2 border-cocoa/35 bg-cream-50 px-3.5 py-2.5 text-xs text-cocoa-800 outline-none focus:border-leaf"
            placeholder="Write your study note here..."
            value={content}
            onChange={(e) => setContent(e.target.value)}
            required
          />
          <div className="flex items-center justify-between pt-1">
            {onDelete ? (
              <button
                type="button"
                onClick={async () => {
                  await onDelete();
                  onClose();
                }}
                className="text-xs text-berry underline"
              >
                Delete
              </button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-cocoa/25 bg-[#fdf3f6] px-3 py-1 font-display text-xs"
              >
                Cancel
              </button>
              <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
                Save note
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}