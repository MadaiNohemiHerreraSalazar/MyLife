import { useMemo, useState, type FormEvent } from "react";
import { addDays, format, isSameDay, startOfDay } from "date-fns";
import {
  CalendarDays,
  Droplets,
  Flower2,
  HeartHandshake,
  Moon,
  Sparkles,
  Sun,
} from "lucide-react";

export type CyclePhaseId = "menstrual" | "follicular" | "ovulatory" | "luteal";

export interface CycleConfig {
  lastStartDateStr: string;
  cycleLengthDays: number;
  periodLengthDays: number;
}

export interface CyclePhaseInfo {
  id: CyclePhaseId;
  name: string;
  seasonTagline: string;
  dotColor: string;
  cardBg: string;
  badgeBg: string;
  durationSummary: string;
  whatHappensInBody: string;
  whatToEat: string;
  physicalActivities: string;
}

export const CYCLE_PHASES: Record<CyclePhaseId, CyclePhaseInfo> = {
  menstrual: {
    id: "menstrual",
    name: "Menstrual Phase",
    seasonTagline: "Inner Winter | Release & Restore",
    dotColor: "#f4c2d2",
    cardBg: "#fdf2f6",
    badgeBg: "#f7dbe4",
    durationSummary: "Begins on Day 1 (first day of flow) and lasts around 3 to 7 days.",
    whatHappensInBody:
      "Estrogen and progesterone are at their lowest levels while the uterine lining sheds. Energy naturally turns inward toward rest, release, and restoration.",
    whatToEat:
      "Iron-rich foods (beans, lentils, lean meats, dark leafy greens) paired with vitamin C, warm soups, ginger or chamomile tea, and comforting whole foods.",
    physicalActivities:
      "Gentle walks, light stretching, restorative yoga, or full rest without guilt.",
  },
  follicular: {
    id: "follicular",
    name: "Follicular Phase",
    seasonTagline: "Inner Spring | Expend & Rise",
    dotColor: "#cfe7d8",
    cardBg: "#f2faf5",
    badgeBg: "#dcf0e4",
    durationSummary: "Starts right after your period ends until just before ovulation (roughly 7–10 days).",
    whatHappensInBody:
      "Follicles mature in the ovaries and estrogen rises steadily, bringing fresh mental clarity, curiosity, optimism, and rising physical energy.",
    whatToEat:
      "Fresh, colorful vegetables and fruits, lean proteins, whole grains, and seeds (like pumpkin or flaxseeds) to support rising energy.",
    physicalActivities:
      "Moderate cardio, dance, brisk walks/runs, circuit workouts, or trying something new.",
  },
  ovulatory: {
    id: "ovulatory",
    name: "Ovulatory Phase",
    seasonTagline: "Inner Summer | Connect & Create",
    dotColor: "#fae3b4",
    cardBg: "#fff9ec",
    badgeBg: "#fcedcf",
    durationSummary: "Occurs around mid-cycle (typically 3 to 4 days peaking ~14 days before your next period).",
    whatHappensInBody:
      "Estrogen peaks alongside a surge in LH (with a subtle testosterone lift). Many women feel peak energy, confidence, creativity, and social connection.",
    whatToEat:
      "Fiber-rich foods, cruciferous veggies (broccoli, cauliflower), healthy fats (avocado, olive oil, nuts), and steady hydration.",
    physicalActivities:
      "Higher-intensity sessions, strength training, HIIT, or group workouts with proper warm-up and recovery.",
  },
  luteal: {
    id: "luteal",
    name: "Luteal Phase",
    seasonTagline: "Inner Autumn | Nest & Heal",
    dotColor: "#dcd6f7",
    cardBg: "#f6f4fd",
    badgeBg: "#e8e3fa",
    durationSummary: "Begins after ovulation and ends on the day before your next period (usually 10–14 days).",
    whatHappensInBody:
      "Progesterone rises and then drops if pregnancy does not occur, while estrogen dips late in the phase—often bringing water retention, tenderness, lower mood, or cramps.",
    whatToEat:
      "Complex carbs (oats, sweet potato, brown rice) to support serotonin, magnesium-rich foods (nuts, seeds, leafy greens, moderate dark cacao), and regular balanced meals.",
    physicalActivities:
      "Moderate strength training, Pilates, outdoor walks, and gentler movement as your period approaches.",
  },
};

