import { useState, type FormEvent } from "react";
import { Timestamp } from "firebase/firestore";
import { format } from "date-fns";
import { Sparkles, X } from "lucide-react";
import type { Milestone, Priority, Project, Task, TaskStatus, WithId } from "../../types";

export const PROJECT_COLORS = ["#f19bb3", "#d96f94", "#b8484f", "#7a9a3c", "#5b8fb9", "#9b6bb0", "#e08a3c"];
const PROJECT_EMOJIS = ["🌷", "🌸", "🍓", "🎀", "✨", "🌿", "📚", "🎯", "🧁", "🌙"];

function toDateInputValue(ts: Timestamp | null | undefined): string {
  if (!ts) return "";
  return format(ts.toDate(), "yyyy-MM-dd");
}

function fromDateInputValue(val: string): Timestamp | null {
  if (!val) return null;
  const [y, m, d] = val.split("-").map(Number);
  return Timestamp.fromDate(new Date(y, m - 1, d, 12, 0, 0));
}

export function ProjectFormModal({
  project,
  onClose,
  onSave,
  onDelete,
}: {
  project: WithId<Project> | null;
  onClose: () => void;
  onSave: (data: Omit<Project, "createdAt" | "updatedAt">) => Promise<unknown> | void;
  onDelete?: () => Promise<unknown> | void;
}) {
  const [title, setTitle] = useState(project?.title ?? "");
  const [goal, setGoal] = useState(project?.goal ?? "");
  const [description, setDescription] = useState(project?.description ?? "");
  const [emoji, setEmoji] = useState(project?.emoji ?? "🌷");
  const [color, setColor] = useState(project?.color ?? "#f19bb3");
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || !goal.trim() || busy) return;
    setBusy(true);
    await onSave({
      title: title.trim(),
      goal: goal.trim(),
      description: description.trim(),
      emoji,
      color,
      archived: project?.archived ?? false,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-cocoa-800/40 p-4" onClick={onClose}>
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="cozy-card w-full max-w-md overflow-hidden">
        <div className="dotted-bar flex items-center justify-between bg-berry px-4 py-2 text-cream-50">
          <h3 className="flex items-center gap-1.5 font-display">
            <Sparkles size={15} /> {project ? "Edit project & goal" : "New project & goal"}
          </h3>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3.5 p-4">
          <p className="rounded-2xl bg-blush/40 px-3 py-2 text-xs italic text-berry-600">
            “A big dream becomes gentle steps when you give it love and a little time.” 🎀
          </p>

          <div className="flex gap-2">
            <input
              className="cozy-input w-16 text-center text-xl"
              value={emoji}
              onChange={(e) => setEmoji(e.target.value.slice(-2))}
              aria-label="Project emoji"
            />
            <input
              className="cozy-input"
              placeholder="Project name (e.g. Cozy Portfolio)"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              required
            />
          </div>

          <div className="flex flex-wrap gap-1">
            {PROJECT_EMOJIS.map((em) => (
              <button
                key={em}
                type="button"
                onClick={() => setEmoji(em)}
                className="rounded-lg px-1.5 py-0.5 text-lg hover:bg-blush/50"
              >
                {em}
              </button>
            ))}
          </div>

          <div>
            <label className="mb-1 block font-display text-xs text-berry-600">Main Goal (your finish line 🌸)</label>
            <input
              className="cozy-input"
              placeholder="What is the goal of this project?"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              required
            />
          </div>

          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Sweet little note</label>
            <textarea
              rows={2}
              className="w-full rounded-2xl border-2 border-cocoa/40 bg-cream-50 px-3.5 py-2 text-sm outline-none focus:border-berry"
              placeholder="Why does this matter to you?"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="flex items-center gap-2">
            <span className="font-display text-xs text-cocoa-300">Accent:</span>
            {PROJECT_COLORS.map((c) => (
              <button
                key={c}
                type="button"
                aria-label={`color ${c}`}
                onClick={() => setColor(c)}
                className={`h-6 w-6 rounded-full border-2 ${color === c ? "scale-110 border-cocoa-800" : "border-transparent"}`}
                style={{ background: c }}
              />
            ))}
          </div>

          <div className="flex items-center justify-between pt-2">
            {project && onDelete ? (
              <button
                type="button"
                className="text-sm text-berry underline"
                onClick={async () => {
                  if (!window.confirm(`Delete "${project.title}" and its milestones/tasks?`)) return;
                  setBusy(true);
                  await onDelete();
                  onClose();
                }}
              >
                Delete project
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="cozy-btn" disabled={busy}>
              Save goal 🌷
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export function MilestoneFormModal({
  projectId,
  milestone,
  onClose,
  onSave,
  onDelete,
}: {
  projectId: string;
  milestone: WithId<Milestone> | null;
  onClose: () => void;
  onSave: (data: Omit<Milestone, "createdAt">) => Promise<unknown> | void;
  onDelete?: () => Promise<unknown> | void;
}) {
  const [title, setTitle] = useState(milestone?.title ?? "");
  const [description, setDescription] = useState(milestone?.description ?? "");
  const [targetDate, setTargetDate] = useState(toDateInputValue(milestone?.targetDate));
  const [completed, setCompleted] = useState(milestone?.completed ?? false);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    await onSave({
      projectId,
      title: title.trim(),
      description: description.trim(),
      targetDate: fromDateInputValue(targetDate),
      order: milestone?.order ?? Date.now(),
      completed,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-cocoa-800/40 p-4" onClick={onClose}>
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="cozy-card w-full max-w-md overflow-hidden">
        <div className="dotted-bar flex items-center justify-between bg-blush-400 px-4 py-2 text-cocoa-800">
          <h3 className="font-display">{milestone ? "Edit milestone 🍓" : "New milestone 🍓"}</h3>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3.5 p-4">
          <input
            className="cozy-input"
            placeholder="Milestone (e.g. Finish wireframes)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />

          <input
            className="cozy-input"
            placeholder="Optional checkpoint note"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Target date</label>
            <input
              type="date"
              className="cozy-input"
              value={targetDate}
              onChange={(e) => setTargetDate(e.target.value)}
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-cocoa">
            <input
              type="checkbox"
              checked={completed}
              onChange={(e) => setCompleted(e.target.checked)}
              className="h-4 w-4 rounded accent-berry"
            />
            Milestone reached! ✨
          </label>

          <div className="flex items-center justify-between pt-2">
            {milestone && onDelete ? (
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
              Save milestone
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}

export function TaskFormModal({
  projects,
  milestones,
  defaultProjectId,
  defaultMilestoneId,
  task,
  onClose,
  onSave,
  onDelete,
}: {
  projects: WithId<Project>[];
  milestones: WithId<Milestone>[];
  defaultProjectId: string | null;
  defaultMilestoneId: string | null;
  task: WithId<Task> | null;
  onClose: () => void;
  onSave: (data: Omit<Task, "order">) => Promise<unknown> | void;
  onDelete?: () => Promise<unknown> | void;
}) {
  const [title, setTitle] = useState(task?.title ?? "");
  const [description, setDescription] = useState(task?.description ?? "");
  const [projectId, setProjectId] = useState<string>(task?.projectId ?? defaultProjectId ?? projects[0]?.id ?? "");
  const [milestoneId, setMilestoneId] = useState<string>(task?.milestoneId ?? defaultMilestoneId ?? "");
  const [status, setStatus] = useState<TaskStatus>(task?.status ?? "todo");
  const [priority, setPriority] = useState<Priority>(task?.priority ?? "medium");
  const [dueDate, setDueDate] = useState(toDateInputValue(task?.dueAt));
  const [busy, setBusy] = useState(false);

  const projectMilestones = milestones.filter((m) => m.projectId === projectId);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim() || busy) return;
    setBusy(true);
    await onSave({
      projectId: projectId || null,
      milestoneId: milestoneId || null,
      title: title.trim(),
      description: description.trim(),
      status,
      priority,
      dueAt: fromDateInputValue(dueDate),
      dueHasTime: false,
    });
    onClose();
  }

  return (
    <div className="fixed inset-0 z-30 grid place-items-center bg-cocoa-800/40 p-4" onClick={onClose}>
      <form onSubmit={handleSubmit} onClick={(e) => e.stopPropagation()} className="cozy-card w-full max-w-md overflow-hidden">
        <div className="dotted-bar flex items-center justify-between bg-leaf px-4 py-2 text-cream-50">
          <h3 className="font-display">{task ? "Edit task ✿" : "New task ✿"}</h3>
          <button type="button" onClick={onClose} aria-label="Close">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-3.5 p-4">
          <input
            className="cozy-input"
            placeholder="Task name (e.g. Draft landing section)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
            required
          />

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-display text-xs text-cocoa">Project</label>
              <select
                className="w-full rounded-full border-2 border-cocoa/40 bg-cream-50 px-3 py-2 text-sm outline-none focus:border-berry"
                value={projectId}
                onChange={(e) => {
                  setProjectId(e.target.value);
                  setMilestoneId("");
                }}
              >
                <option value="">No project</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.emoji} {p.title}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block font-display text-xs text-cocoa">Milestone</label>
              <select
                className="w-full rounded-full border-2 border-cocoa/40 bg-cream-50 px-3 py-2 text-sm outline-none focus:border-berry"
                value={milestoneId}
                onChange={(e) => setMilestoneId(e.target.value)}
              >
                <option value="">General project task</option>
                {projectMilestones.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.title}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="mb-1 block font-display text-xs text-cocoa">Status</label>
              <select
                className="w-full rounded-full border-2 border-cocoa/40 bg-cream-50 px-3 py-2 text-sm outline-none focus:border-berry"
                value={status}
                onChange={(e) => setStatus(e.target.value as TaskStatus)}
              >
                <option value="todo">Not started</option>
                <option value="doing">In progress</option>
                <option value="done">Done</option>
              </select>
            </div>

            <div>
              <label className="mb-1 block font-display text-xs text-cocoa">Priority</label>
              <select
                className="w-full rounded-full border-2 border-cocoa/40 bg-cream-50 px-3 py-2 text-sm outline-none focus:border-berry"
                value={priority}
                onChange={(e) => setPriority(e.target.value as Priority)}
              >
                <option value="low">Low</option>
                <option value="medium">Medium</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block font-display text-xs text-cocoa">Due date</label>
            <input type="date" className="cozy-input" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>

          <textarea
            rows={2}
            className="w-full rounded-2xl border-2 border-cocoa/40 bg-cream-50 px-3.5 py-2 text-sm outline-none focus:border-berry"
            placeholder="Small details or notes..."
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          <div className="flex items-center justify-between pt-2">
            {task && onDelete ? (
              <button
                type="button"
                className="text-sm text-berry underline"
                onClick={async () => {
                  setBusy(true);
                  await onDelete();
                  onClose();
                }}
              >
                Delete task
              </button>
            ) : (
              <span />
            )}
            <button type="submit" className="cozy-btn" disabled={busy}>
              Save task
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}