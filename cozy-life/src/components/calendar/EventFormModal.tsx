import { useState, type FormEvent } from "react";
import { Timestamp } from "firebase/firestore";
import { format } from "date-fns";
import { Repeat, X } from "lucide-react";
import type { CalEvent, EventSource, WithId } from "../../types";

export const CALENDAR_COLORS = [
  { name: "Butter", hex: "#fde68a" },
  { name: "Leaf", hex: "#cfe2a8" },
  { name: "Sky", hex: "#bae6fd" },
  { name: "Lavender", hex: "#ddd6fe" },
  { name: "Peach", hex: "#fed7aa" },
  { name: "Rose", hex: "#fbcfe8" },
];

const DAY_BUTTONS = [
  { day: 0, label: "S" },
  { day: 1, label: "M" },
  { day: 2, label: "T" },
  { day: 3, label: "W" },
  { day: 4, label: "T" },
  { day: 5, label: "F" },
  { day: 6, label: "S" },
];

function toDateStr(ts?: Timestamp): string {
  if (!ts) return format(new Date(), "yyyy-MM-dd");
  return format(ts.toDate(), "yyyy-MM-dd");
}

function toTimeStr(ts?: Timestamp, fallback = "09:00"): string {
  if (!ts) return fallback;
  return format(ts.toDate(), "HH:mm");
}

function combineDateAndTime(dateStr: string, timeStr: string, endOfDay = false): Timestamp {
  const [y, m, d] = dateStr.split("-").map(Number);
  if (!timeStr) {
    return Timestamp.fromDate(
      endOfDay ? new Date(y, m - 1, d, 23, 59, 0) : new Date(y, m - 1, d, 0, 0, 0)
    );
  }
  const [hh, mm] = timeStr.split(":").map(Number);
  return Timestamp.fromDate(new Date(y, m - 1, d, hh || 0, mm || 0, 0));
}

