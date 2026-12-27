import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Timestamp } from "firebase/firestore";
import { addDays, differenceInCalendarDays, format } from "date-fns";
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
  Pencil,
  Plus,
  Quote,
  Square,
  Star,
  StickyNote,
  Trash2,
  X,
} from "lucide-react";
import NotesApp from "./NotesApp";
import { useCollection } from "../lib/useCollection";
import PeriodModule, { type CycleConfig } from "../components/period/PeriodModule";
import type { CalEvent, WithId } from "../types";

interface PhotoMemory {
  title: string;
  caption?: string;
  imageUrl: string;
  postToHome?: boolean;
  postToHub?: boolean;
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

type FinanceKind = "income" | "expense" | "savings" | "investment";

interface FinanceItem {
  type: FinanceKind;
  title: string;
  category: string;
  amount: number;
  monthKey: string;
}

type MediaCategory = "book" | "movie" | "series";
type MediaStatus = "wishlist" | "completed";
type MediaSubView = "list" | "authors" | "genres";

interface MediaItem {
  mediaType: MediaCategory;
  title: string;
  author?: string;
  genre?: string;
  status: MediaStatus;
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

type ElegantFontId = "default" | "cormorant" | "playfair" | "lora" | "dancing";

interface QuickNoteItem {
  text: string;
  color: string;
  postToHome?: boolean;
  postToHub?: boolean;
  fontId?: ElegantFontId;
}

interface CycleRecord extends CycleConfig {}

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

const ELEGANT_FONTS: {
  id: ElegantFontId;
  label: string;
  fontFamily: string;
  googleHref?: string;
}[] = [
  {
    id: "default",
    label: "Padrão",
    fontFamily: "inherit",
  },
  {
    id: "cormorant",
    label: "Cormorant Garamond",
    fontFamily: "'Cormorant Garamond', Georgia, serif",
    googleHref:
      "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;1,500;1,600&display=swap",
  },
  {
    id: "playfair",
    label: "Playfair Display",
    fontFamily: "'Playfair Display', Georgia, serif",
    googleHref:
      "https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,500;0,600;1,500;1,600&display=swap",
  },
  {
    id: "lora",
    label: "Lora",
    fontFamily: "'Lora', Georgia, serif",
    googleHref:
      "https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,600;1,400;1,500&display=swap",
  },
  {
    id: "dancing",
    label: "Dancing Script",
    fontFamily: "'Dancing Script', cursive",
    googleHref:
      "https://fonts.googleapis.com/css2?family=Dancing+Script:wght@500;600;700&display=swap",
  },
];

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
  {
    text: "There is no charm equal to tenderness of heart.",
    source: "Emma — Jane Austen",
  },
  {
    text: "I declare after all there is no enjoyment like reading!",
    source: "Pride and Prejudice — Jane Austen",
  },
  {
    text: "It isn't what we say or think that defines us, but what we do.",
    source: "Sense and Sensibility — Jane Austen",
  },
  {
    text: "To be fond of dancing was a certain step towards falling in love.",
    source: "Pride and Prejudice — Jane Austen",
  },
  {
    text: "One half of the world cannot understand the pleasures of the other.",
    source: "Emma — Jane Austen",
  },
  {
    text: "If a book is well written, I always find it too short.",
    source: "Jane Austen",
  },
  {
    text: "My idea of good company... is the company of clever, well-informed people, who have a great deal of conversation.",
    source: "Persuasion — Jane Austen",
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

function getFontFamilyById(fontId?: ElegantFontId): string | undefined {
  if (!fontId || fontId === "default") return undefined;
  return ELEGANT_FONTS.find((f) => f.id === fontId)?.fontFamily;
}

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];
const DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
const DAY_PATTERNS = [
  /\b(sunday|domingo)\b/,
  /\b(monday|lunes|segunda)\b/,
  /\b(tuesday|martes|terca)\b/,
  /\b(wednesday|miercoles|quarta)\b/,
  /\b(thursday|jueves|quinta)\b/,
  /\b(friday|viernes|sexta)\b/,
  /\b(saturday|sabado)\b/,
];

// Lee los días escritos en "Day or muscle group". Sin días = todos los días.
function daysFromText(text: string): number[] {
  const clean = (text || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
  const found = EVERY_DAY.filter((d) => DAY_PATTERNS[d].test(clean));
  return found.length > 0 ? found : EVERY_DAY;
}

function findNextRoutine(now: Date, routines: { name: string; time: string; days: number[] }[]) {
  let next: { name: string; date: Date } | null = null;
  for (const routine of routines) {
    for (let offset = 0; offset <= 7; offset++) {
      const day = addDays(now, offset);
      if (!routine.days.includes(day.getDay())) continue;
      const date = parseStartTimeToDate(day, routine.time);
      if (date <= now) continue;
      if (!next || date < next.date) next = { name: routine.name, date };
      break;
    }
  }
  if (!next) return null;
  const diff = differenceInCalendarDays(next.date, now);
  const dayLabel = diff === 0 ? "Hoy" : diff === 1 ? "Mañana" : `El ${DIAS[next.date.getDay()]}`;
  return { name: next.name, when: `${dayLabel} a las ${format(next.date, "HH:mm")}` };
}

function getCycleStatus(now: Date, config: CycleConfig) {
  const length = Number(config.cycleLengthDays) || 28;
  const periodLength = Number(config.periodLengthDays) || 5;
  const diff = differenceInCalendarDays(now, new Date(`${config.lastStartDateStr}T12:00:00`));
  const index = ((diff % length) + length) % length;
  const day = index + 1;
  const ovulation = length - 14;
  const phase =
    day <= periodLength
      ? "Menstrual 🌹"
      : day < ovulation - 1
        ? "Folicular 🌱"
        : day <= ovulation + 1
          ? "Ovulatoria 🌸"
          : "Lútea 🌙";
  return { phase, daysLeft: length - index };
}

/* ---------- Adornos del scrapbook (dibujados en código) ---------- */

function Flower({ className, color = "#f3a9bd" }: { className: string; color?: string }) {
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true" className={`pointer-events-none absolute z-10 drop-shadow-md ${className}`}>
      <path d="M8 18C22 44 42 42 46 34C34 22 20 18 8 18Z" fill="#8fa05a" />
      {[0, 72, 144, 216, 288].map((angle) => (
        <g key={angle} transform={`rotate(${angle})`}>
          <path d="M0 0C-24 -12 -20 -46 0 -40C20 -46 24 -12 0 0Z" fill={color} stroke="#fff6f2" strokeWidth="2.5" />
          <path d="M0 -6L0 -28" stroke="#b4546a" strokeWidth="1.5" strokeLinecap="round" opacity="0.5" />
        </g>
      ))}
      <circle r="9" fill="#f6dc8a" stroke="#fff6f2" strokeWidth="2.5" />
    </svg>
  );
}

function Bow({ className, color = "#d9708f" }: { className: string; color?: string }) {
  return (
    <svg viewBox="0 0 100 80" aria-hidden="true" className={`pointer-events-none absolute z-10 drop-shadow-md ${className}`}>
      <g fill={color} stroke="#fff6f2" strokeWidth="2" strokeLinejoin="round">
        <path d="M46 36L24 74L34 70L40 78L54 40Z" />
        <path d="M54 36L76 74L66 70L60 78L46 40Z" />
        <path d="M50 32C34 4 6 4 8 26C10 48 36 44 50 36Z" />
        <path d="M50 32C66 4 94 4 92 26C90 48 64 44 50 36Z" />
        <rect x="42" y="26" width="16" height="17" rx="6" />
      </g>
    </svg>
  );
}

function Butterfly({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 100 80" aria-hidden="true" className={`pointer-events-none absolute z-10 drop-shadow-md ${className}`}>
      <g fill="#f7c6d4" stroke="#b4546a" strokeWidth="2">
        <path d="M50 38C40 6 6 0 8 22C9 40 30 44 50 40Z" />
        <path d="M50 38C60 6 94 0 92 22C91 40 70 44 50 40Z" />
        <path d="M50 42C28 42 18 62 30 70C42 76 49 56 50 42Z" />
        <path d="M50 42C72 42 82 62 70 70C58 76 51 56 50 42Z" />
      </g>
      <path d="M50 26V62M50 28L40 12M50 28L60 12" stroke="#5a3a2c" strokeWidth="3" strokeLinecap="round" fill="none" />
    </svg>
  );
}

function StarSticker({ className, color = "#e58ca6" }: { className: string; color?: string }) {
  return (
    <svg viewBox="0 0 40 40" aria-hidden="true" className={`pointer-events-none absolute z-10 ${className}`}>
      <path d="M20 2L25 14L38 15L28 24L31 37L20 30L9 37L12 24L2 15L15 14Z" fill={color} stroke="#fff6f2" strokeWidth="2.5" strokeLinejoin="round" />
    </svg>
  );
}

function WaxSeal({ className }: { className: string }) {
  return (
    <svg viewBox="-30 -30 60 60" aria-hidden="true" className={`pointer-events-none absolute z-10 drop-shadow-md ${className}`}>
      {[0, 45, 90, 135, 180, 225, 270, 315].map((angle) => (
        <circle key={angle} cx="0" cy="-18" r="9" transform={`rotate(${angle})`} fill="#c4647f" />
      ))}
      <circle r="21" fill="#c4647f" />
      <circle r="16" fill="none" stroke="#e8a0b3" strokeWidth="2" />
      <path d="M0 9C-14 -1 -8 -13 0 -5C8 -13 14 -1 0 9Z" fill="#f7cdd8" />
    </svg>
  );
}

function BinderClip({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 60 56" aria-hidden="true" className={`pointer-events-none absolute z-10 drop-shadow-md ${className}`}>
      <path d="M20 28C12 0 48 0 40 28" fill="none" stroke="#a8a2a0" strokeWidth="4" />
      <path d="M8 26H52L56 54H4Z" fill="#e58ca6" />
      <path d="M12 32H48" stroke="#f7cdd8" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}

// Marco ovalado con borde ondulado, como los de álbum antiguo
function OvalFrame({ fill = "#fdf6ee" }: { fill?: string }) {
  return (
    <svg viewBox="0 0 200 240" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-0 h-full w-full drop-shadow-lg">
      {Array.from({ length: 30 }, (_, i) => {
        const angle = (i / 30) * Math.PI * 2;
        return <circle key={i} cx={100 + 86 * Math.cos(angle)} cy={120 + 106 * Math.sin(angle)} r="13" fill="#8fa05a" />;
      })}
      <ellipse cx="100" cy="120" rx="88" ry="108" fill="#8fa05a" />
      <ellipse cx="100" cy="120" rx="80" ry="100" fill="none" stroke="#dbe3b8" strokeWidth="3" strokeDasharray="1 8" strokeLinecap="round" />
      <ellipse cx="100" cy="120" rx="72" ry="92" fill={fill} />
    </svg>
  );
}

export default function Personal() {
  const navigate = useNavigate();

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

  // La frase cambia sola cada 12 segundos
  useEffect(() => {
    const timer = setInterval(() => setQuoteIdx((i) => i + 1), 12_000);
    return () => clearInterval(timer);
  }, []);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    for (const font of ELEGANT_FONTS) {
      if (!font.googleHref) continue;
      const linkId = `google-font-${font.id}`;
      if (!document.getElementById(linkId)) {
        const link = document.createElement("link");
        link.id = linkId;
        link.rel = "stylesheet";
        link.href = font.googleHref;
        document.head.appendChild(link);
      }
    }
  }, []);

