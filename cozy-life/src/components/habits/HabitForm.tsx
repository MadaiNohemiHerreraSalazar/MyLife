import { useState, type FormEvent } from "react";
import { X } from "lucide-react";
import type { Habit } from "../../types";
import type { H } from "../../lib/Habits";

export const HABIT_COLORS = ["#7a9a3c", "#b8484f", "#e08a3c", "#5b8fb9", "#9b6bb0", "#d96f94", "#6b4535"];
const EMOJIS = ["💧", "🏃", "📖", "😴", "🧘", "🥗", "✍️", "🧹", "🦷", "🌿", "💊", "🎧"];
const DAYS = ["S", "M", "T", "W", "T", "F", "S"];

export function HabitForm({
  habit,
  onClose,
  onSave,
  onArchive,
  onDelete,
}: {
  habit: H | null; // null = creating
  onClose: () => void;
  onSave: (data: Omit<Habit, "createdAt">) => Promise<unknown> | void;
  onArchive?: () => Promise<unknown> | void;
  onDelete?: () => Promise<unknown> | void;
}) {
  const [name, setName] = useState(habit?.name ?? "");
  const [emoji, setEmoji] = useState(habit?.emoji ?? "🌿");
  const [color, setColor] = useState(habit?.color ?? HABIT_COLORS[0]);
  const [frequency, setFrequency] = useState<Habit["frequency"]>(habit?.frequency ?? "daily");
  const [weekdays, setWeekdays] = useState<number[]>(habit?.weekdays ?? []);
  const [busy, setBusy] = useState(false);

  const toggleDay = (d: number) =>
    setWeekdays((w) => (w.includes(d) ? w.filter((x) => x !== d) : [...w, d].sort()));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (!name.trim() || busy) return;
    setBusy(true);
    await onSave({
      name: name.trim(),
      emoji,
      color,
      frequency,
      weekdays: frequency === "daily" ? weekdays : [],
      archived: habit?.archived ?? false,
    });
    onClose();
  }

  async function run(fn?: () => Promise<unknown> | void) {
    if (!fn || busy) return;
    setBusy(true);
    await fn();
    onClose();
  }

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-cocoa-800/40 p-4" onClick={onClose}>
      <form onSubmit={submit} onClick={(e) => e.stopPropagation()} className="cozy-card w-full max-w-md overflow-hidden">
        <div className="dotted-bar flex items-center justify-between bg-leaf px-4 py-2 text-cream-50">
          <h3 className="font-display">{habit ? "Edit habit" : "New habit"}</h3>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 p-4">
          <div className="flex gap-2">
            <input
              className="cozy-input w-16 text-center text-xl"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value.slice(-2))}
              aria-label="Emoji"
            />
            <input
              className="cozy-input"
              placeholder="habit name (e.g. hydration)"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
              required
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {EMOJIS.map((e) => (
              <button key={e} type="button" onClick={() => setEmoji(e)} className="rounded-lg px-1.5 py-0.5 text-lg hover:bg-cream-200">
                {e}
              </button>
            ))}
          </div>

          <div className="flex gap-2">
            {HABIT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`color ${c}`}
                onClick={() => setColor(c)}
                className={`h-7 w-7 rounded-full border-2 ${color === c ? "border-cocoa-800 scale-110" : "border-transparent"}`}
                style={{ background: c }}
              />
            ))}
          </div>

          <div className="flex gap-2">
            {(["daily", "weekly"] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFrequency(f)}
                className={`flex-1 rounded-full border-2 border-cocoa/50 py-1.5 font-display text-sm ${
                  frequency === f ? "bg-leaf text-cream-50" : "bg-cream-100"
                }`}
              >
                {f === "daily" ? "Daily" : "Weekly (once a week)"}
              </button>
            ))}
          </div>

          {frequency === "daily" && (
            <div>
              <div className="flex gap-1.5">
                {DAYS.map((d, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => toggleDay(i)}
                    className={`h-9 w-9 rounded-full border-2 border-cocoa/40 font-display text-sm ${
                      weekdays.includes(i) ? "bg-leaf text-cream-50" : "bg-cream-100"
                    }`}
                  >
                    {d}
                  </button>
                ))}
              </div>
              <p className="mt-1 text-xs text-cocoa-300">No days selected = every day.</p>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-2">
            <div className="flex gap-3 text-sm">
              {habit && onArchive && (
                <button type="button" className="text-cocoa-300 underline" onClick={() => run(onArchive)}>
                  Archive
                </button>
              )}
              {habit && onDelete && (
                <button
                  type="button"
                  className="text-berry underline"
                  onClick={() => window.confirm(`Delete "${habit.name}" and its history?`) && run(onDelete)}
                >
                  Delete
                </button>
              )}
            </div>
            <button className="cozy-btn" disabled={busy}>
              Save
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}