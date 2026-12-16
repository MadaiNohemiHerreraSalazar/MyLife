import { useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Timestamp } from "firebase/firestore";
import { addDays, format } from "date-fns";
import {
  ArrowLeft,
  BookOpen,
  CalendarPlus,
  CheckSquare,
  DollarSign,
  Droplets,
  Dumbbell,
  Gift,
  Heart,
  Image as ImageIcon,
  LayoutGrid,
  Plus,
  Quote,
  Sparkles,
  Square,
  Star,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import { useCollection } from "../lib/useCollection";
import type { CalEvent, WithId } from "../types";

interface PhotoMemory {
  title: string;
  caption?: string;
  imageUrl: string;
  postToHome?: boolean;
  createdAtLabel: string;
  createdAt?: Timestamp;
}

interface ExerciseItem {
  name: string;
  sets: string;
  reps: string;
  weight: string;
}

interface WorkoutRoutine {
  name: string;
  focusDayOrGroup: string;
  exercises: ExerciseItem[];
  defaultTime: string;
  durationMins: number;
}

interface SelfCareChecklistItem {
  id: string;
  label: string;
  done: boolean;
}

interface SelfCareRoutine {
  title: string;
  cadence: "morning" | "night" | "weekly";
  items: SelfCareChecklistItem[];
  syncTime: string;
  repeatDays: number[];
}

interface DiaryEntry {
  dateStr: string;
  mood: string;
  title: string;
  body: string;
  tags?: string[];
  coverImage?: string;
}

interface FinanceItem {
  type: "income" | "expense";
  title: string;
  category: string;
  amount: number;
  monthKey: string;
}

interface MediaItem {
  mediaType: "movie" | "book";
  title: string;
  status: "wishlist" | "completed";
  rating: number;
  review?: string;
}

interface WishItem {
  title: string;
  url?: string;
  estimatedPrice: number;
  priority: "low" | "medium" | "high";
  bought?: boolean;
}

interface QuickNoteItem {
  text: string;
  color: string;
}

interface CycleRecord {
  lastStartDateStr: string;
  cycleLengthDays: number;
  periodLengthDays: number;
}

type ModuleId =
  | "overview"
  | "diary"
  | "board"
  | "workouts"
  | "selfcare"
  | "expenses"
  | "media"
  | "wishlist"
  | "notes"
  | "period";

const LITERARY_QUOTES = [
  {
    text: "It's so much nicer to think about a lovely adventure than to know it's all over.",
    source: "Anne of Green Gables — L.M. Montgomery",
  },
  {
    text: "Tomorrow is always fresh, with no mistakes in it yet.",
    source: "Anne of Green Gables — L.M. Montgomery",
  },
  {
    text: "Some day you will be old enough to start reading fairy tales again.",
    source: "The Chronicles of Narnia — C.S. Lewis",
  },
];

const MOODS = ["🌷 Cozy", "☀️ Sunny", "🌿 Calm", "✨ Dreamy", "🌙 Sleepy"];
const POSTIT_COLORS = ["#fdf3f6", "#f7efe6", "#f7dbe4", "#f3e8dc"];

function parseStartTimeToDate(baseDay: Date, hhmm: string): Date {
  const [hh, mm] = (hhmm || "08:00").split(":").map(Number);
  return new Date(
    baseDay.getFullYear(),
    baseDay.getMonth(),
    baseDay.getDate(),
    Number.isFinite(hh) ? hh : 8,
    Number.isFinite(mm) ? mm : 0,
    0
  );
}

export default function Personal() {
  const photosCol = useCollection<PhotoMemory>("personalPhotos");
  const workoutsCol = useCollection<WorkoutRoutine>("workoutRoutines");
  const selfCareCol = useCollection<SelfCareRoutine>("selfCareRoutines");
  const diaryCol = useCollection<DiaryEntry>("diaryEntries");
  const financeCol = useCollection<FinanceItem>("personalFinances");
  const mediaCol = useCollection<MediaItem>("moviesAndBooks");
  const wishCol = useCollection<WishItem>("wishListItems");
  const notesCol = useCollection<QuickNoteItem>("quickNotes");
  const cycleCol = useCollection<CycleRecord>("cycleRecords");
  const calendarCol = useCollection<CalEvent>("calendarEvents");

  const [activeModule, setActiveModule] = useState<ModuleId>("overview");
  const [quoteIdx, setQuoteIdx] = useState(0);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  // Diary dedicated sub-page state
  const [diaryEditorOpen, setDiaryEditorOpen] = useState(false);
  const [selectedDiaryEntry, setSelectedDiaryEntry] = useState<WithId<DiaryEntry> | null>(null);
  const [diaryDate, setDiaryDate] = useState(format(new Date(), "yyyy-MM-dd"));
  const [diaryMood, setDiaryMood] = useState(MOODS[0]);
  const [diaryTitle, setDiaryTitle] = useState("");
  const [diaryTagsText, setDiaryTagsText] = useState("");
  const [diaryCover, setDiaryCover] = useState("");
  const [diaryBody, setDiaryBody] = useState("");

  // Photo Board state
  const [showAddPhoto, setShowAddPhoto] = useState(false);
  const [photoTitle, setPhotoTitle] = useState("");
  const [photoCaption, setPhotoCaption] = useState("");
  const [photoUrl, setPhotoUrl] = useState("");
  const [postToHome, setPostToHome] = useState(true);

  // Workout state
  const [showAddWorkout, setShowAddWorkout] = useState(false);
  const [woName, setWoName] = useState("");
  const [woFocus, setWoFocus] = useState("Monday · Upper Body");
  const [woExName, setWoExName] = useState("");
  const [woSets, setWoSets] = useState("3");
  const [woReps, setWoReps] = useState("12");
  const [woWeight, setWoWeight] = useState("10kg");
  const [woTime, setWoTime] = useState("18:00");
  const [woDuration, setWoDuration] = useState("60");
  const [scheduleDateStr, setScheduleDateStr] = useState(format(new Date(), "yyyy-MM-dd"));

  // Self-care state
  const [scTitle, setScTitle] = useState("");
  const [scCadence, setScCadence] = useState<"morning" | "night" | "weekly">("night");
  const [scStepsText, setScStepsText] = useState("Cleanser, Toner, Moisturizer, Lip balm");
  const [scTime, setScTime] = useState("21:30");

  // Finance state
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));
  const [finType, setFinType] = useState<"income" | "expense">("expense");
  const [finTitle, setFinTitle] = useState("");
  const [finCategory, setFinCategory] = useState("Food & Coffee");
  const [finAmount, setFinAmount] = useState("");

  // Media state
  const [mediaFilterTab, setMediaFilterTab] = useState<"wishlist" | "completed">("wishlist");
  const [mediaType, setMediaType] = useState<"movie" | "book">("book");
  const [mediaTitle, setMediaTitle] = useState("");
  const [mediaStatus, setMediaStatus] = useState<"wishlist" | "completed">("wishlist");
  const [mediaRating, setMediaRating] = useState(5);
  const [mediaReview, setMediaReview] = useState("");

  // Wish List state
  const [wishTitle, setWishTitle] = useState("");
  const [wishUrl, setWishUrl] = useState("");
  const [wishPrice, setWishPrice] = useState("");
  const [wishPriority, setWishPriority] = useState<"low" | "medium" | "high">("medium");

  // Quick Notes state
  const [noteText, setNoteText] = useState("");
  const [noteColor, setNoteColor] = useState(POSTIT_COLORS[0]);

  // Period calculator state
  const latestCycle = cycleCol.items[0];
  const [lastStartStr, setLastStartStr] = useState(
    latestCycle?.lastStartDateStr || format(new Date(), "yyyy-MM-dd")
  );
  const [cycleLen, setCycleLen] = useState(String(latestCycle?.cycleLengthDays ?? 28));
  const [periodLen, setPeriodLen] = useState(String(latestCycle?.periodLengthDays ?? 5));

  function notify(msg: string) {
    setToastMsg(msg);
    setTimeout(() => {
      setToastMsg((prev) => (prev === msg ? null : prev));
    }, 3000);
  }

  function openNewDiaryModal() {
    setSelectedDiaryEntry(null);
    setDiaryDate(format(new Date(), "yyyy-MM-dd"));
    setDiaryMood(MOODS[0]);
    setDiaryTitle("");
    setDiaryTagsText("");
    setDiaryCover("");
    setDiaryBody("");
    setDiaryEditorOpen(true);
  }

  function handleDiaryCoverUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setDiaryCover(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveDiary(e: FormEvent) {
    e.preventDefault();
    if (!diaryBody.trim()) return;
    const parsedTags = diaryTagsText
      .split(",")
      .map((t) => t.trim().replace(/^#/, ""))
      .filter(Boolean);

    await diaryCol.add({
      dateStr: diaryDate,
      mood: diaryMood,
      title: diaryTitle.trim() || format(new Date(`${diaryDate}T12:00:00`), "MMMM d, yyyy"),
      body: diaryBody.trim(),
      tags: parsedTags,
      coverImage: diaryCover.trim(),
    });
    setDiaryEditorOpen(false);
    notify("Diary entry saved");
  }

  function handlePhotoUpload(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") setPhotoUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleAddPhoto(e: FormEvent) {
    e.preventDefault();
    if (!photoUrl.trim()) return;
    const now = new Date();
    await photosCol.add({
      title: photoTitle.trim() || "Sweet memory",
      caption: photoCaption.trim(),
      imageUrl: photoUrl.trim(),
      postToHome,
      createdAtLabel: format(now, "MMM d, yyyy · h:mm a"),
      createdAt: Timestamp.fromDate(now),
    });
    setPhotoTitle("");
    setPhotoCaption("");
    setPhotoUrl("");
    setShowAddPhoto(false);
    notify(postToHome ? "Photo pinned & posted to Home" : "Photo pinned");
  }

  async function handleAddWorkout(e: FormEvent) {
    e.preventDefault();
    if (!woName.trim() || !woExName.trim()) return;
    await workoutsCol.add({
      name: woName.trim(),
      focusDayOrGroup: woFocus.trim() || "General",
      exercises: [
        {
          name: woExName.trim(),
          sets: woSets.trim() || "3",
          reps: woReps.trim() || "10",
          weight: woWeight.trim() || "–",
        },
      ],
      defaultTime: woTime || "18:00",
      durationMins: Math.max(15, Number(woDuration) || 60),
    });
    setWoName("");
    setWoExName("");
    setShowAddWorkout(false);
    notify("Workout routine saved");
  }

  async function pushWorkoutToCalendar(routine: WithId<WorkoutRoutine>) {
    const [y, m, d] = scheduleDateStr.split("-").map(Number);
    const targetDay = y && m && d ? new Date(y, m - 1, d) : new Date();
    const startDt = parseStartTimeToDate(targetDay, routine.defaultTime);
    const endDt = new Date(startDt.getTime() + (routine.durationMins || 60) * 60 * 1000);
    await calendarCol.add({
      title: `💪 ${routine.name}`,
      start: Timestamp.fromDate(startDt),
      end: Timestamp.fromDate(endDt),
      allDay: false,
      color: "#f7dbe4",
      source: "manual" as CalEvent["source"],
      notes: `${routine.focusDayOrGroup}: ${routine.exercises
        .map((x) => `${x.name} (${x.sets}x${x.reps} @ ${x.weight})`)
        .join(", ")}`,
      ref: null,
      rrule: null,
    });
    notify(`Scheduled "${routine.name}" in Calendar`);
  }

  async function handleAddSelfCare(e: FormEvent) {
    e.preventDefault();
    if (!scTitle.trim()) return;
    const parsedSteps = scStepsText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean)
      .map((label, idx) => ({ id: `${Date.now()}-${idx}`, label, done: false }));
    const defaultRepeat =
      scCadence === "morning" || scCadence === "night" ? [0, 1, 2, 3, 4, 5, 6] : [0, 3];

    await selfCareCol.add({
      title: scTitle.trim(),
      cadence: scCadence,
      items:
        parsedSteps.length > 0
          ? parsedSteps
          : [{ id: `${Date.now()}-0`, label: "Mindful pause", done: false }],
      syncTime: scTime || "21:00",
      repeatDays: defaultRepeat,
    });
    setScTitle("");
    notify("Self-care routine created");
  }

  async function toggleSelfCareItem(routine: WithId<SelfCareRoutine>, itemId: string) {
    const updated = routine.items.map((it) =>
      it.id === itemId ? { ...it, done: !it.done } : it
    );
    await selfCareCol.update(routine.id, { items: updated });
  }

  async function syncSelfCareToCalendar(routine: WithId<SelfCareRoutine>) {
    const now = new Date();
    const startDt = parseStartTimeToDate(now, routine.syncTime);
    const endDt = new Date(startDt.getTime() + 30 * 60 * 1000);
    await calendarCol.add({
      title: `🌸 ${routine.title}`,
      start: Timestamp.fromDate(startDt),
      end: Timestamp.fromDate(endDt),
      allDay: false,
      color: "#fdf3f6",
      source: "manual" as CalEvent["source"],
      repeatDays: routine.repeatDays,
      notes: `Self-care (${routine.cadence}): ${routine.items.map((i) => i.label).join(", ")}`,
      ref: null,
      rrule: null,
    });
    notify(`Synced "${routine.title}" as recurring block in Calendar`);
  }

  async function handleAddFinance(e: FormEvent) {
    e.preventDefault();
    const val = Number(finAmount);
    if (!finTitle.trim() || Number.isNaN(val) || val <= 0) return;
    await financeCol.add({
      type: finType,
      title: finTitle.trim(),
      category: finCategory.trim() || "General",
      amount: val,
      monthKey: selectedMonth,
    });
    setFinTitle("");
    setFinAmount("");
    notify("Entry added");
  }

  const monthFinances = useMemo(
    () => financeCol.items.filter((f) => f.monthKey === selectedMonth),
    [financeCol.items, selectedMonth]
  );
  const monthIncome = useMemo(
    () => monthFinances.filter((f) => f.type === "income").reduce((acc, f) => acc + f.amount, 0),
    [monthFinances]
  );
  const monthExpense = useMemo(
    () => monthFinances.filter((f) => f.type === "expense").reduce((acc, f) => acc + f.amount, 0),
    [monthFinances]
  );
  const monthBalance = monthIncome - monthExpense;

  async function handleAddMedia(e: FormEvent) {
    e.preventDefault();
    if (!mediaTitle.trim()) return;
    await mediaCol.add({
      mediaType,
      title: mediaTitle.trim(),
      status: mediaStatus,
      rating: mediaRating,
      review: mediaReview.trim(),
    });
    setMediaTitle("");
    setMediaReview("");
    notify("Added to Movies & Books");
  }

  const filteredMedia = useMemo(
    () => mediaCol.items.filter((m) => m.status === mediaFilterTab),
    [mediaCol.items, mediaFilterTab]
  );

  async function handleAddWish(e: FormEvent) {
    e.preventDefault();
    if (!wishTitle.trim()) return;
    await wishCol.add({
      title: wishTitle.trim(),
      url: wishUrl.trim(),
      estimatedPrice: Number(wishPrice) || 0,
      priority: wishPriority,
      bought: false,
    });
    setWishTitle("");
    setWishUrl("");
    setWishPrice("");
    notify("Added to Wish List");
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    await notesCol.add({ text: noteText.trim(), color: noteColor });
    setNoteText("");
    notify("Note pinned");
  }

  async function handleSaveCycle(e: FormEvent) {
    e.preventDefault();
    const len = Math.max(20, Number(cycleLen) || 28);
    const pLen = Math.max(1, Number(periodLen) || 5);
    if (latestCycle) {
      await cycleCol.update(latestCycle.id, {
        lastStartDateStr: lastStartStr,
        cycleLengthDays: len,
        periodLengthDays: pLen,
      });
    } else {
      await cycleCol.add({
        lastStartDateStr: lastStartStr,
        cycleLengthDays: len,
        periodLengthDays: pLen,
      });
    }
    notify("Cycle updated");
  }

  const cycleSummary = useMemo(() => {
    const startBase = latestCycle?.lastStartDateStr || lastStartStr;
    const cLen = latestCycle?.cycleLengthDays ?? (Number(cycleLen) || 28);
    const pLen = latestCycle?.periodLengthDays ?? (Number(periodLen) || 5);
    const startDt = new Date(`${startBase}T12:00:00`);
    if (Number.isNaN(startDt.getTime())) return null;
    const nextStart = addDays(startDt, cLen);
    const nextEnd = addDays(nextStart, pLen - 1);
    const ovulationEst = addDays(nextStart, -14);
    return {
      nextStartLabel: format(nextStart, "MMM d, yyyy"),
      nextEndLabel: format(nextEnd, "MMM d"),
      ovulationLabel: format(ovulationEst, "MMM d"),
    };
  }, [latestCycle, lastStartStr, cycleLen, periodLen]);

  const activeQuote = LITERARY_QUOTES[quoteIdx % LITERARY_QUOTES.length];

  const cardSurface =
    "overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy";
  const beigeBox = "rounded-2xl border border-cocoa/20 bg-[#f7efe6] p-3.5 text-cocoa-800";
  const pillBtn =
    "inline-flex items-center gap-1.5 rounded-full border border-cocoa/30 bg-[#f7efe6] px-3 py-1 font-display text-xs text-cocoa-800 transition hover:bg-[#f7dbe4]";

  const navItems: { id: ModuleId; label: string; count?: number }[] = [
    { id: "overview", label: "Hub" },
    { id: "diary", label: "Digital Diary", count: diaryCol.items.length },
    { id: "board", label: "Board", count: photosCol.items.length },
    { id: "workouts", label: "Workouts", count: workoutsCol.items.length },
    { id: "selfcare", label: "Self-Care", count: selfCareCol.items.length },
    { id: "expenses", label: "Expenses", count: monthFinances.length },
    { id: "media", label: "Movies & Books", count: mediaCol.items.length },
    { id: "wishlist", label: "Wish List", count: wishCol.items.length },
    { id: "notes", label: "Quick Notes", count: notesCol.items.length },
    { id: "period", label: "Period" },
  ];

  return (
    <div className="space-y-4">
      <header className="rounded-3xl border-2 border-cocoa/35 bg-[#f7efe6] px-5 py-4 shadow-cozy">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cocoa/25 bg-[#f7dbe4] px-3 py-0.5 font-display text-xs text-cocoa-800">
              <Quote size={12} /> Personal space
            </div>
            <p className="font-display text-base italic text-cocoa-800 sm:text-lg">
              &ldquo;{activeQuote.text}&rdquo;
            </p>
            <p className="text-xs text-cocoa-300">— {activeQuote.source}</p>
          </div>

          <button type="button" onClick={() => setQuoteIdx((i) => i + 1)} className={pillBtn}>
            <Sparkles size={13} /> Next quote
          </button>
        </div>

        {toastMsg && (
          <div className="mt-3 rounded-2xl border border-cocoa/25 bg-[#fdf3f6] px-3.5 py-1.5 font-display text-xs text-cocoa-800">
            {toastMsg}
          </div>
        )}
      </header>

      <nav className="flex flex-wrap items-center gap-1.5">
        {navItems.map((item) => {
          const active = activeModule === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveModule(item.id)}
              className={`rounded-full border px-3.5 py-1.5 font-display text-xs transition ${
                active
                  ? "border-cocoa-800 bg-[#f2c6d4] text-cocoa-800 shadow-cozy"
                  : "border-cocoa/25 bg-[#f7efe6] text-cocoa hover:bg-[#fdf3f6]"
              }`}
            >
              {item.label}
              {typeof item.count === "number" && (
                <span className="ml-1.5 opacity-70">({item.count})</span>
              )}
            </button>
          );
        })}
      </nav>

      {activeModule === "overview" && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <button
            type="button"
            onClick={() => setActiveModule("diary")}
            className={`${cardSurface} text-left transition hover:-translate-y-0.5`}
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-xs text-cocoa-800">
              <span>Digital Diary</span>
              <span>{diaryCol.items.length} entries</span>
            </div>
            <div className="p-4">
              <p className="font-display text-sm text-cocoa-800">Open gallery journal</p>
              <p className="mt-1 text-xs text-cocoa-300">
                Date-based reflections, moods, tags &amp; photo cards.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("board")}
            className={`${cardSurface} text-left transition hover:-translate-y-0.5`}
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-xs text-cocoa-800">
              <span>Board</span>
              <span>{photosCol.items.length} photos</span>
            </div>
            <div className="p-4">
              <p className="font-display text-sm text-cocoa-800">Photo &amp; memory gallery</p>
              <p className="mt-1 text-xs text-cocoa-300">
                Pin memories and post favorites to Home.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("workouts")}
            className={`${cardSurface} text-left transition hover:-translate-y-0.5`}
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-xs text-cocoa-800">
              <span>Workout routines</span>
              <span>{workoutsCol.items.length} routines</span>
            </div>
            <div className="p-4">
              <p className="font-display text-sm text-cocoa-800">Training &amp; calendar push</p>
              <p className="mt-1 text-xs text-cocoa-300">
                Sets, reps &amp; weights with direct calendar scheduling.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("selfcare")}
            className={`${cardSurface} text-left transition hover:-translate-y-0.5`}
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-xs text-cocoa-800">
              <span>Self-care routines</span>
              <span>{selfCareCol.items.length} checklists</span>
            </div>
            <div className="p-4">
              <p className="font-display text-sm text-cocoa-800">Morning, night &amp; weekly</p>
              <p className="mt-1 text-xs text-cocoa-300">
                Skincare &amp; wellness checklists synced to your calendar.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("expenses")}
            className={`${cardSurface} text-left transition hover:-translate-y-0.5`}
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-xs text-cocoa-800">
              <span>Expense calculator</span>
              <span>${monthBalance.toFixed(2)}</span>
            </div>
            <div className="p-4">
              <p className="font-display text-sm text-cocoa-800">Monthly balance</p>
              <p className="mt-1 text-xs text-cocoa-300">
                Income +${monthIncome.toFixed(2)} · Spent -${monthExpense.toFixed(2)}.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("media")}
            className={`${cardSurface} text-left transition hover:-translate-y-0.5`}
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-xs text-cocoa-800">
              <span>Movies &amp; books</span>
              <span>{mediaCol.items.length} items</span>
            </div>
            <div className="p-4">
              <p className="font-display text-sm text-cocoa-800">Watchlist, reading &amp; reviews</p>
              <p className="mt-1 text-xs text-cocoa-300">
                1–5 star ratings and personal notes.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("wishlist")}
            className={`${cardSurface} text-left transition hover:-translate-y-0.5`}
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-xs text-cocoa-800">
              <span>Wish list</span>
              <span>{wishCol.items.length} items</span>
            </div>
            <div className="p-4">
              <p className="font-display text-sm text-cocoa-800">Saved desires &amp; links</p>
              <p className="mt-1 text-xs text-cocoa-300">
                Estimated prices and priority levels.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("notes")}
            className={`${cardSurface} text-left transition hover:-translate-y-0.5`}
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-xs text-cocoa-800">
              <span>Quick notes</span>
              <span>{notesCol.items.length} notes</span>
            </div>
            <div className="p-4">
              <p className="font-display text-sm text-cocoa-800">Post-it scratchpad</p>
              <p className="mt-1 text-xs text-cocoa-300">
                Fast pastel notes for fleeting ideas.
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveModule("period")}
            className={`${cardSurface} text-left transition hover:-translate-y-0.5`}
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-xs text-cocoa-800">
              <span>Period calculator</span>
              <span>{cycleSummary?.nextStartLabel ?? "Set date"}</span>
            </div>
            <div className="p-4">
              <p className="font-display text-sm text-cocoa-800">Cycle tracker</p>
              <p className="mt-1 text-xs text-cocoa-300">
                Next period &amp; estimated ovulation window.
              </p>
            </div>
          </button>
        </div>
      )}

      {activeModule === "diary" && (
        <section className="overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#f7efe6] shadow-cozy">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-cocoa/20 bg-[#fdf3f6] px-5 py-2.5 text-xs">
            <div className="flex items-center gap-2 text-cocoa">
              <button
                type="button"
                onClick={() => setActiveModule("overview")}
                className="inline-flex items-center gap-1 font-display text-cocoa-800 hover:underline"
              >
                <ArrowLeft size={13} /> Personal
              </button>
              <span className="opacity-50">/</span>
              <span className="font-display text-cocoa-800">Digital Diary</span>
            </div>

            <button
              type="button"
              onClick={openNewDiaryModal}
              className="cozy-btn !px-3 !py-1 text-xs"
            >
              <Plus size={13} /> New
            </button>
          </div>

          <div
            className="h-28 w-full border-b border-cocoa/20"
            style={{
              background:
                "linear-gradient(120deg, #f7dbe4 0%, #f7efe6 55%, #fdf3f6 100%)",
            }}
          />

          <div className="space-y-5 p-5 sm:p-7">
            <div className="space-y-3 border-b border-cocoa/20 pb-5">
              <h1 className="font-display text-3xl text-cocoa-800 sm:text-4xl">
                Digital Diary
              </h1>
              <div className="flex flex-wrap items-center gap-6 text-xs text-cocoa-300">
                <div>
                  <span className="block text-[11px]">Mood</span>
                  <span className="font-display text-cocoa-800">{diaryMood}</span>
                </div>
                <div>
                  <span className="block text-[11px]">Entries</span>
                  <span className="font-display text-cocoa-800">{diaryCol.items.length}</span>
                </div>
                <div>
                  <span className="block text-[11px]">View</span>
                  <span className="inline-flex items-center gap-1 font-display text-cocoa-800">
                    <LayoutGrid size={12} /> Gallery view
                  </span>
                </div>
              </div>
            </div>

            {diaryCol.items.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-cocoa/30 bg-[#fdf3f6] p-8 text-center">
                <p className="font-display text-sm text-cocoa-800">Your Digital Diary is ready</p>
                <p className="mt-1 text-xs text-cocoa-300">
                  Click &ldquo;New&rdquo; to write your first entry with a mood, photo &amp; tags.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {diaryCol.items.map((entry) => (
                  <article
                    key={entry.id}
                    onClick={() => setSelectedDiaryEntry(entry)}
                    className="group cursor-pointer overflow-hidden rounded-2xl border border-cocoa/25 bg-[#fdf3f6] shadow-cozy transition hover:-translate-y-0.5"
                  >
                    <div className="flex h-36 items-center justify-center border-b border-cocoa/15 bg-[#f7efe6]">
                      {entry.coverImage ? (
                        <img
                          src={entry.coverImage}
                          alt={entry.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-3xl">{entry.mood.split(" ")[0]}</span>
                      )}
                    </div>
                    <div className="space-y-1.5 p-3.5">
                      <div className="flex items-center justify-between text-[11px] text-cocoa-300">
                        <span>{entry.dateStr}</span>
                        <span>{entry.mood}</span>
                      </div>
                      <h2 className="font-display text-sm text-cocoa-800">{entry.title}</h2>
                      <p className="line-clamp-2 text-xs text-cocoa">{entry.body}</p>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>
      )}

      {/* BOARD MODULE */}
      {activeModule === "board" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <ImageIcon size={15} /> Board · Photo &amp; memory gallery
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowAddPhoto((prev) => !prev)}
                className={pillBtn}
              >
                {showAddPhoto ? (
                  <>
                    <X size={13} /> Cancel
                  </>
                ) : (
                  <>
                    <Plus size={13} /> Add
                  </>
                )}
              </button>
              <button type="button" onClick={() => setActiveModule("overview")} className={pillBtn}>
                Back to hub
              </button>
            </div>
          </div>

          <div className="space-y-4 p-4">
            {showAddPhoto && (
              <form onSubmit={handleAddPhoto} className={`${beigeBox} space-y-2.5`}>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    className="cozy-input text-xs"
                    placeholder="Memory title..."
                    value={photoTitle}
                    onChange={(e) => setPhotoTitle(e.target.value)}
                  />
                  <input
                    className="cozy-input text-xs"
                    placeholder="Image URL or upload file..."
                    value={photoUrl}
                    onChange={(e) => setPhotoUrl(e.target.value)}
                    required
                  />
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    className="cozy-input flex-1 text-xs"
                    placeholder="Caption..."
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                  />
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-cocoa-800">
                    <input
                      type="checkbox"
                      checked={postToHome}
                      onChange={(e) => setPostToHome(e.target.checked)}
                      className="accent-[#c97490]"
                    />
                    <span>Post to Home</span>
                  </label>
                  <label className={pillBtn}>
                    <span>Upload</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handlePhotoUpload}
                      className="hidden"
                    />
                  </label>
                  <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                    <Plus size={14} /> Pin
                  </button>
                </div>
              </form>
            )}

            <div className="columns-1 gap-3 space-y-3 sm:columns-2 lg:columns-3">
              {photosCol.items.map((p) => (
                <article
                  key={p.id}
                  className="break-inside-avoid rounded-2xl border border-cocoa/20 bg-[#f7efe6] p-3"
                >
                  <img
                    src={p.imageUrl}
                    alt={p.title}
                    className="max-h-72 w-full rounded-xl object-cover"
                  />
                  <div className="mt-2 flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-xs text-cocoa-800">{p.title}</h3>
                      {p.caption && <p className="text-xs text-cocoa">{p.caption}</p>}
                      <p className="mt-0.5 text-[10px] text-cocoa-300">{p.createdAtLabel}</p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => photosCol.update(p.id, { postToHome: !p.postToHome })}
                        className={pillBtn}
                      >
                        {p.postToHome ? "On Home ✓" : "Post to Home"}
                      </button>
                      <button
                        type="button"
                        onClick={() => photosCol.remove(p.id)}
                        aria-label="Delete photo"
                        className="text-cocoa-300 hover:text-berry"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* WORKOUTS MODULE */}
      {activeModule === "workouts" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex flex-wrap items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <Dumbbell size={15} /> Workout routines
            </span>
            <div className="flex items-center gap-2">
              <input
                type="date"
                value={scheduleDateStr}
                onChange={(e) => setScheduleDateStr(e.target.value)}
                className="rounded-xl border border-cocoa/30 bg-[#f7efe6] px-2 py-0.5 text-[11px] text-cocoa-800"
              />
              <button
                type="button"
                onClick={() => setShowAddWorkout((prev) => !prev)}
                className={pillBtn}
              >
                {showAddWorkout ? (
                  <>
                    <X size={13} /> Cancel
                  </>
                ) : (
                  <>
                    <Plus size={13} /> Add
                  </>
                )}
              </button>
              <button type="button" onClick={() => setActiveModule("overview")} className={pillBtn}>
                Back to hub
              </button>
            </div>
          </div>
          <div className="space-y-4 p-4">
            {showAddWorkout && (
              <form onSubmit={handleAddWorkout} className={`${beigeBox} space-y-2.5`}>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    className="cozy-input text-xs"
                    placeholder="Routine name (e.g. Pilates & Core)"
                    value={woName}
                    onChange={(e) => setWoName(e.target.value)}
                    required
                  />
                  <input
                    className="cozy-input text-xs"
                    placeholder="Day or muscle group"
                    value={woFocus}
                    onChange={(e) => setWoFocus(e.target.value)}
                  />
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  <input
                    className="cozy-input col-span-2 text-xs"
                    placeholder="Exercise name..."
                    value={woExName}
                    onChange={(e) => setWoExName(e.target.value)}
                    required
                  />
                  <input
                    className="cozy-input text-xs"
                    placeholder="Sets"
                    value={woSets}
                    onChange={(e) => setWoSets(e.target.value)}
                  />
                  <input
                    className="cozy-input text-xs"
                    placeholder="Reps · Weight"
                    value={`${woReps} · ${woWeight}`}
                    onChange={(e) => {
                      const [r, w] = e.target.value.split("·");
                      setWoReps((r ?? "").trim());
                      setWoWeight((w ?? "").trim());
                    }}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs">
                    <span>Time:</span>
                    <input
                      type="time"
                      value={woTime}
                      onChange={(e) => setWoTime(e.target.value)}
                      className="rounded-xl border border-cocoa/30 bg-cream-50 px-2 py-1 text-xs"
                    />
                    <span>Mins:</span>
                    <input
                      type="number"
                      min={10}
                      step={5}
                      value={woDuration}
                      onChange={(e) => setWoDuration(e.target.value)}
                      className="w-16 rounded-xl border border-cocoa/30 bg-cream-50 px-2 py-1 text-xs"
                    />
                  </div>
                  <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                    <Plus size={14} /> Save routine
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {workoutsCol.items.map((w) => (
                <div key={w.id} className={beigeBox}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-display text-xs text-cocoa-800">{w.name}</span>
                      <span className="ml-2 rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[10px]">
                        {w.focusDayOrGroup}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button type="button" onClick={() => pushWorkoutToCalendar(w)} className={pillBtn}>
                        <CalendarPlus size={12} /> Push ({w.defaultTime})
                      </button>
                      <button
                        type="button"
                        onClick={() => workoutsCol.remove(w.id)}
                        className="text-cocoa-300 hover:text-berry"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <ul className="mt-2 space-y-1 text-xs text-cocoa">
                    {w.exercises.map((ex, idx) => (
                      <li key={idx}>
                        • <span className="font-display text-cocoa-800">{ex.name}</span> —{" "}
                        {ex.sets} sets × {ex.reps} reps ({ex.weight})
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeModule === "selfcare" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <Heart size={15} /> Self-care routines
            </span>
            <button type="button" onClick={() => setActiveModule("overview")} className={pillBtn}>
              Back to hub
            </button>
          </div>
          <div className="space-y-4 p-4">
            <form onSubmit={handleAddSelfCare} className={`${beigeBox} space-y-2.5`}>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  className="cozy-input text-xs"
                  placeholder="Routine title (e.g. Evening skincare)"
                  value={scTitle}
                  onChange={(e) => setScTitle(e.target.value)}
                  required
                />
                <select
                  className="cozy-input text-xs"
                  value={scCadence}
                  onChange={(e) =>
                    setScCadence(e.target.value as "morning" | "night" | "weekly")
                  }
                >
                  <option value="morning">Morning</option>
                  <option value="night">Night</option>
                  <option value="weekly">Weekly</option>
                </select>
              </div>
              <input
                className="cozy-input text-xs"
                placeholder="Checklist items separated by comma..."
                value={scStepsText}
                onChange={(e) => setScStepsText(e.target.value)}
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs">
                  <span>Time block:</span>
                  <input
                    type="time"
                    value={scTime}
                    onChange={(e) => setScTime(e.target.value)}
                    className="rounded-xl border border-cocoa/30 bg-cream-50 px-2 py-1 text-xs"
                  />
                </div>
                <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                  <Plus size={14} /> Add routine
                </button>
              </div>
            </form>

            <div className="grid gap-3 sm:grid-cols-2">
              {selfCareCol.items.map((sc) => (
                <div key={sc.id} className={beigeBox}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-display text-xs text-cocoa-800">{sc.title}</span>
                      <span className="ml-2 rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[10px]">
                        {sc.cadence}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => syncSelfCareToCalendar(sc)}
                        className={pillBtn}
                      >
                        <CalendarPlus size={12} /> Sync calendar
                      </button>
                      <button
                        type="button"
                        onClick={() => selfCareCol.remove(sc.id)}
                        className="text-cocoa-300 hover:text-berry"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {sc.items.map((it) => (
                      <li key={it.id}>
                        <button
                          type="button"
                          onClick={() => toggleSelfCareItem(sc, it.id)}
                          className="flex items-center gap-2 text-xs text-cocoa-800"
                        >
                          {it.done ? (
                            <CheckSquare size={14} className="text-[#c97490]" />
                          ) : (
                            <Square size={14} className="text-cocoa-300" />
                          )}
                          <span className={it.done ? "text-cocoa-300 line-through" : ""}>
                            {it.label}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeModule === "expenses" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex flex-wrap items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <DollarSign size={15} /> Expense calculator
            </span>
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="rounded-xl border border-cocoa/30 bg-[#f7efe6] px-2 py-0.5 text-[11px] text-cocoa-800"
              />
              <button type="button" onClick={() => setActiveModule("overview")} className={pillBtn}>
                Back to hub
              </button>
            </div>
          </div>
          <div className="space-y-4 p-4">
            <div className="grid grid-cols-3 gap-2.5 text-center">
              <div className={beigeBox}>
                <div className="text-[11px] text-cocoa-300">Income</div>
                <div className="font-display text-sm text-leaf-600">+${monthIncome.toFixed(2)}</div>
              </div>
              <div className={beigeBox}>
                <div className="text-[11px] text-cocoa-300">Expenses</div>
                <div className="font-display text-sm text-berry">-${monthExpense.toFixed(2)}</div>
              </div>
              <div className={beigeBox}>
                <div className="text-[11px] text-cocoa-300">Balance</div>
                <div className="font-display text-sm text-cocoa-800">
                  ${monthBalance.toFixed(2)}
                </div>
              </div>
            </div>

            <form onSubmit={handleAddFinance} className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <select
                className="cozy-input text-xs"
                value={finType}
                onChange={(e) => setFinType(e.target.value as "income" | "expense")}
              >
                <option value="expense">Expense</option>
                <option value="income">Income</option>
              </select>
              <input
                className="cozy-input text-xs"
                placeholder="Description"
                value={finTitle}
                onChange={(e) => setFinTitle(e.target.value)}
                required
              />
              <input
                className="cozy-input text-xs"
                placeholder="Category"
                value={finCategory}
                onChange={(e) => setFinCategory(e.target.value)}
              />
              <div className="flex gap-1.5">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="cozy-input w-full text-xs"
                  placeholder="0.00"
                  value={finAmount}
                  onChange={(e) => setFinAmount(e.target.value)}
                  required
                />
                <button type="submit" className={pillBtn}>
                  <Plus size={13} />
                </button>
              </div>
            </form>

            <ul className="space-y-1.5">
              {monthFinances.map((f) => (
                <li
                  key={f.id}
                  className="flex items-center justify-between rounded-2xl border border-cocoa/15 bg-[#f7efe6] px-3.5 py-2 text-xs"
                >
                  <div>
                    <span className="font-display text-cocoa-800">{f.title}</span>
                    <span className="ml-2 text-[11px] text-cocoa-300">· {f.category}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-display ${
                        f.type === "income" ? "text-leaf-600" : "text-berry"
                      }`}
                    >
                      {f.type === "income" ? "+" : "-"}${f.amount.toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => financeCol.remove(f.id)}
                      className="text-cocoa-300 hover:text-berry"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {activeModule === "media" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex flex-wrap items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <BookOpen size={15} /> Movies &amp; books
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setMediaFilterTab("wishlist")}
                className={`rounded-full px-3 py-0.5 font-display text-[11px] ${
                  mediaFilterTab === "wishlist"
                    ? "bg-cocoa-800 text-cream-50"
                    : "bg-[#f7efe6] text-cocoa-800"
                }`}
              >
                Watch / Read list
              </button>
              <button
                type="button"
                onClick={() => setMediaFilterTab("completed")}
                className={`rounded-full px-3 py-0.5 font-display text-[11px] ${
                  mediaFilterTab === "completed"
                    ? "bg-cocoa-800 text-cream-50"
                    : "bg-[#f7efe6] text-cocoa-800"
                }`}
              >
                Completed
              </button>
              <button type="button" onClick={() => setActiveModule("overview")} className={pillBtn}>
                Hub
              </button>
            </div>
          </div>
          <div className="space-y-4 p-4">
            <form onSubmit={handleAddMedia} className={`${beigeBox} space-y-2.5`}>
              <div className="grid gap-2 sm:grid-cols-3">
                <select
                  className="cozy-input text-xs"
                  value={mediaType}
                  onChange={(e) => setMediaType(e.target.value as "movie" | "book")}
                >
                  <option value="book">Book</option>
                  <option value="movie">Movie</option>
                </select>
                <input
                  className="cozy-input text-xs"
                  placeholder="Title..."
                  value={mediaTitle}
                  onChange={(e) => setMediaTitle(e.target.value)}
                  required
                />
                <select
                  className="cozy-input text-xs"
                  value={mediaStatus}
                  onChange={(e) =>
                    setMediaStatus(e.target.value as "wishlist" | "completed")
                  }
                >
                  <option value="wishlist">Watch / Read list</option>
                  <option value="completed">Completed</option>
                </select>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-0.5">
                  {[1, 2, 3, 4, 5].map((star) => (
                    <button
                      key={star}
                      type="button"
                      onClick={() => setMediaRating(star)}
                      className="p-0.5"
                    >
                      <Star
                        size={15}
                        className={
                          star <= mediaRating
                            ? "fill-[#e598b0] text-[#c97490]"
                            : "text-cocoa-300"
                        }
                      />
                    </button>
                  ))}
                </div>
                <input
                  className="cozy-input flex-1 text-xs"
                  placeholder="Personal review..."
                  value={mediaReview}
                  onChange={(e) => setMediaReview(e.target.value)}
                />
                <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                  <Plus size={14} /> Add
                </button>
              </div>
            </form>

            <div className="grid gap-2.5 sm:grid-cols-2">
              {filteredMedia.map((m) => (
                <div key={m.id} className={beigeBox}>
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[10px]">
                        {m.mediaType}
                      </span>
                      <span className="ml-2 font-display text-xs text-cocoa-800">{m.title}</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="font-display text-xs text-[#c97490]">
                        {"★".repeat(m.rating)}
                        {"☆".repeat(5 - m.rating)}
                      </span>
                      <button
                        type="button"
                        onClick={() => mediaCol.remove(m.id)}
                        className="text-cocoa-300 hover:text-berry"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                  {m.review && <p className="mt-1.5 text-xs text-cocoa">{m.review}</p>}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeModule === "wishlist" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <Gift size={15} /> Wish list
            </span>
            <button type="button" onClick={() => setActiveModule("overview")} className={pillBtn}>
              Back to hub
            </button>
          </div>
          <div className="space-y-4 p-4">
            <form onSubmit={handleAddWish} className={`${beigeBox} space-y-2.5`}>
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  className="cozy-input text-xs"
                  placeholder="Desired item..."
                  value={wishTitle}
                  onChange={(e) => setWishTitle(e.target.value)}
                  required
                />
                <input
                  className="cozy-input text-xs"
                  placeholder="Link (https://...)"
                  value={wishUrl}
                  onChange={(e) => setWishUrl(e.target.value)}
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  className="cozy-input w-28 text-xs"
                  placeholder="Est. price"
                  value={wishPrice}
                  onChange={(e) => setWishPrice(e.target.value)}
                />
                <select
                  className="cozy-input text-xs"
                  value={wishPriority}
                  onChange={(e) =>
                    setWishPriority(e.target.value as "low" | "medium" | "high")
                  }
                >
                  <option value="high">High priority</option>
                  <option value="medium">Medium priority</option>
                  <option value="low">Low priority</option>
                </select>
                <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                  <Plus size={14} /> Add
                </button>
              </div>
            </form>

            <ul className="space-y-1.5">
              {wishCol.items.map((w) => (
                <li
                  key={w.id}
                  className="flex items-center justify-between gap-2 rounded-2xl border border-cocoa/15 bg-[#f7efe6] px-3.5 py-2 text-xs"
                >
                  <div>
                    <span className="font-display text-cocoa-800">{w.title}</span>
                    <span className="ml-2 rounded-full bg-[#f7dbe4] px-2 py-0.5 text-[10px]">
                      {w.priority}
                    </span>
                    {w.url && (
                      <a
                        href={w.url}
                        target="_blank"
                        rel="noreferrer"
                        className="ml-2 text-cocoa underline"
                      >
                        link
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="font-display text-cocoa-800">
                      ${(w.estimatedPrice || 0).toFixed(2)}
                    </span>
                    <button
                      type="button"
                      onClick={() => wishCol.remove(w.id)}
                      className="text-cocoa-300 hover:text-berry"
                    >
                      <Trash2 size={12} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {activeModule === "notes" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <StickyNote size={15} /> Quick notes
            </span>
            <button type="button" onClick={() => setActiveModule("overview")} className={pillBtn}>
              Back to hub
            </button>
          </div>
          <div className="space-y-4 p-4">
            <form onSubmit={handleAddNote} className="flex flex-wrap items-center gap-2">
              <input
                className="cozy-input flex-1 text-xs"
                placeholder="Write a quick post-it note..."
                value={noteText}
                onChange={(e) => setNoteText(e.target.value)}
              />
              <div className="flex items-center gap-1">
                {POSTIT_COLORS.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setNoteColor(hex)}
                    style={{ backgroundColor: hex }}
                    className={`h-5 w-5 rounded-full border ${
                      noteColor === hex ? "scale-110 border-cocoa-800" : "border-cocoa/30"
                    }`}
                  />
                ))}
              </div>
              <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                <Plus size={14} /> Pin
              </button>
            </form>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {notesCol.items.map((n) => (
                <div
                  key={n.id}
                  style={{ backgroundColor: n.color || "#f7efe6" }}
                  className="flex items-start justify-between gap-2 rounded-2xl border border-cocoa/20 p-3.5 text-xs text-cocoa-800 shadow-cozy"
                >
                  <p className="whitespace-pre-line">{n.text}</p>
                  <button
                    type="button"
                    onClick={() => notesCol.remove(n.id)}
                    className="shrink-0 text-cocoa-300 hover:text-berry"
                  >
                    <Trash2 size={12} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeModule === "period" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <Droplets size={15} /> Period calculator
            </span>
            <button type="button" onClick={() => setActiveModule("overview")} className={pillBtn}>
              Back to hub
            </button>
          </div>
          <div className="space-y-4 p-4">
            {cycleSummary && (
              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className={beigeBox}>
                  <div className="text-[11px] text-cocoa-300">Next period</div>
                  <div className="font-display text-sm text-cocoa-800">
                    {cycleSummary.nextStartLabel}
                  </div>
                </div>
                <div className={beigeBox}>
                  <div className="text-[11px] text-cocoa-300">Est. window</div>
                  <div className="font-display text-sm text-cocoa-800">
                    {cycleSummary.nextEndLabel}
                  </div>
                </div>
                <div className={beigeBox}>
                  <div className="text-[11px] text-cocoa-300">Ovulation est.</div>
                  <div className="font-display text-sm text-cocoa-800">
                    {cycleSummary.ovulationLabel}
                  </div>
                </div>
              </div>
            )}

            <form onSubmit={handleSaveCycle} className={`${beigeBox} grid gap-3 sm:grid-cols-3`}>
              <div>
                <label className="mb-1 block font-display text-xs text-cocoa">Last start</label>
                <input
                  type="date"
                  className="cozy-input text-xs"
                  value={lastStartStr}
                  onChange={(e) => setLastStartStr(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block font-display text-xs text-cocoa">
                  Cycle length (days)
                </label>
                <input
                  type="number"
                  min={18}
                  max={60}
                  className="cozy-input text-xs"
                  value={cycleLen}
                  onChange={(e) => setCycleLen(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block font-display text-xs text-cocoa">
                  Flow length (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  className="cozy-input text-xs"
                  value={periodLen}
                  onChange={(e) => setPeriodLen(e.target.value)}
                />
              </div>
              <div className="flex justify-end sm:col-span-3">
                <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                  Save cycle
                </button>
              </div>
            </form>
          </div>
        </section>
      )}

      {diaryEditorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-800/40 p-4"
          onClick={() => setDiaryEditorOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cozy-card w-full max-w-lg overflow-hidden"
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
              <h3 className="font-display text-sm">New diary entry</h3>
              <button type="button" onClick={() => setDiaryEditorOpen(false)}>
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveDiary} className="space-y-3 bg-[#f7efe6] p-4">
              <div className="grid gap-2 sm:grid-cols-2">
                <input
                  type="date"
                  className="cozy-input text-xs"
                  value={diaryDate}
                  onChange={(e) => setDiaryDate(e.target.value)}
                />
                <select
                  className="cozy-input text-xs"
                  value={diaryMood}
                  onChange={(e) => setDiaryMood(e.target.value)}
                >
                  {MOODS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>
              <input
                className="cozy-input text-xs"
                placeholder="Entry title (e.g. big crochet day)..."
                value={diaryTitle}
                onChange={(e) => setDiaryTitle(e.target.value)}
              />
              <div className="flex items-center gap-2">
                <input
                  className="cozy-input flex-1 text-xs"
                  placeholder="Cover photo URL or upload..."
                  value={diaryCover}
                  onChange={(e) => setDiaryCover(e.target.value)}
                />
                <label className={pillBtn}>
                  <span>Photo</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleDiaryCoverUpload}
                    className="hidden"
                  />
                </label>
              </div>
              <textarea
                rows={5}
                className="w-full rounded-2xl border-2 border-cocoa/40 bg-cream-50 px-3.5 py-2 text-xs outline-none focus:border-leaf"
                placeholder="Write your thoughts..."
                value={diaryBody}
                onChange={(e) => setDiaryBody(e.target.value)}
                required
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setDiaryEditorOpen(false)}
                  className={pillBtn}
                >
                  Cancel
                </button>
                <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
                  Save entry
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {selectedDiaryEntry && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-800/40 p-4"
          onClick={() => setSelectedDiaryEntry(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cozy-card w-full max-w-lg overflow-hidden"
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
              <span className="font-display text-xs">
                {selectedDiaryEntry.dateStr} · {selectedDiaryEntry.mood}
              </span>
              <button type="button" onClick={() => setSelectedDiaryEntry(null)}>
                <X size={18} />
              </button>
            </div>
            <div className="space-y-3 bg-[#f7efe6] p-4">
              {selectedDiaryEntry.coverImage && (
                <img
                  src={selectedDiaryEntry.coverImage}
                  alt={selectedDiaryEntry.title}
                  className="max-h-60 w-full rounded-2xl object-cover"
                />
              )}
              <h3 className="font-display text-lg text-cocoa-800">{selectedDiaryEntry.title}</h3>
              <p className="whitespace-pre-line text-xs leading-relaxed text-cocoa">
                {selectedDiaryEntry.body}
              </p>
              <div className="flex items-center justify-between pt-2">
                <button
                  type="button"
                  onClick={async () => {
                    const id = selectedDiaryEntry.id;
                    setSelectedDiaryEntry(null);
                    await diaryCol.remove(id);
                    notify("Diary entry deleted");
                  }}
                  className="inline-flex items-center gap-1 text-xs text-berry underline"
                >
                  <Trash2 size={13} /> Delete entry
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedDiaryEntry(null)}
                  className="cozy-btn !px-4 !py-1.5 text-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}