const PHASE_ORDER: CyclePhaseId[] = ["menstrual", "follicular", "ovulatory", "luteal"];

export function getCyclePhaseForDate(
  targetDate: Date,
  config: CycleConfig
): CyclePhaseInfo {
  const cycleLen = Math.max(20, Math.min(60, Number(config.cycleLengthDays) || 28));
  const periodLen = Math.max(1, Math.min(10, Number(config.periodLengthDays) || 5));
  const baseStart = startOfDay(new Date(`${config.lastStartDateStr}T12:00:00`));

  if (Number.isNaN(baseStart.getTime())) {
    return CYCLE_PHASES.follicular;
  }

  const dayMs = 24 * 60 * 60 * 1000;
  const diffDays = Math.floor(
    (startOfDay(targetDate).getTime() - baseStart.getTime()) / dayMs
  );
  const cycleDayIndex = ((diffDays % cycleLen) + cycleLen) % cycleLen;

  const ovulationDayIndex = Math.max(periodLen + 1, cycleLen - 14);
  const ovulatoryStart = Math.max(periodLen, ovulationDayIndex - 1);
  const ovulatoryEnd = Math.min(cycleLen - 2, ovulationDayIndex + 1);

  if (cycleDayIndex < periodLen) {
    return CYCLE_PHASES.menstrual;
  }
  if (cycleDayIndex < ovulatoryStart) {
    return CYCLE_PHASES.follicular;
  }
  if (cycleDayIndex <= ovulatoryEnd) {
    return CYCLE_PHASES.ovulatory;
  }
  return CYCLE_PHASES.luteal;
}

interface PeriodModuleProps {
  initialConfig: CycleConfig;
  onSaveConfig: (next: CycleConfig) => Promise<void> | void;
  onBackToHub: () => void;
  onOpenCalendar?: () => void;
}

