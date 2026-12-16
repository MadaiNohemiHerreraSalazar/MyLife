import { useState, type FormEvent } from "react";
import { Timestamp } from "firebase/firestore";
import { format } from "date-fns";
import { Repeat, X } from "lucide-react";
import type { Priority, Task, TaskStatus, WithId } from "../../types";

const DAY_BUTTONS = [
  { day: 0, label: "D" },
  { day: 1, label: "L" },
  { day: 2, label: "M" },
  { day: 3, label: "X" },
  { day: 4, label: "J" },
  { day: 5, label: "V" },
  { day: 6, label: "S" },
];

export function TaskRoutineModal({
  task,
  defaultDate,
  defaultTime,
  onClose,
  onSave,
}: {
  task: WithId<Task> | null;
  defaultDate: Date;
  defaultTime?: string;
  onClose: () => void;
  onSave: (data: Omit<Task, "order">) => Promise<unknown> | void;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [dateStr, setDateStr] = useState(
    task?.dueAt ? format(task.dueAt.toDate(), "yyyy-MM-dd") : format(defaultDate, "yyyy-MM-dd")
  );
  const [repeatTime, setRepeatTime] = useState(
    task?.repeatTime ?? defaultTime ?? "10:00"
  );
  const [hasTime, setHasTime] = useState(
    task ? Boolean(task.repeatTime || task.dueHasTime) : Boolean(defaultTime)
  );
  const [repeatDays, setRepeatDays] = useState<number[]>(task?.repeatDays ?? []);
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "medium");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "todo");
  const [description, setDescription] = useState(task?.description ?? "");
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

    const [y, m, d] = dateStr.split("-").map(Number);
    const [hh, mm] = (hasTime && repeatTime ? repeatTime : "12:00").split(":").map(Number);
    const dueTs = Timestamp.fromDate(new Date(y, m - 1, d, hh || 12, mm || 0, 0));

    await onSave({
      projectId: task?.projectId ?? null,
      title: title.trim(),
      description: description.trim(),
      priority,
      status,
      dueAt: dueTs,
      dueHasTime: hasTime,
      repeatDays,
      repeatTime: hasTime ? repeatTime : null,
      completedDates: task?.completedDates ?? [],
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-cocoa-800/40 p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="cozy-card w-full max-w-md overflow-hidden"
      >
        <div className="dotted-bar flex items-center justify-between bg-leaf px-4 py-2 text-cream-50">
          <h3 className="font-display">{task ? "Editar tarea / rutina" : "Nueva tarea o rutina"}</h3>
          <button type="button" onClick={onClose} aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3.5 p-4">
          <input
            className="cozy-input"
            placeholder="Tarea (ej. Revisar apuntes, Estirar 15m)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-display text-xs text-cocoa">Fecha</label>
              <input
                type="date"
                className="cozy-input"
                value={dateStr}
                onChange={(e) => setDateStr(e.target.value)}
                required
              />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="font-display text-xs text-cocoa">Horario</label>
                <label className="flex items-center gap-1 text-[11px] text-cocoa">
                  <input
                    type="checkbox"
                    checked={hasTime}
                    onChange={(e) => setHasTime(e.target.checked)}
                    className="rounded accent-leaf"
                  />
                  Activar
                </label>
              </div>
              <input
                type="time"
                step="900"
                disabled={!hasTime}
                className="cozy-input disabled:opacity-50"
                value={repeatTime}
                onChange={(e) => setRepeatTime(e.target.value)}
              />
            </div>
          </div>

          <div className="rounded-2xl border border-cocoa/15 bg-cream-100/70 p-3">
            <div className="mb-2 flex items-center justify-between">
              <span className="flex items-center gap-1.5 font-display text-xs text-cocoa-800">
                <Repeat size={13} className="text-leaf-600" /> Días de rutina
              </span>
              <div className="flex gap-1 text-[11px]">
                <button
                  type="button"
                  onClick={() => setRepeatDays([1, 2, 3, 4, 5])}
                  className="rounded-full bg-cream-50 px-2 py-0.5 text-cocoa hover:bg-cream-200"
                >
                  L–V
                </button>
                <button
                  type="button"
                  onClick={() => setRepeatDays([0, 1, 2, 3, 4, 5, 6])}
                  className="rounded-full bg-cream-50 px-2 py-0.5 text-cocoa hover:bg-cream-200"
                >
                  Todos
                </button>
              </div>
            </div>

            <div className="grid grid-cols-7 gap-1">
              {DAY_BUTTONS.map((b) => {
                const active = repeatDays.includes(b.day);
                return (
                  <button
                    key={b.day}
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
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-display text-xs text-cocoa">Prioridad</label>
              <select
                className="w-full rounded-full border-2 border-cocoa/40 bg-cream-50 px-3 py-2 text-sm outline-none focus:border-leaf"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                <option value="low">Baja</option>
                <option value="medium">Media</option>
                <option value="high">Alta</option>
                <option value="urgent">Urgente</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-display text-xs text-cocoa">Estado</label>
              <select
                className="w-full rounded-full border-2 border-cocoa/40 bg-cream-50 px-3 py-2 text-sm outline-none focus:border-leaf"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                <option value="todo">Por hacer</option>
                <option value="doing">En curso</option>
                <option value="done">Hecho</option>
              </select>
            </div>
          </div>

          <textarea
            rows={2}
            className="w-full rounded-2xl border-2 border-cocoa/40 bg-cream-50 px-3.5 py-2 text-sm outline-none focus:border-leaf"
            placeholder="Detalles (opcional)..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="flex justify-end pt-1">
            <button type="submit" className="cozy-btn" disabled={busy}>
              Guardar tarea
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}