  // Reloj para los avisos del hub y turno de la sugerencia de libros/pelis/series
  const [now, setNow] = useState(() => new Date());
  const [suggestionIdx, setSuggestionIdx] = useState(0);

  useEffect(() => {
    const clock = setInterval(() => setNow(new Date()), 30_000);
    const rotation = setInterval(() => setSuggestionIdx((i) => i + 1), 6_000);
    return () => {
      clearInterval(clock);
      clearInterval(rotation);
    };
  }, []);

  // Diary dedicated sub-page state
  const [diaryEditorOpen, setDiaryEditorOpen] = useState(false);
  const [editingDiaryId, setEditingDiaryId] = useState<string | null>(null);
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
  const [postToHub, setPostToHub] = useState(true);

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
  const [showAddSelfCare, setShowAddSelfCare] = useState(false);
  const [scTitle, setScTitle] = useState("");
  const [scCadence, setScCadence] = useState<"morning" | "night" | "weekly">("night");
  const [scStepsText, setScStepsText] = useState("Cleanser, Toner, Moisturizer, Lip balm");
  const [scTime, setScTime] = useState("21:30");

  // Finance (Money) state
  const [showAddFinance, setShowAddFinance] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "yyyy-MM"));
  const [finType, setFinType] = useState<FinanceKind>("expense");
  const [finTitle, setFinTitle] = useState("");
  const [finCategory, setFinCategory] = useState("Food & Coffee");
  const [finAmount, setFinAmount] = useState("");

  // Books / Movies / Series state
  const [activeMediaTab, setActiveMediaTab] = useState<MediaCategory>("book");
  const [mediaSubView, setMediaSubView] = useState<MediaSubView>("list");
  const [showAddMedia, setShowAddMedia] = useState(false);
  const [mediaFilterTab, setMediaFilterTab] = useState<MediaStatus>("wishlist");
  const [mediaTitle, setMediaTitle] = useState("");
  const [mediaAuthor, setMediaAuthor] = useState("");
  const [mediaGenre, setMediaGenre] = useState("");
  const [mediaStatus, setMediaStatus] = useState<MediaStatus>("wishlist");
  const [mediaRating, setMediaRating] = useState(5);
  const [mediaReview, setMediaReview] = useState("");
  const [openReviewId, setOpenReviewId] = useState<string | null>(null);
  const [reviewDraft, setReviewDraft] = useState("");

  // Wish List state
  const [showAddWish, setShowAddWish] = useState(false);
  const [wishTitle, setWishTitle] = useState("");
  const [wishUrl, setWishUrl] = useState("");
  const [wishPrice, setWishPrice] = useState("");
  const [wishPriority, setWishPriority] = useState<"low" | "medium" | "high">("medium");

  // Quick Notes state
  const [noteText, setNoteText] = useState("");
  const [noteColor, setNoteColor] = useState(POSTIT_COLORS[0]);
  const [notePostToHome, setNotePostToHome] = useState(true);
  const [notePostToHub, setNotePostToHub] = useState(true);
  const [noteFontId, setNoteFontId] = useState<ElegantFontId>("default");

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
    setEditingDiaryId(null);
    setSelectedDiaryEntry(null);
    setDiaryDate(format(new Date(), "yyyy-MM-dd"));
    setDiaryMood(MOODS[0]);
    setDiaryTitle("");
    setDiaryTagsText("");
    setDiaryCover("");
    setDiaryBody("");
    setDiaryEditorOpen(true);
  }

  function openEditDiaryModal(entry: WithId<DiaryEntry>) {
    setEditingDiaryId(entry.id);
    setSelectedDiaryEntry(null);
    setDiaryDate(entry.dateStr);
    setDiaryMood(entry.mood || MOODS[0]);
    setDiaryTitle(entry.title || "");
    setDiaryTagsText((entry.tags ?? []).join(", "));
    setDiaryCover(entry.coverImage || "");
    setDiaryBody(entry.body || "");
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

    const payload: DiaryEntry = {
      dateStr: diaryDate,
      mood: diaryMood,
      title: diaryTitle.trim() || format(new Date(`${diaryDate}T12:00:00`), "MMMM d, yyyy"),
      body: diaryBody.trim(),
      tags: parsedTags,
      coverImage: diaryCover.trim(),
    };

    if (editingDiaryId) {
      await diaryCol.update(editingDiaryId, payload);
      notify("Diary entry updated");
    } else {
      await diaryCol.add(payload);
      notify("Diary entry saved");
    }

    setEditingDiaryId(null);
    setDiaryEditorOpen(false);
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
      postToHub,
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
    setShowAddSelfCare(false);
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
    setShowAddFinance(false);
    notify("Entry added");
  }

  const monthFinances = useMemo(
    () => financeCol.items.filter((f) => f.monthKey === selectedMonth),
    [financeCol.items, selectedMonth]
  );
  const monthIncomeItems = useMemo(
    () => monthFinances.filter((f) => f.type === "income"),
    [monthFinances]
  );
  const monthExpenseItems = useMemo(
    () => monthFinances.filter((f) => f.type === "expense"),
    [monthFinances]
  );
  const monthSavingsItems = useMemo(
    () => monthFinances.filter((f) => f.type === "savings"),
    [monthFinances]
  );
  const monthInvestmentItems = useMemo(
    () => monthFinances.filter((f) => f.type === "investment"),
    [monthFinances]
  );

  const monthIncome = useMemo(
    () => monthIncomeItems.reduce((acc, f) => acc + f.amount, 0),
    [monthIncomeItems]
  );
  const monthExpense = useMemo(
    () => monthExpenseItems.reduce((acc, f) => acc + f.amount, 0),
    [monthExpenseItems]
  );
  const monthSavings = useMemo(
    () => monthSavingsItems.reduce((acc, f) => acc + f.amount, 0),
    [monthSavingsItems]
  );
  const monthInvestments = useMemo(
    () => monthInvestmentItems.reduce((acc, f) => acc + f.amount, 0),
    [monthInvestmentItems]
  );
  const monthBalance = monthIncome - monthExpense - monthSavings - monthInvestments;

  function openMediaForm() {
    setMediaSubView("list");
    setShowAddMedia((prev) => {
      const next = !prev;
      if (next) {
        setMediaStatus(mediaFilterTab);
        if (mediaFilterTab === "completed" && mediaRating === 0) {
          setMediaRating(5);
        }
      }
      return next;
    });
  }

  async function handleAddMedia(e: FormEvent) {
    e.preventDefault();
    if (!mediaTitle.trim()) return;
    const isCompleted = mediaStatus === "completed";
    await mediaCol.add({
      mediaType: activeMediaTab,
      title: mediaTitle.trim(),
      author: activeMediaTab === "book" ? mediaAuthor.trim() : "",
      genre: mediaGenre.trim(),
      status: mediaStatus,
      rating: isCompleted ? Math.max(1, mediaRating || 5) : 0,
      review: isCompleted ? mediaReview.trim() : "",
    });
    setMediaTitle("");
    setMediaAuthor("");
    setMediaGenre("");
    setMediaRating(mediaFilterTab === "completed" ? 5 : 0);
    setMediaReview("");
    setShowAddMedia(false);
    notify("Added item");
  }

  function toggleReviewEditor(item: WithId<MediaItem>) {
    if (item.status !== "completed") return;
    if (openReviewId === item.id) {
      setOpenReviewId(null);
      return;
    }
    setOpenReviewId(item.id);
    setReviewDraft(item.review || "");
  }

  async function handleSaveReview(itemId: string) {
    await mediaCol.update(itemId, { review: reviewDraft });
    setOpenReviewId(null);
    notify("Review updated");
  }

  const categoryMediaItems = useMemo(
    () => mediaCol.items.filter((m) => (m.mediaType || "book") === activeMediaTab),
    [mediaCol.items, activeMediaTab]
  );

  const filteredMedia = useMemo(
    () => categoryMediaItems.filter((m) => m.status === mediaFilterTab),
    [categoryMediaItems, mediaFilterTab]
  );

  const readBooks = useMemo(
    () =>
      mediaCol.items.filter(
        (m) => (m.mediaType || "book") === "book" && m.status === "completed"
      ),
    [mediaCol.items]
  );

  const authorsSummary = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of readBooks) {
      const authorName = (item.author || "").trim();
      if (!authorName) continue;
      const current = map.get(authorName) ?? [];
      current.push(item.title);
      map.set(authorName, current);
    }
    return Array.from(map.entries()).map(([author, books]) => ({ author, books }));
  }, [readBooks]);

  const completedInActiveCategory = useMemo(
    () => categoryMediaItems.filter((m) => m.status === "completed"),
    [categoryMediaItems]
  );

  const genresSummary = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const item of completedInActiveCategory) {
      const genreName = (item.genre || "").trim();
      if (!genreName) continue;
      const current = map.get(genreName) ?? [];
      current.push(item.title);
      map.set(genreName, current);
    }
    return Array.from(map.entries()).map(([genre, titles]) => ({ genre, titles }));
  }, [completedInActiveCategory]);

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
    setShowAddWish(false);
    notify("Added to Wish List");
  }

  async function handleAddNote(e: FormEvent) {
    e.preventDefault();
    if (!noteText.trim()) return;
    await notesCol.add({
      text: noteText.trim(),
      color: noteColor,
      postToHome: notePostToHome,
      postToHub: notePostToHub,
      fontId: noteFontId,
    });
    setNoteText("");
    notify(notePostToHome ? "Note pinned & posted to Home" : "Note pinned");
  }

  const activeQuote = LITERARY_QUOTES[quoteIdx % LITERARY_QUOTES.length];

  const nextSelfCare = findNextRoutine(
    now,
    selfCareCol.items.map((r) => ({
      name: r.title,
      time: r.syncTime,
      days: r.repeatDays?.length ? r.repeatDays : EVERY_DAY,
    }))
  );
  const nextWorkout = findNextRoutine(
    now,
    workoutsCol.items.map((r) => ({
      name: r.name,
      time: r.defaultTime,
      days: daysFromText(r.focusDayOrGroup),
    }))
  );
  const pendingMedia = mediaCol.items.filter((m) => m.status === "wishlist");
  const suggestion =
    pendingMedia.length > 0 ? pendingMedia[suggestionIdx % pendingMedia.length] : null;
  const hubPhotos = photosCol.items.filter((p) => p.postToHub);
  const hubNotes = notesCol.items.filter((n) => n.postToHub);
  const cycleStatus = latestCycle?.lastStartDateStr ? getCycleStatus(now, latestCycle) : null;

  const cardSurface =
    "overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy";
  // Estilo scrapbook del hub: papeles, telas y recortes
  const gingham = (color: string, size: number) => ({
    backgroundColor: "#fff6f2",
    backgroundImage: `linear-gradient(90deg, ${color} 50%, transparent 50%), linear-gradient(${color} 50%, transparent 50%)`,
    backgroundSize: `${size}px ${size}px`,
  });
  const ginghamPink = gingham("rgba(217,112,143,0.28)", 22);
  const ginghamOlive = gingham("rgba(143,160,90,0.55)", 10);
  const dots = (base: string, dot: string) => ({
    backgroundColor: base,
    backgroundImage: `radial-gradient(${dot} 3px, transparent 3.5px)`,
    backgroundSize: "22px 22px",
  });
  const pageStyle = dots("#f4cfd9", "rgba(255,255,255,0.75)");
  const dotsOlive = dots("#aab873", "rgba(255,255,255,0.45)");
  const stripes = {
    backgroundImage: "repeating-linear-gradient(90deg, #c4647f 0 7px, #e58ca6 7px 11px, #f6d5de 11px 13px)",
  };
  const linedPaper = {
    backgroundColor: "#fffdf9",
    backgroundImage: "repeating-linear-gradient(transparent 0 23px, #d8dfbb 23px 24px)",
  };
  const lace = {
    backgroundColor: "transparent",
    backgroundImage: "radial-gradient(circle, #fffdf9 8px, transparent 9px), linear-gradient(#fffdf9, #fffdf9)",
    backgroundSize: "18px 18px, calc(100% - 18px) calc(100% - 18px)",
    backgroundPosition: "0 0, center",
    backgroundRepeat: "round, no-repeat",
  };
  const cuteFont = { fontFamily: getFontFamilyById("dancing") };
  const serif = "[font-family:'Playfair_Display',Georgia,serif]";
  const piece =
    "relative block w-full text-left drop-shadow-[0_8px_8px_rgba(110,50,60,0.28)] transition duration-300 hover:-translate-y-1 hover:rotate-0 motion-reduce:transform-none";
  const cutout = "inline-block px-3 py-1 shadow-[2px_3px_0_rgba(110,50,60,0.25)]";
  const cutLabel = `${cutout} -rotate-2 bg-[#f6d5de] font-display text-[10px] uppercase tracking-[0.2em] text-cocoa-800`;
  const timePill =
    "mt-2 inline-block rounded-full bg-[#f2c6d4] px-3 py-0.5 font-display text-xs text-cocoa-800";
  const beigeBox = "rounded-2xl border border-cocoa/20 bg-[#f7efe6] p-3.5 text-cocoa-800";
  const pillBtn =
    "inline-flex items-center gap-1.5 rounded-full border border-cocoa/30 bg-[#f7efe6] px-3 py-1 font-display text-xs text-cocoa-800 transition hover:bg-[#f7dbe4]";

  const mediaSectionLabel =
    activeMediaTab === "book" ? "Books" : activeMediaTab === "movie" ? "Movies" : "Series";
  const listTabLabel = activeMediaTab === "book" ? "To read" : "To watch";

  return (
    <div className="space-y-4">
      <header className="rounded-3xl border-2 border-cocoa/35 bg-[#f7efe6] px-5 py-4 shadow-cozy">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-cocoa/25 bg-[#f7dbe4] px-3 py-0.5 font-display text-xs text-cocoa-800">
              <Quote size={12} /> Personal space
            </div>
            <p className="font-display text-lg italic text-cocoa-800 sm:text-xl">
              &ldquo;{activeQuote.text}&rdquo;
            </p>
            <p className="text-xs italic text-cocoa-300">— {activeQuote.source}</p>
          </div>
        </div>

        {toastMsg && (
          <div className="mt-3 rounded-2xl border border-cocoa/25 bg-[#fdf3f6] px-3.5 py-1.5 font-display text-xs text-cocoa-800">
            {toastMsg}
          </div>
        )}
      </header>

      {activeModule === "overview" && (
        <div className="rounded-[2rem] px-5 pb-10 pt-12 shadow-cozy sm:px-8" style={pageStyle}>
          <div className="grid items-center gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {/* Diary: portada de cuaderno */}
            <button type="button" onClick={() => setActiveModule("diary")} className={`${piece} -rotate-2`}>
              <span className="flex min-h-[13rem] overflow-hidden rounded-r-3xl rounded-l-md" style={dotsOlive}>
                <span className="w-12 shrink-0 border-r-4 border-dotted border-[#fff6f2]" style={stripes} />
                <span className="flex flex-1 items-center justify-center p-4">
                  <span className="block rounded-[50%] border-4 border-double border-[#8fa05a] bg-[#fdf6ee] px-6 py-9 text-center">
                    <span className={`${serif} block text-[11px] uppercase tracking-[0.3em] text-[#8fa05a]`}>Digital</span>
                    <span className="block text-5xl font-bold text-[#a8526f]" style={cuteFont}>Diary</span>
                  </span>
                </span>
              </span>
              <WaxSeal className="-bottom-4 -right-3 h-16 w-16" />
              <Bow className="-top-5 left-1 h-14 w-16" color="#8fa05a" />
            </button>

            {/* Board: polaroids con clip */}
            <button type="button" onClick={() => setActiveModule("board")} className={`${piece} rotate-2`}>
              <span className="block bg-[#fffdf9] p-3 pb-2 text-center">
                {hubPhotos.length > 0 ? (
                  <span className={`grid gap-2 ${hubPhotos.length > 1 ? "grid-cols-2" : ""}`}>
                    {hubPhotos.map((p) => (
                      <img key={p.id} src={p.imageUrl} alt={p.title} className="h-36 w-full object-cover" />
                    ))}
                  </span>
                ) : (
                  <span className="block h-32" style={ginghamPink} />
                )}
                <span className="block pt-2 text-4xl font-bold text-cocoa-800" style={cuteFont}>Board</span>
              </span>
              <BinderClip className="-top-9 left-1/2 h-14 w-14 -translate-x-1/2" />
              <Flower className="-bottom-6 -left-7 h-20 w-20" />
              <Butterfly className="-right-6 -top-4 h-12 w-16 rotate-12" />
            </button>

            {/* Workout: hoja de espiral */}
            <button type="button" onClick={() => setActiveModule("workouts")} className={`${piece} rotate-1`}>
              <span className="block min-h-[11rem] rounded-r-xl py-6 pl-12 pr-5 text-center" style={linedPaper}>
                <span className={cutLabel}>workout</span>
                {nextWorkout ? (
                  <span className="mt-3 block font-display text-sm text-cocoa-800">
                    Tu próxima rutina es
                    <span className="block break-words text-3xl font-bold" style={cuteFont}>{nextWorkout.name}!!</span>
                    <span className={timePill}>{nextWorkout.when}</span>
                  </span>
                ) : (
                  <span className="mt-4 block font-display text-sm text-cocoa-800">Agrega tu primera rutina</span>
                )}
              </span>
              <span className="absolute inset-y-3 -left-2 flex flex-col justify-between" aria-hidden="true">
                {[0, 1, 2, 3, 4, 5, 6].map((ring) => (
                  <span key={ring} className="block h-2.5 w-8 rounded-full border-[3px] border-[#c9798f] bg-[#fff6f2]" />
                ))}
              </span>
              <StarSticker className="-right-4 -top-5 h-12 w-12 rotate-12" color="#8fa05a" />
              <StarSticker className="-bottom-3 right-3 h-7 w-7 -rotate-12" />
            </button>

            {/* Self-care: tarjeta con encaje */}
            <button type="button" onClick={() => setActiveModule("selfcare")} className={`${piece} -rotate-1`}>
              <span className="block p-3" style={lace}>
                <span className="block rounded-2xl border-2 border-dashed border-[#e598b0] bg-[#fdeef2] px-4 py-6 text-center">
                  <span className={cutLabel}>self-care</span>
                  {nextSelfCare ? (
                    <span className="mt-3 block font-display text-sm text-cocoa-800">
                      Tu próxima rutina es
                      <span className="block break-words text-3xl font-bold" style={cuteFont}>{nextSelfCare.name}!!</span>
                      <span className={timePill}>{nextSelfCare.when}</span>
                    </span>
                  ) : (
                    <span className="mt-4 block font-display text-sm text-cocoa-800">Agrega tu primera rutina</span>
                  )}
                </span>
              </span>
              <Bow className="-top-7 left-1/2 h-16 w-20 -translate-x-1/2" />
              <Flower className="-bottom-4 -right-5 h-16 w-16" color="#fbd0dc" />
            </button>

            {/* Money: sobre con sello */}
            <button type="button" onClick={() => setActiveModule("expenses")} className={`${piece} rotate-1`}>
              <span className="relative block h-44 overflow-hidden rounded-xl bg-[#ecc0cc]">
                <span className="absolute inset-x-0 top-0 h-24 bg-[#f6d5de] [clip-path:polygon(0_0,100%_0,50%_100%)]" />
                <span className="absolute inset-2 rounded-lg border border-dashed border-[#fff6f2]" />
                <span className="absolute inset-x-0 bottom-4 text-center text-5xl font-bold text-[#6e2f45]" style={cuteFont}>Money</span>
              </span>
              <WaxSeal className="left-1/2 top-16 h-14 w-14 -translate-x-1/2" />
              <Flower className="-left-5 -top-5 h-16 w-16" color="#fbd0dc" />
            </button>

            {/* Books / Movies / Series: estampilla */}
            <button type="button" onClick={() => setActiveModule("media")} className={`${piece} -rotate-2`}>
              <span className="block border-[7px] border-dotted border-[#f4cfd9] bg-[#fffdf9] p-2">
                <span className="block min-h-[10rem] border-2 border-[#8fa05a] px-4 py-5 text-center">
                  <span className={cutLabel}>books · movies · series</span>
                  <span className="mt-4 block break-words font-display text-sm text-cocoa-800">
                    {suggestion ? (
                      <>
                        ¿Te gustaría {(suggestion.mediaType || "book") === "book" ? "leer" : "ver"}
                        <span className="block text-3xl font-bold" style={cuteFont}>{suggestion.title}?</span>
                      </>
                    ) : (
                      "Agrega algo a tu lista"
                    )}
                  </span>
                </span>
              </span>
              <Butterfly className="-left-6 -top-5 h-14 w-16 -rotate-12" />
              <StarSticker className="-bottom-3 -right-3 h-9 w-9 rotate-12" />
            </button>

            {/* Wish list: recortes de revista */}
            <button
              type="button"
              onClick={() => setActiveModule("wishlist")}
              className="relative py-6 text-center transition hover:scale-105 motion-reduce:transform-none"
            >
              <span className={`${cutout} -rotate-6 bg-[#fffdf9] text-[#a8526f] ${serif} text-3xl italic`}>keep</span>
              <span className={`${cutout} ml-1 rotate-3 bg-[#8fa05a] text-[#fffdf9] ${serif} text-3xl`}>working</span>
              <span className="mt-2 block">
                <span className={`${cutout} -rotate-2 bg-[#d9708f] px-5 text-5xl font-bold text-[#fffdf9]`} style={cuteFont}>hard!!!</span>
              </span>
              <span className="mt-4 block">
                <span className={cutLabel}>wish list</span>
              </span>
              <StarSticker className="left-2 top-0 h-9 w-9 -rotate-12" color="#8fa05a" />
              <StarSticker className="bottom-3 right-4 h-11 w-11 rotate-12" />
            </button>

            {/* Notas: solo post-its */}
            {hubNotes.length > 0 && (
              <button type="button" onClick={() => setActiveModule("notes")} className="flex flex-col gap-8 text-left">
                {hubNotes.map((n, i) => (
                  <span key={n.id} className={`${piece} ${i % 2 === 0 ? "rotate-2" : "-rotate-2"} block w-full`}>
                    <span
                      style={{ backgroundColor: n.color || "#f7efe6", fontFamily: getFontFamilyById(n.fontId) }}
                      className="block whitespace-pre-line break-words px-5 pb-6 pt-8 text-lg text-cocoa-800"
                    >
                      {n.text}
                    </span>
                    <span className="absolute -top-3 left-1/2 h-7 w-24 -translate-x-1/2 -rotate-3 opacity-90" style={ginghamOlive} />
                    <Flower className="-bottom-5 -right-4 h-14 w-14" />
                  </span>
                ))}
              </button>
            )}

            {/* Period: marco ovalado */}
            <button
              type="button"
              onClick={() => setActiveModule("period")}
              className="relative mx-auto flex h-80 w-64 flex-col items-center justify-center px-12 text-center font-display text-cocoa-800 transition hover:-translate-y-1 motion-reduce:transform-none"
            >
              <OvalFrame />
              <span className="relative flex flex-col items-center">
                {cycleStatus ? (
                  <>
                    <span className="text-sm">{cycleStatus.daysLeft === 1 ? "Falta" : "Faltan"}</span>
                    <span className="text-6xl font-bold leading-none text-[#a8526f]" style={cuteFont}>{cycleStatus.daysLeft}</span>
                    <span className="text-xs">{cycleStatus.daysLeft === 1 ? "día" : "días"} para tu próximo periodo!!</span>
                    <span className={timePill}>Fase {cycleStatus.phase}</span>
                  </>
                ) : (
                  <span className="text-sm">Guarda la fecha de tu último periodo ♡</span>
                )}
              </span>
              <Flower className="-left-2 top-6 h-20 w-20" />
              <Flower className="-right-3 bottom-8 h-16 w-16" color="#fbd0dc" />
              <Bow className="-bottom-3 left-1/2 h-14 w-16 -translate-x-1/2" />
            </button>
          </div>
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
                  <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-cocoa-800">
                    <input
                      type="checkbox"
                      checked={postToHub}
                      onChange={(e) => setPostToHub(e.target.checked)}
                      className="accent-[#c97490]"
                    />
                    <span>Post to Hub</span>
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
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => photosCol.update(p.id, { postToHome: !p.postToHome })}
                        className={pillBtn}
                      >
                        {p.postToHome ? "On Home ✓" : "Post to Home"}
                      </button>
                      <button
                        type="button"
                        onClick={() => photosCol.update(p.id, { postToHub: !p.postToHub })}
                        className={pillBtn}
                      >
                        {p.postToHub ? "On Hub ✓" : "Post to Hub"}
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
          <div className="dotted-bar flex items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <Heart size={15} /> Self-care routines
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowAddSelfCare((prev) => !prev)}
                className={pillBtn}
              >
                {showAddSelfCare ? (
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
            {showAddSelfCare && (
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
            )}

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
              <DollarSign size={15} /> Money · Income, Expenses, Savings &amp; Investments
            </span>
            <div className="flex items-center gap-2">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="rounded-xl border border-cocoa/30 bg-[#f7efe6] px-2 py-0.5 text-[11px] text-cocoa-800"
              />
              <button
                type="button"
                onClick={() => setShowAddFinance((prev) => !prev)}
                className={pillBtn}
              >
                {showAddFinance ? (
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
            <div className="grid grid-cols-2 gap-2.5 text-center sm:grid-cols-5">
              <div className={beigeBox}>
                <div className="text-[11px] text-cocoa-300">Income</div>
                <div className="font-display text-sm text-leaf-600">+${monthIncome.toFixed(2)}</div>
              </div>
              <div className={beigeBox}>
                <div className="text-[11px] text-cocoa-300">Expenses</div>
                <div className="font-display text-sm text-berry">-${monthExpense.toFixed(2)}</div>
              </div>
              <div className={beigeBox}>
                <div className="text-[11px] text-cocoa-300">Savings</div>
                <div className="font-display text-sm text-cocoa-800">
                  ${monthSavings.toFixed(2)}
                </div>
              </div>
              <div className={beigeBox}>
                <div className="text-[11px] text-cocoa-300">Investments</div>
                <div className="font-display text-sm text-cocoa-800">
                  ${monthInvestments.toFixed(2)}
                </div>
              </div>
              <div className={`${beigeBox} col-span-2 sm:col-span-1`}>
                <div className="text-[11px] text-cocoa-300">Remaining</div>
                <div className="font-display text-sm text-cocoa-800">
                  ${monthBalance.toFixed(2)}
                </div>
              </div>
            </div>

            {showAddFinance && (
              <form
                onSubmit={handleAddFinance}
                className={`${beigeBox} grid grid-cols-1 gap-2 sm:grid-cols-4`}
              >
                <select
                  className="cozy-input text-xs"
                  value={finType}
                  onChange={(e) => setFinType(e.target.value as FinanceKind)}
                >
                  <option value="income">Income</option>
                  <option value="expense">Expenses</option>
                  <option value="savings">Savings</option>
                  <option value="investment">Investments</option>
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
                  <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                    <Plus size={13} /> Add
                  </button>
                </div>
              </form>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {[
                {
                  key: "income",
                  label: "Income",
                  totalLabel: `+$${monthIncome.toFixed(2)}`,
                  items: monthIncomeItems,
                },
                {
                  key: "expense",
                  label: "Expenses",
                  totalLabel: `-$${monthExpense.toFixed(2)}`,
                  items: monthExpenseItems,
                },
                {
                  key: "savings",
                  label: "Savings",
                  totalLabel: `$${monthSavings.toFixed(2)}`,
                  items: monthSavingsItems,
                },
                {
                  key: "investment",
                  label: "Investments",
                  totalLabel: `$${monthInvestments.toFixed(2)}`,
                  items: monthInvestmentItems,
                },
              ].map((group) => (
                <div key={group.key} className={beigeBox}>
                  <div className="mb-2 flex items-center justify-between border-b border-cocoa/15 pb-1.5">
                    <h3 className="font-display text-xs text-cocoa-800">{group.label}</h3>
                    <span className="font-display text-xs text-cocoa">{group.totalLabel}</span>
                  </div>

                  {group.items.length === 0 ? (
                    <p className="text-xs text-cocoa-300">No entries this month.</p>
                  ) : (
                    <ul className="space-y-1.5">
                      {group.items.map((f) => (
                        <li
                          key={f.id}
                          className="flex items-center justify-between rounded-xl border border-cocoa/15 bg-[#fdf3f6] px-3 py-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-display text-cocoa-800">{f.title}</span>
                            <span className="ml-2 text-[11px] text-cocoa-300">· {f.category}</span>
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            <span className="font-display text-cocoa-800">
                              ${f.amount.toFixed(2)}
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
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {activeModule === "media" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex flex-wrap items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <BookOpen size={15} /> {mediaSectionLabel}
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              <button type="button" onClick={openMediaForm} className={pillBtn}>
                {showAddMedia ? (
                  <>
                    <X size={13} /> Cancel
                  </>
                ) : (
                  <>
                    <Plus size={13} /> Add
                  </>
                )}
              </button>

              {activeMediaTab === "book" && (
                <button
                  type="button"
                  onClick={() =>
                    setMediaSubView((v) => (v === "authors" ? "list" : "authors"))
                  }
                  className={`rounded-full border px-3 py-1 font-display text-xs transition ${
                    mediaSubView === "authors"
                      ? "border-cocoa-800 bg-cocoa-800 text-cream-50"
                      : "border-cocoa/30 bg-[#f7efe6] text-cocoa-800 hover:bg-[#f7dbe4]"
                  }`}
                >
                  Authors ({authorsSummary.length})
                </button>
              )}

              <button
                type="button"
                onClick={() => setMediaSubView((v) => (v === "genres" ? "list" : "genres"))}
                className={`rounded-full border px-3 py-1 font-display text-xs transition ${
                  mediaSubView === "genres"
                    ? "border-cocoa-800 bg-cocoa-800 text-cream-50"
                    : "border-cocoa/30 bg-[#f7efe6] text-cocoa-800 hover:bg-[#f7dbe4]"
                }`}
              >
                Genres ({genresSummary.length})
              </button>

              <button type="button" onClick={() => setActiveModule("overview")} className={pillBtn}>
                Hub
              </button>
            </div>
          </div>

          <div className="space-y-4 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    { id: "book", label: "Books" },
                    { id: "movie", label: "Movies" },
                    { id: "series", label: "Series" },
                  ] as { id: MediaCategory; label: string }[]
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => {
                      setActiveMediaTab(tab.id);
                      setMediaSubView("list");
                      setShowAddMedia(false);
                      setOpenReviewId(null);
                    }}
                    className={`rounded-full border px-3.5 py-1 font-display text-xs transition ${
                      activeMediaTab === tab.id
                        ? "border-cocoa-800 bg-[#f2c6d4] text-cocoa-800 shadow-cozy"
                        : "border-cocoa/25 bg-[#f7efe6] text-cocoa hover:bg-[#fdf3f6]"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {mediaSubView === "list" && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setMediaFilterTab("wishlist");
                      if (showAddMedia) setMediaStatus("wishlist");
                      setOpenReviewId(null);
                    }}
                    className={`rounded-full px-3 py-1 font-display text-xs ${
                      mediaFilterTab === "wishlist"
                        ? "bg-cocoa-800 text-cream-50"
                        : "border border-cocoa/25 bg-[#f7efe6] text-cocoa-800"
                    }`}
                  >
                    {listTabLabel}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setMediaFilterTab("completed");
                      if (showAddMedia) {
                        setMediaStatus("completed");
                        if (mediaRating === 0) setMediaRating(5);
                      }
                    }}
                    className={`rounded-full px-3 py-1 font-display text-xs ${
                      mediaFilterTab === "completed"
                        ? "bg-cocoa-800 text-cream-50"
                        : "border border-cocoa/25 bg-[#f7efe6] text-cocoa-800"
                    }`}
                  >
                    Completed
                  </button>
                </div>
              )}
            </div>

            {showAddMedia && (
              <form onSubmit={handleAddMedia} className={`${beigeBox} space-y-2.5`}>
                <div className="grid gap-2 sm:grid-cols-2">
                  <input
                    className="cozy-input text-xs"
                    placeholder={`${mediaSectionLabel.slice(0, -1)} title...`}
                    value={mediaTitle}
                    onChange={(e) => setMediaTitle(e.target.value)}
                    required
                  />
                  <select
                    className="cozy-input text-xs"
                    value={mediaStatus}
                    onChange={(e) => {
                      const nextStatus = e.target.value as MediaStatus;
                      setMediaStatus(nextStatus);
                      if (nextStatus !== "completed") {
                        setMediaRating(0);
                        setMediaReview("");
                      } else if (mediaRating === 0) {
                        setMediaRating(5);
                      }
                    }}
                  >
                    <option value="wishlist">{listTabLabel}</option>
                    <option value="completed">Completed</option>
                  </select>
                </div>

                {activeMediaTab === "book" ? (
                  <div className="grid gap-2 sm:grid-cols-2">
                    <input
                      className="cozy-input text-xs"
                      placeholder="Author (e.g. Jane Austen)..."
                      value={mediaAuthor}
                      onChange={(e) => setMediaAuthor(e.target.value)}
                    />
                    <input
                      className="cozy-input text-xs"
                      placeholder="Genre (e.g. Romance, Novel, Fantasy)..."
                      value={mediaGenre}
                      onChange={(e) => setMediaGenre(e.target.value)}
                    />
                  </div>
                ) : (
                  <input
                    className="cozy-input text-xs"
                    placeholder="Genre (e.g. Drama, Romance, Sci-Fi)..."
                    value={mediaGenre}
                    onChange={(e) => setMediaGenre(e.target.value)}
                  />
                )}

                {mediaStatus === "completed" && (
                  <>
                    <div className="flex items-center gap-1">
                      <span className="mr-1 text-xs text-cocoa">Rating:</span>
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

                    <textarea
                      rows={4}
                      className="w-full rounded-2xl border-2 border-cocoa/35 bg-cream-50 px-3.5 py-2 text-xs text-cocoa-800 outline-none focus:border-leaf"
                      placeholder="Write a personal review..."
                      value={mediaReview}
                      onChange={(e) => setMediaReview(e.target.value)}
                    />
                  </>
                )}

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddMedia(false)}
                    className={pillBtn}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                    <Plus size={14} /> Save {mediaSectionLabel.slice(0, -1).toLowerCase()}
                  </button>
                </div>
              </form>
            )}

            {activeMediaTab === "book" && mediaSubView === "authors" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xs text-cocoa-800">
                    Read authors &amp; their books
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMediaSubView("list")}
                    className={pillBtn}
                  >
                    Back to {mediaSectionLabel.toLowerCase()}
                  </button>
                </div>

                {authorsSummary.length === 0 ? (
                  <div className={beigeBox}>
                    <p className="text-xs text-cocoa-300">
                      Mark books as &ldquo;Completed&rdquo; with an author to see them here.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {authorsSummary.map((entry) => (
                      <div key={entry.author} className={`${beigeBox} min-w-0 overflow-hidden`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="break-words font-display text-xs text-cocoa-800">
                            {entry.author}
                          </span>
                          <span className="shrink-0 rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[10px]">
                            {entry.books.length}{" "}
                            {entry.books.length === 1 ? "book" : "books"}
                          </span>
                        </div>
                        <ul className="mt-2 space-y-1 text-xs text-cocoa">
                          {entry.books.map((bookTitle, idx) => (
                            <li key={idx} className="break-words">
                              • {bookTitle}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mediaSubView === "genres" && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-xs text-cocoa-800">
                    {activeMediaTab === "book"
                      ? "Genres already read"
                      : `Genres already completed (${mediaSectionLabel.toLowerCase()})`}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setMediaSubView("list")}
                    className={pillBtn}
                  >
                    Back to {mediaSectionLabel.toLowerCase()}
                  </button>
                </div>

                {genresSummary.length === 0 ? (
                  <div className={beigeBox}>
                    <p className="text-xs text-cocoa-300">
                      Mark items as &ldquo;Completed&rdquo; with a genre to see them here.
                    </p>
                  </div>
                ) : (
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {genresSummary.map((g) => (
                      <div key={g.genre} className={`${beigeBox} min-w-0 overflow-hidden`}>
                        <div className="flex items-center justify-between gap-2">
                          <span className="break-words font-display text-xs text-cocoa-800">
                            {g.genre}
                          </span>
                          <span className="shrink-0 rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[10px]">
                            {g.titles.length}
                          </span>
                        </div>
                        <ul className="mt-2 space-y-1 text-xs text-cocoa">
                          {g.titles.map((t, idx) => (
                            <li key={idx} className="break-words">
                              • {t}
                            </li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}

            {mediaSubView === "list" && (
              <div className="grid gap-2.5 sm:grid-cols-2">
                {filteredMedia.length === 0 ? (
                  <div className={`${beigeBox} sm:col-span-2`}>
                    <p className="text-xs text-cocoa-300">
                      No {mediaSectionLabel.toLowerCase()} in this tab yet.
                    </p>
                  </div>
                ) : (
                  filteredMedia.map((m) => {
                    const canHaveReview = m.status === "completed";
                    const isReviewOpen = canHaveReview && openReviewId === m.id;
                    const ratingVal = canHaveReview ? Math.max(0, Math.min(5, m.rating || 0)) : 0;

                    return (
                      <div key={m.id} className={`${beigeBox} min-w-0 overflow-hidden`}>
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="break-words font-display text-xs text-cocoa-800">
                              {m.title}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-cocoa">
                              {m.mediaType === "book" && m.author && (
                                <span className="break-words rounded-full bg-[#f7dbe4] px-2 py-0.5">
                                  Author: {m.author}
                                </span>
                              )}
                              {m.genre && (
                                <span className="break-words rounded-full bg-[#fdf3f6] px-2 py-0.5">
                                  {m.genre}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1.5">
                            {canHaveReview && (
                              <span className="font-display text-xs text-[#c97490]">
                                {"★".repeat(ratingVal)}
                                {"☆".repeat(5 - ratingVal)}
                              </span>
                            )}
                            {canHaveReview && (
                              <button
                                type="button"
                                onClick={() => toggleReviewEditor(m)}
                                className={pillBtn}
                              >
                                <Pencil size={11} />{" "}
                                {isReviewOpen
                                  ? "Hide review"
                                  : m.review
                                    ? "Review"
                                    : "Add review"}
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={async () => {
                                if (openReviewId === m.id) setOpenReviewId(null);
                                await mediaCol.remove(m.id);
                                notify("Item deleted");
                              }}
                              className="text-cocoa-300 hover:text-berry"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        {isReviewOpen && (
                          <div className="mt-3 space-y-2 rounded-2xl border border-cocoa/20 bg-[#fdf3f6] p-3">
                            <textarea
                              rows={4}
                              className="w-full rounded-xl border border-cocoa/30 bg-cream-50 px-3 py-2 text-xs break-all text-cocoa-800 outline-none focus:border-leaf"
                              placeholder="Write or edit your review..."
                              value={reviewDraft}
                              onChange={(e) => setReviewDraft(e.target.value)}
                            />
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => setOpenReviewId(null)}
                                className={pillBtn}
                              >
                                Cancel
                              </button>
                              <button
                                type="button"
                                onClick={() => handleSaveReview(m.id)}
                                className="cozy-btn !px-3 !py-1 text-xs"
                              >
                                Save review
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    );
                  })
                )}
              </div>
            )}
          </div>
        </section>
      )}

      {activeModule === "wishlist" && (
        <section className={cardSurface}>
          <div className="dotted-bar flex items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2 font-display text-sm text-cocoa-800">
            <span className="flex items-center gap-1.5">
              <Gift size={15} /> Wish list
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setShowAddWish((prev) => !prev)}
                className={pillBtn}
              >
                {showAddWish ? (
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
            {showAddWish && (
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
            )}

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
                style={
                  getFontFamilyById(noteFontId)
                    ? { fontFamily: getFontFamilyById(noteFontId) }
                    : undefined
                }
              />
              <select
                value={noteFontId}
                onChange={(e) => setNoteFontId(e.target.value as ElegantFontId)}
                className="rounded-xl border border-cocoa/30 bg-[#f7efe6] px-2.5 py-1.5 text-xs text-cocoa-800 outline-none"
              >
                {ELEGANT_FONTS.map((f) => (
                  <option
                    key={f.id}
                    value={f.id}
                    style={f.id !== "default" ? { fontFamily: f.fontFamily } : undefined}
                  >
                    {f.label}
                  </option>
                ))}
              </select>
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
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-cocoa-800">
                <input
                  type="checkbox"
                  checked={notePostToHome}
                  onChange={(e) => setNotePostToHome(e.target.checked)}
                  className="accent-[#c97490]"
                />
                <span>Post to Home</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-cocoa-800">
                <input
                  type="checkbox"
                  checked={notePostToHub}
                  onChange={(e) => setNotePostToHub(e.target.checked)}
                  className="accent-[#c97490]"
                />
                <span>Post to Hub</span>
              </label>
              <button type="submit" className="cozy-btn !px-3.5 !py-1.5 text-xs">
                <Plus size={14} /> Pin
              </button>
            </form>

            <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
              {notesCol.items.map((n) => {
                const noteFont = getFontFamilyById(n.fontId);
                return (
                  <div
                    key={n.id}
                    style={{
                      backgroundColor: n.color || "#f7efe6",
                      ...(noteFont ? { fontFamily: noteFont } : {}),
                    }}
                    className="flex items-start justify-between gap-2 rounded-2xl border border-cocoa/20 p-3.5 text-sm text-cocoa-800 shadow-cozy"
                  >
                    <p className="whitespace-pre-line">{n.text}</p>
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={async () => {
                          const next = !n.postToHome;
                          await notesCol.update(n.id, { postToHome: next });
                          notify(next ? "Note posted to Home" : "Note removed from Home");
                        }}
                        className={pillBtn}
                      >
                        {n.postToHome ? "On Home ✓" : "Post to Home"}
                      </button>
                      <button
                        type="button"
                        onClick={() => notesCol.update(n.id, { postToHub: !n.postToHub })}
                        className={pillBtn}
                      >
                        {n.postToHub ? "On Hub ✓" : "Post to Hub"}
                      </button>
                      <button
                        type="button"
                        onClick={() => notesCol.remove(n.id)}
                        className="text-cocoa-300 hover:text-berry"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      {activeModule === "notes" && <NotesApp />}

      {activeModule === "period" && (
        <PeriodModule
          initialConfig={{
            lastStartDateStr: latestCycle?.lastStartDateStr || lastStartStr,
            cycleLengthDays: latestCycle?.cycleLengthDays ?? (Number(cycleLen) || 28),
            periodLengthDays: latestCycle?.periodLengthDays ?? (Number(periodLen) || 5),
          }}
          onSaveConfig={async (next) => {
            setLastStartStr(next.lastStartDateStr);
            setCycleLen(String(next.cycleLengthDays));
            setPeriodLen(String(next.periodLengthDays));

            if (latestCycle) {
              await cycleCol.update(latestCycle.id, next);
            } else {
              await cycleCol.add(next);
            }
            notify("Cycle & calendar phase dots updated");
          }}
          onBackToHub={() => setActiveModule("overview")}
          onOpenCalendar={() => navigate("/calendar")}
        />
      )}

      {diaryEditorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-800/40 p-4"
          onClick={() => {
            setEditingDiaryId(null);
            setDiaryEditorOpen(false);
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="cozy-card w-full max-w-lg overflow-hidden"
          >
            <div className="dotted-bar flex items-center justify-between bg-[#f2c6d4] px-4 py-2.5 text-cocoa-800">
              <h3 className="font-display text-sm">
                {editingDiaryId ? "Edit diary entry" : "New diary entry"}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingDiaryId(null);
                  setDiaryEditorOpen(false);
                }}
              >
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
                  onClick={() => {
                    setEditingDiaryId(null);
                    setDiaryEditorOpen(false);
                  }}
                  className={pillBtn}
                >
                  Cancel
                </button>
                <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
                  {editingDiaryId ? "Save changes" : "Save entry"}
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
                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => openEditDiaryModal(selectedDiaryEntry)}
                    className="inline-flex items-center gap-1 font-display text-xs text-cocoa-800 underline"
                  >
                    <Pencil size={13} /> Edit entry
                  </button>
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
                </div>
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