export default function PeriodModule({
  initialConfig,
  onSaveConfig,
  onBackToHub,
  onOpenCalendar,
}: PeriodModuleProps) {
  const [lastStartStr, setLastStartStr] = useState(initialConfig.lastStartDateStr);
  const [cycleLen, setCycleLen] = useState(String(initialConfig.cycleLengthDays || 28));
  const [periodLen, setPeriodLen] = useState(String(initialConfig.periodLengthDays || 5));
  const [selectedPhaseId, setSelectedPhaseId] = useState<CyclePhaseId | null>(null);
  const [openGuideKey, setOpenGuideKey] = useState<string | null>(null);

  const activeConfig: CycleConfig = useMemo(
    () => ({
      lastStartDateStr: lastStartStr,
      cycleLengthDays: Math.max(20, Math.min(60, Number(cycleLen) || 28)),
      periodLengthDays: Math.max(1, Math.min(10, Number(periodLen) || 5)),
    }),
    [lastStartStr, cycleLen, periodLen]
  );

  const today = startOfDay(new Date());
  const currentPhase = useMemo(
    () => getCyclePhaseForDate(today, activeConfig),
    [today, activeConfig]
  );

  const upcomingWindows = useMemo(() => {
    const startDt = new Date(`${activeConfig.lastStartDateStr}T12:00:00`);
    if (Number.isNaN(startDt.getTime())) return [];

    const windows: {
      phase: CyclePhaseInfo;
      startDate: Date;
      endDate: Date;
      isCurrent: boolean;
    }[] = [];

    for (let i = 0; i < activeConfig.cycleLengthDays; i++) {
      const day = addDays(startOfDay(startDt), i);
      const phase = getCyclePhaseForDate(day, activeConfig);
      const lastWindow = windows[windows.length - 1];

      if (lastWindow && lastWindow.phase.id === phase.id) {
        lastWindow.endDate = day;
      } else {
        windows.push({
          phase,
          startDate: day,
          endDate: day,
          isCurrent: false,
        });
      }
    }

    return windows.map((w) => ({
      ...w,
      isCurrent:
        today.getTime() >= startOfDay(w.startDate).getTime() &&
        today.getTime() <= startOfDay(w.endDate).getTime(),
    }));
  }, [activeConfig, today]);

  const cycleSummary = useMemo(() => {
    const startDt = new Date(`${activeConfig.lastStartDateStr}T12:00:00`);
    if (Number.isNaN(startDt.getTime())) return null;
    const nextStart = addDays(startDt, activeConfig.cycleLengthDays);
    const nextEnd = addDays(nextStart, activeConfig.periodLengthDays - 1);
    const ovulationEst = addDays(nextStart, -14);
    return {
      nextStartLabel: format(nextStart, "MMM d, yyyy"),
      nextEndLabel: format(nextEnd, "MMM d"),
      ovulationLabel: format(ovulationEst, "MMM d"),
    };
  }, [activeConfig]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    await onSaveConfig(activeConfig);
  }

  function renderPhaseIcon(id: CyclePhaseId) {
    switch (id) {
      case "menstrual":
        return <Moon size={14} />;
      case "follicular":
        return <Flower2 size={14} />;
      case "ovulatory":
        return <Sun size={14} />;
      case "luteal":
        return <Sparkles size={14} />;
    }
  }

  const cardSurface =
    "overflow-hidden rounded-3xl border-2 border-cocoa/35 bg-[#fdf3f6] shadow-cozy";
  const beigeBox = "rounded-2xl border border-cocoa/20 bg-[#f7efe6] p-4 text-cocoa-800";
  const pillBtn =
    "inline-flex items-center gap-1.5 rounded-full border border-cocoa/30 bg-[#f7efe6] px-3 py-1 font-display text-xs text-cocoa-800 transition hover:bg-[#f7dbe4]";

  const visiblePhases = selectedPhaseId
    ? [CYCLE_PHASES[selectedPhaseId]]
    : PHASE_ORDER.map((id) => CYCLE_PHASES[id]);

  return (
    <div className="space-y-4">
      <section className={cardSurface}>
        <div className="dotted-bar flex flex-wrap items-center justify-between gap-2 bg-[#f2c6d4] px-4 py-2.5 font-display text-sm text-cocoa-800">
          <span className="flex items-center gap-1.5">
            <Droplets size={15} /> Period Tracker &amp; Cycle Syncing Foundations
          </span>
          <div className="flex items-center gap-1.5">
            {onOpenCalendar && (
              <button type="button" onClick={onOpenCalendar} className={pillBtn}>
                <CalendarDays size={13} /> Calendar dots active
              </button>
            )}
            <button type="button" onClick={onBackToHub} className={pillBtn}>
              Back to hub
            </button>
          </div>
        </div>

        <div className="space-y-4 p-4 sm:p-5">
          <div className="grid gap-4 lg:grid-cols-12">
            <div
              className="rounded-2xl border-2 border-cocoa/25 p-4 lg:col-span-5"
              style={{ backgroundColor: currentPhase.cardBg }}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className="inline-flex items-center gap-1.5 rounded-full border border-cocoa/20 px-3 py-0.5 font-display text-xs text-cocoa-800"
                  style={{ backgroundColor: currentPhase.badgeBg }}
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full border border-cocoa/30"
                    style={{ backgroundColor: currentPhase.dotColor }}
                  />
                  Today · {currentPhase.name}
                </span>
              </div>

              <p className="mt-3 text-xs leading-relaxed text-cocoa-800">
                {currentPhase.whatHappensInBody}
              </p>

              {cycleSummary && (
                <div className="mt-3 grid grid-cols-3 gap-2 rounded-xl border border-cocoa/15 bg-cream-50/90 p-2.5 text-center">
                  <div>
                    <div className="text-[10px] text-cocoa-300">Next period</div>
                    <div className="font-display text-xs text-cocoa-800">
                      {cycleSummary.nextStartLabel}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-cocoa-300">Flow window</div>
                    <div className="font-display text-xs text-cocoa-800">
                      {cycleSummary.nextEndLabel}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-cocoa-300">Ovulation est.</div>
                    <div className="font-display text-xs text-cocoa-800">
                      {cycleSummary.ovulationLabel}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <form
              onSubmit={handleSubmit}
              className={`${beigeBox} grid gap-3 sm:grid-cols-3 lg:col-span-7`}
            >
              <div>
                <label className="mb-1 block font-display text-xs text-cocoa">
                  Last period start (Day 1)
                </label>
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
                  min={20}
                  max={60}
                  className="cozy-input text-xs"
                  value={cycleLen}
                  onChange={(e) => setCycleLen(e.target.value)}
                />
              </div>
              <div>
                <label className="mb-1 block font-display text-xs text-cocoa">
                  Period length (days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  className="cozy-input text-xs"
                  value={periodLen}
                  onChange={(e) => setPeriodLen(e.target.value)}
                />
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1 sm:col-span-3">
                <p className="text-[11px] text-cocoa-300">
                  Every day in your Calendar automatically shows a soft dot matching its phase.
                </p>
                <button type="submit" className="cozy-btn !px-4 !py-1.5 text-xs">
                  Save &amp; sync cycle
                </button>
              </div>
            </form>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {PHASE_ORDER.map((id) => {
              const phase = CYCLE_PHASES[id];
              const isSelected = selectedPhaseId === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => setSelectedPhaseId(isSelected ? null : id)}
                  style={{ backgroundColor: phase.cardBg }}
                  className={`flex items-center justify-between rounded-2xl border px-3.5 py-3 text-left transition ${
                    isSelected
                      ? "border-cocoa-800 ring-2 ring-cocoa/30"
                      : "border-cocoa/20 hover:border-cocoa/45"
                  }`}
                >
                  <span className="inline-flex items-center gap-2 font-display text-xs text-cocoa-800">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-cocoa/30"
                      style={{ backgroundColor: phase.dotColor }}
                    />
                    {phase.name}
                  </span>
                  <span className="text-cocoa">{renderPhaseIcon(id)}</span>
                </button>
              );
            })}
          </div>

          {upcomingWindows.length > 0 && (
            <div className={beigeBox}>
              <div className="mb-2.5 flex items-center justify-between">
                <h3 className="font-display text-xs text-cocoa-800">
                  Calculated dates for your current cycle
                </h3>
                <span className="text-[11px] text-cocoa-300">
                  Based on {format(new Date(`${activeConfig.lastStartDateStr}T12:00:00`), "MMM d")} ·{" "}
                  {activeConfig.cycleLengthDays}-day cycle
                </span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {upcomingWindows.map((win, idx) => (
                  <div
                    key={`${win.phase.id}-${idx}`}
                    style={{ backgroundColor: win.phase.cardBg }}
                    className={`rounded-xl border p-2.5 ${
                      win.isCurrent ? "border-cocoa-800" : "border-cocoa/15"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="inline-flex items-center gap-1.5 font-display text-xs text-cocoa-800">
                        <span
                          className="h-2 w-2 rounded-full border border-cocoa/30"
                          style={{ backgroundColor: win.phase.dotColor }}
                        />
                        {win.phase.name.replace(" Phase", "")}
                      </span>
                      {win.isCurrent && (
                        <span className="rounded-full bg-[#f7dbe4] px-2 py-0.5 font-display text-[10px] text-cocoa-800">
                          Now
                        </span>
                      )}
                    </div>
                    <p className="mt-1 text-xs font-display text-cocoa">
                      {isSameDay(win.startDate, win.endDate)
                        ? format(win.startDate, "MMM d")
                        : `${format(win.startDate, "MMM d")} – ${format(win.endDate, "MMM d")}`}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="grid gap-4 md:grid-cols-2">
            {visiblePhases.map((phase) => {
              const items = [
                {
                  key: `${phase.id}-body`,
                  label: "What's going on inside our bodies?",
                  content: phase.whatHappensInBody,
                },
                {
                  key: `${phase.id}-eat`,
                  label: "What should you eat to support this phase?",
                  content: phase.whatToEat,
                },
                {
                  key: `${phase.id}-move`,
                  label: "What physical activities are appropriate for this stage?",
                  content: phase.physicalActivities,
                },
              ];

              return (
                <article
                  key={phase.id}
                  style={{ backgroundColor: phase.cardBg }}
                  className="space-y-3 rounded-3xl border border-cocoa/25 p-4 text-cocoa-800 shadow-cozy"
                >
                  <div className="flex items-center gap-2 border-b border-cocoa/15 pb-2.5">
                    <span
                      className="h-3 w-3 rounded-full border border-cocoa/30"
                      style={{ backgroundColor: phase.dotColor }}
                    />
                    <h3 className="font-display text-base text-cocoa-800">{phase.name}</h3>
                  </div>

                  <p className="text-xs font-display text-cocoa-800">{phase.durationSummary}</p>

                  <div className="space-y-2">
                    {items.map((it) => {
                      const isOpen = openGuideKey === it.key || Boolean(selectedPhaseId);
                      return (
                        <div
                          key={it.key}
                          className="rounded-2xl border border-cocoa/15 bg-cream-50/85 p-2.5"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              setOpenGuideKey((prev) => (prev === it.key ? null : it.key))
                            }
                            className="flex w-full items-center justify-between gap-2 text-left font-display text-xs text-cocoa-800"
                          >
                            <span>▸ {it.label}</span>
                            <span className="text-[11px] text-cocoa-300">
                              {isOpen ? "−" : "+"}
                            </span>
                          </button>
                          {isOpen && (
                            <p className="mt-1.5 text-xs leading-relaxed text-cocoa">
                              {it.content}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>

          <div className="grid gap-4 lg:grid-cols-12">
            <article className={`${beigeBox} space-y-2 lg:col-span-6`}>
              <h3 className="font-display text-sm text-cocoa-800">
                Bloating. Fatigue. Mood swings.
              </h3>
              <p className="text-xs leading-relaxed text-cocoa">
                Modern schedules are often built around a flat daily pace, while a natural cycle
                moves in waves across weeks. Noticing shifts in energy, focus, and sensitivity lets
                you plan rest and demanding tasks more gently instead of forcing the exact same pace
                every single day.
              </p>
            </article>

            <article className={`${beigeBox} space-y-2.5 lg:col-span-6`}>
              <div className="flex items-center gap-1.5">
                <HeartHandshake size={15} className="text-[#c97490]" />
                <h3 className="font-display text-sm text-cocoa-800">
                  Easing cramps &amp; pre-period low mood
                </h3>
              </div>

              <div className="space-y-2 text-xs text-cocoa">
                <div className="rounded-xl border border-cocoa/15 bg-[#fdf3f6] p-2.5">
                  <p className="font-display text-cocoa-800">For cramps:</p>
                  <p className="mt-0.5 leading-relaxed">
                    Apply gentle warmth (heating pad or warm bath) to your lower abdomen/lower back,
                    stay hydrated, ease back on excess caffeine and very salty foods, and pair
                    magnesium-rich foods with slow breathing.
                  </p>
                </div>

                <div className="rounded-xl border border-cocoa/15 bg-[#fdf3f6] p-2.5">
                  <p className="font-display text-cocoa-800">For pre-period sadness / low mood:</p>
                  <p className="mt-0.5 leading-relaxed">
                    Lower self-pressure in the late luteal days, get morning daylight and gentle
                    movement, eat steady balanced meals with complex carbs, and talk to a trusted
                    friend or healthcare professional if heavy mood symptoms persist.
                  </p>
                </div>
              </div>
            </article>
          </div>
        </div>
      </section>
    </div>
  );
}