export function EventFormModal({
  event,
  defaultDate,
  defaultStartTime,
  onClose,
  onSave,
  onDelete,
}: {
  event: WithId<CalEvent> | null;
  defaultDate: Date;
  defaultStartTime?: string;
  onClose: () => void;
  onSave: (data: Omit<CalEvent, "rrule" | "ref">) => Promise<unknown> | void;
  onDelete?: () => Promise<unknown> | void;
}) {
  const baseDateStr = format(defaultDate, "yyyy-MM-dd");

  const [title, setTitle] = useState(event?.title ?? "");
  const [dateStr, setDateStr] = useState(event ? toDateStr(event.start) : baseDateStr);
  const [allDay, setAllDay] = useState(event?.allDay ?? false);
  const [startTime, setStartTime] = useState(
    event ? toTimeStr(event.start, "09:00") : defaultStartTime ?? "09:00"
  );
  const [endTime, setEndTime] = useState(() => {
    if (event) return toTimeStr(event.end, "10:00");
    const base = defaultStartTime ?? "09:00";
    const [h, m] = base.split(":").map(Number);
    const totalMins = (h || 9) * 60 + (m || 0) + 30;
    const eh = String(Math.min(23, Math.floor(totalMins / 60))).padStart(2, "0");
    const em = String(totalMins % 60).padStart(2, "0");
    return `${eh}:${em}`;
  });
  const [repeatDays, setRepeatDays] = useState<number[]>(event?.repeatDays ?? []);
  const [color, setColor] = useState(event?.color ?? CALENDAR_COLORS[1].hex);
  const [notes, setNotes] = useState(event?.notes ?? "");
  const [busy, setBusy] = useState(false);

  function toggleDay(day: number) {
    setRepeatDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day].sort((a, b) => a - b)
    );
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);

    const startTs = allDay
      ? combineDateAndTime(dateStr, "00:00", false)
      : combineDateAndTime(dateStr, startTime, false);

    let endTs = allDay
      ? combineDateAndTime(dateStr, "23:59", true)
      : combineDateAndTime(dateStr, endTime, false);

    if (!allDay && endTs.toMillis() <= startTs.toMillis()) {
      endTs = Timestamp.fromMillis(startTs.toMillis() + 15 * 60 * 1000);
    }

    const source: EventSource = event?.source ?? "manual";

    await onSave({
      title: title.trim(),
      notes: notes.trim(),
      color,
      start: startTs,
      end: endTs,
      allDay,
      source,
      repeatDays,
    });
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-cocoa-800/40 p-3 sm:p-4"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="cozy-card flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden"
      >
        <div className="dotted-bar flex shrink-0 items-center justify-between bg-leaf px-4 py-2.5 text-cream-50">
          <h3 className="font-display">
            {event ? "Edit event or routine" : "New event or routine"}
          </h3>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3 overflow-y-auto p-4">
          <input
            className="cozy-input"
            placeholder="Title (e.g. Study, Workout, Reading)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-display text-xs text-cocoa">Start date</label>
              <input
                type="date"
                className="cozy-input"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                required
              />
            </div>

            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-sm text-cocoa">
                <input
                  type="checkbox"
                  checked={allDay}
                  onChange={(e) => setAllDay(e.target.checked)}
                  className="h-4 w-4 rounded accent-leaf"
                />
                All day
              </label>
            </div>
          </div>

          {!allDay && (
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block font-display text-xs text-cocoa">Start time</label>
                <input
                  type="time"
                  step="900"
                  className="cozy-input"
                  value={startTime}
                  onChange={(e) => setStartTime(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="mb-1 block font-display text-xs text-cocoa">End time</label>
                <input
                  type="time"
                  step="900"
                  className="cozy-input"
                  value={endTime}
                  onChange={(e) => setEndTime(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          {/* Repeat days for ongoing routines */}
          <div className="rounded-2xl border border-cocoa/15 bg-cream-100/70 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 font-display text-xs text-cocoa-800">
                <Repeat size={13} className="text-leaf-600" /> Repeat on days
              </span>
              <div className="flex gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setRepeatDays([1, 2, 3, 4, 5])}
                  className="rounded-full bg-cream-50 px-2 py-0.5 text-cocoa hover:bg-cream-200"
                >
                  Mon–Fri
                </button>
                <button
                  type="button"
                  onClick={() => setRepeatDays([0, 1, 2, 3, 4, 5, 6])}
                  className="rounded-full bg-cream-50 px-2 py-0.5 text-cocoa hover:bg-cream-200"
                >
                  Every day
                </button>
                {repeatDays.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setRepeatDays([])}
                    className="rounded-full bg-cream-50 px-2 py-0.5 text-berry hover:bg-cream-200"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1">
              {DAY_BUTTONS.map((b, idx) => {
                const active = repeatDays.includes(b.day);
                return (
                  <button
                    key={`${b.day}-${idx}`}
                    type="button"
                    onClick={() => toggleDay(b.day)}
                    className={`h-8 rounded-full font-display text-xs transition ${
                      active
                        ? "bg-leaf text-cream-50 shadow-cozy"
                        : "border border-cocoa/20 bg-cream-50 text-cocoa"
                    }`}
                  >
                    {b.label}
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] text-cocoa-300">
              {repeatDays.length === 0
                ? "Appears only on the selected date."
                : "Repeats on these weekdays at the same time."}
            </p>
          </div>

          <div>
            <span className="mb-1.5 block font-display text-xs text-cocoa">Block color</span>
            <div className="flex flex-wrap items-center gap-2.5">
              {CALENDAR_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.name}
                  aria-label={`Color ${c.name}`}
                  onClick={() => setColor(c.hex)}
                  className={`h-7 w-7 rounded-full border-2 transition ${
                    color === c.hex ? "scale-110 border-cocoa-800 shadow-cozy" : "border-cocoa/25"
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>

          <textarea
            rows={2}
            className="w-full rounded-2xl border-2 border-cocoa/40 bg-cream-50 px-3.5 py-2 text-sm outline-none focus:border-leaf"
            placeholder="Quick note (optional)..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />

          <div className="flex items-center justify-between pt-1">
            {event && onDelete ? (
              <button
                type="button"
                className="text-sm text-berry underline"
                onClick={async () => {
                  setBusy(true);
                  await onDelete();
                  onClose();
                }}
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
        </div>
      </form>
    </div>
  );
}