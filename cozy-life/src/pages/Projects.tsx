import { useMemo, useState } from "react";
import { format } from "date-fns";
import {
  Calendar,
  CheckCircle2,
  Circle,
  Columns3,
  Flag,
  FolderHeart,
  Pencil,
  Plus,
  Sparkles,
  Target,
} from "lucide-react";
import { useCollection } from "../lib/useCollection";
import { Band, ProgressBar } from "../components/ui/Window";
import {
  MilestoneFormModal,
  ProjectFormModal,
  TaskFormModal,
} from "../components/projects/ProjectModal";
import type { Milestone, Project, Task, TaskStatus, WithId } from "../types";

const SWEET_QUOTES = [
  "Step by sweet step, your goals bloom into reality 🌸",
  "No rush, no pressure — just gentle progress every day 🌷",
  "Every checked task is a little love letter to your future self 🎀",
  "Big goals love soft milestones and cozy focus ✨",
];

const STATUS_META: Record<TaskStatus, { label: string; pill: string }> = {
  todo: { label: "Not started", pill: "bg-cream-200 text-cocoa" },
  doing: { label: "In progress", pill: "bg-blush text-berry-600" },
  done: { label: "Done", pill: "bg-leaf-400/35 text-leaf-800" },
};

const PRIORITY_BADGE: Record<Task["priority"], string> = {
  low: "bg-cream-100 text-cocoa-300",
  medium: "bg-blush/50 text-berry-600",
  high: "bg-blush text-berry",
  urgent: "bg-berry text-cream-50",
};

export default function Projects() {
  const projectsCol = useCollection<Project>("projects");
  const milestonesCol = useCollection<Milestone>("milestones");
  const tasksCol = useCollection<Task>("tasks");

  const [view, setView] = useState<"goal" | "board">("goal");
  const [selectedProjectId, setSelectedProjectId] = useState<string>("all");
  const [quoteIdx] = useState(() => Math.floor(Math.random() * SWEET_QUOTES.length));

  const [projectModal, setProjectModal] = useState<WithId<Project> | "new" | null>(null);
  const [milestoneModal, setMilestoneModal] = useState<{
    projectId: string;
    milestone: WithId<Milestone> | null;
  } | null>(null);
  const [taskModal, setTaskModal] = useState<{
    task: WithId<Task> | null;
    projectId: string | null;
    milestoneId: string | null;
  } | null>(null);

  const projects = useMemo(
    () => projectsCol.items.filter((p) => !p.archived),
    [projectsCol.items]
  );

  const visibleProjects = useMemo(
    () => (selectedProjectId === "all" ? projects : projects.filter((p) => p.id === selectedProjectId)),
    [projects, selectedProjectId]
  );

  const milestonesByProject = useMemo(() => {
    const map = new Map<string, WithId<Milestone>[]>();
    for (const m of milestonesCol.items) {
      const list = map.get(m.projectId) ?? [];
      list.push(m);
      map.set(m.projectId, list);
    }
    for (const [, list] of map) {
      list.sort((a, b) => a.order - b.order);
    }
    return map;
  }, [milestonesCol.items]);

  const tasksByProject = useMemo(() => {
    const map = new Map<string, WithId<Task>[]>();
    for (const t of tasksCol.items) {
      if (!t.projectId) continue;
      const list = map.get(t.projectId) ?? [];
      list.push(t);
      map.set(t.projectId, list);
    }
    return map;
  }, [tasksCol.items]);

  async function toggleTaskStatus(task: WithId<Task>) {
    const next: TaskStatus = task.status === "done" ? "todo" : "done";
    await tasksCol.update(task.id, { status: next });
  }

  async function cycleTaskStatus(task: WithId<Task>) {
    const order: TaskStatus[] = ["todo", "doing", "done"];
    const next = order[(order.indexOf(task.status) + 1) % order.length];
    await tasksCol.update(task.id, { status: next });
  }

  async function toggleMilestoneDone(m: WithId<Milestone>) {
    await milestonesCol.update(m.id, { completed: !m.completed });
  }

  async function handleDeleteProject(proj: WithId<Project>) {
    const relatedMilestones = milestonesCol.items.filter((m) => m.projectId === proj.id);
    const relatedTasks = tasksCol.items.filter((t) => t.projectId === proj.id);
    await Promise.all([
      ...relatedMilestones.map((m) => milestonesCol.remove(m.id)),
      ...relatedTasks.map((t) => tasksCol.remove(t.id)),
    ]);
    await projectsCol.remove(proj.id);
    if (selectedProjectId === proj.id) setSelectedProjectId("all");
  }

  const allFilteredTasks = useMemo(() => {
    if (selectedProjectId === "all") return tasksCol.items;
    return tasksCol.items.filter((t) => t.projectId === selectedProjectId);
  }, [tasksCol.items, selectedProjectId]);

  const totalDoneTasks = allFilteredTasks.filter((t) => t.status === "done").length;

  return (
    <div className="space-y-4">
      {/* Header with soft pink cozy touches */}
      <header className="cozy-card-rose flex flex-wrap items-center justify-between gap-3 px-5 py-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl text-cocoa-800">Project planner 🌷</h1>
            <span className="cozy-pill-rose">
              <Sparkles size={12} /> Goal & Milestones
            </span>
          </div>
          <p className="text-sm italic text-berry-600">{SWEET_QUOTES[quoteIdx]}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            className="cozy-btn-rose"
            onClick={() =>
              setTaskModal({
                task: null,
                projectId: selectedProjectId !== "all" ? selectedProjectId : projects[0]?.id ?? null,
                milestoneId: null,
              })
            }
          >
            <Plus size={16} /> New task
          </button>
          <button className="cozy-btn" onClick={() => setProjectModal("new")}>
            <Plus size={16} /> New project
          </button>
        </div>
      </header>

      {/* View switcher & project filter strip */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setView("goal")}
            className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 font-display text-sm transition ${
              view === "goal"
                ? "border-berry/60 bg-blush text-berry-600 shadow-cozy"
                : "border-cocoa/30 bg-cream-50 text-cocoa hover:bg-cream-100"
            }`}
          >
            <Target size={15} /> By goal & milestones
          </button>
          <button
            type="button"
            onClick={() => setView("board")}
            className={`inline-flex items-center gap-1.5 rounded-full border-2 px-3.5 py-1.5 font-display text-sm transition ${
              view === "board"
                ? "border-berry/60 bg-blush text-berry-600 shadow-cozy"
                : "border-cocoa/30 bg-cream-50 text-cocoa hover:bg-cream-100"
            }`}
          >
            <Columns3 size={15} /> Board
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setSelectedProjectId("all")}
            className={`rounded-full px-3 py-1 font-display text-xs transition ${
              selectedProjectId === "all"
                ? "bg-leaf text-cream-50"
                : "bg-cream-100 text-cocoa hover:bg-blush/40"
            }`}
          >
            All ({projects.length})
          </button>
          {projects.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setSelectedProjectId(p.id)}
              className={`rounded-full px-3 py-1 font-display text-xs transition ${
                selectedProjectId === p.id
                  ? "bg-berry text-cream-50"
                  : "bg-cream-100 text-cocoa hover:bg-blush/40"
              }`}
            >
              {p.emoji} {p.title}
            </button>
          ))}
        </div>
      </div>

      {/* Overall progress ribbon */}
      {allFilteredTasks.length > 0 && (
        <div className="cozy-card flex flex-wrap items-center justify-between gap-3 px-4 py-3">
          <span className="font-display text-xs text-berry-600">
            💕 Overall task progress: {totalDoneTasks} / {allFilteredTasks.length} completed
          </span>
          <div className="w-44">
            <ProgressBar value={totalDoneTasks} max={allFilteredTasks.length} color="bg-blush-400" />
          </div>
        </div>
      )}

      {/* VIEW 1: GOAL -> MILESTONES -> TASKS */}
      {view === "goal" && (
        <div className="space-y-5">
          {visibleProjects.map((proj) => {
            const pMilestones = milestonesByProject.get(proj.id) ?? [];
            const pTasks = tasksByProject.get(proj.id) ?? [];
            const doneCount = pTasks.filter((t) => t.status === "done").length;

            return (
              <section key={proj.id} className="cozy-card overflow-hidden">
                {/* Project & Goal banner */}
                <div
                  className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-cocoa/15 px-5 py-4"
                  style={{ backgroundColor: `${proj.color}26` }}
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-2xl">{proj.emoji}</span>
                      <h2 className="font-display text-xl text-cocoa-800">{proj.title}</h2>
                      <span className="cozy-pill-rose">
                        <Flag size={12} /> Goal: {proj.goal}
                      </span>
                    </div>
                    {proj.description && <p className="text-xs text-cocoa">{proj.description}</p>}
                    <p className="text-[11px] italic text-berry-600">
                      “Little by little, a little becomes a lot.” 🌷
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      className="cozy-btn-rose !px-3 !py-1.5 text-xs"
                      onClick={() => setMilestoneModal({ projectId: proj.id, milestone: null })}
                    >
                      <Plus size={14} /> Milestone
                    </button>
                    <button
                      type="button"
                      aria-label={`Edit ${proj.title}`}
                      className="rounded-full border border-cocoa/30 bg-cream-50 p-2 text-cocoa hover:bg-blush/40"
                      onClick={() => setProjectModal(proj)}
                    >
                      <Pencil size={14} />
                    </button>
                  </div>
                </div>

                {/* Milestones & their tasks */}
                <div className="space-y-4 p-4 sm:p-5">
                  {pMilestones.map((m) => {
                    const mTasks = pTasks.filter((t) => t.milestoneId === m.id);
                    const mDone = mTasks.filter((t) => t.status === "done").length;

                    return (
                      <div
                        key={m.id}
                        className="rounded-2xl border-2 border-berry/25 bg-[#fff9fb] p-3.5"
                      >
                        <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => toggleMilestoneDone(m)}
                              className="text-berry hover:scale-105"
                              aria-label={`Toggle milestone ${m.title}`}
                            >
                              {m.completed ? <CheckCircle2 size={19} /> : <Circle size={19} />}
                            </button>
                            <div>
                              <span
                                className={`font-display text-sm ${
                                  m.completed ? "text-cocoa-300 line-through" : "text-cocoa-800"
                                }`}
                              >
                                {m.title}
                              </span>
                              {m.targetDate && (
                                <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-blush/50 px-2 py-0.5 text-[11px] text-berry-600">
                                  <Calendar size={11} /> {format(m.targetDate.toDate(), "MMM d")}
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-2">
                            <span className="text-xs text-cocoa-300">
                              {mDone}/{mTasks.length} tasks
                            </span>
                            <button
                              type="button"
                              className="rounded-full bg-blush/60 px-2.5 py-1 font-display text-xs text-berry-600 hover:bg-blush"
                              onClick={() =>
                                setTaskModal({ task: null, projectId: proj.id, milestoneId: m.id })
                              }
                            >
                              + Task
                            </button>
                            <button
                              type="button"
                              aria-label={`Edit milestone ${m.title}`}
                              className="p-1 text-cocoa-300 hover:text-berry"
                              onClick={() => setMilestoneModal({ projectId: proj.id, milestone: m })}
                            >
                              <Pencil size={13} />
                            </button>
                          </div>
                        </div>

                        {mTasks.length > 0 && (
                          <div className="mb-2.5">
                            <ProgressBar value={mDone} max={mTasks.length} color="bg-blush-400" />
                          </div>
                        )}

                        <ul className="divide-y divide-berry/10">
                          {mTasks.map((t) => (
                            <TaskRow
                              key={t.id}
                              task={t}
                              onToggle={() => toggleTaskStatus(t)}
                              onCycleStatus={() => cycleTaskStatus(t)}
                              onEdit={() =>
                                setTaskModal({
                                  task: t,
                                  projectId: t.projectId,
                                  milestoneId: t.milestoneId ?? null,
                                })
                              }
                            />
                          ))}
                          {mTasks.length === 0 && (
                            <li className="py-2 text-xs italic text-cocoa-300">
                              No tasks in this milestone yet — add a tiny step 💕
                            </li>
                          )}
                        </ul>
                      </div>
                    );
                  })}

                  {/* Tasks directly under project (not tied to a milestone) */}
                  {(() => {
                    const directTasks = pTasks.filter((t) => !t.milestoneId);
                    if (directTasks.length === 0 && pMilestones.length > 0) return null;
                    return (
                      <div className="rounded-2xl border-2 border-dashed border-cocoa/20 bg-cream-100/60 p-3.5">
                        <div className="mb-2 flex items-center justify-between">
                          <span className="font-display text-xs text-cocoa">
                            More steps toward “{proj.goal}”
                          </span>
                          <button
                            type="button"
                            className="text-xs font-display text-berry hover:underline"
                            onClick={() =>
                              setTaskModal({ task: null, projectId: proj.id, milestoneId: null })
                            }
                          >
                            + Add task
                          </button>
                        </div>
                        <ul className="divide-y divide-cocoa/10">
                          {directTasks.map((t) => (
                            <TaskRow
                              key={t.id}
                              task={t}
                              onToggle={() => toggleTaskStatus(t)}
                              onCycleStatus={() => cycleTaskStatus(t)}
                              onEdit={() =>
                                setTaskModal({
                                  task: t,
                                  projectId: t.projectId,
                                  milestoneId: t.milestoneId ?? null,
                                })
                              }
                            />
                          ))}
                          {directTasks.length === 0 && (
                            <li className="py-2 text-xs italic text-cocoa-300">
                              Start by adding a milestone or your first task 🌷
                            </li>
                          )}
                        </ul>
                      </div>
                    );
                  })()}

                  <div className="flex items-center justify-between pt-1 text-xs text-cocoa-300">
                    <span>
                      Milestones: {pMilestones.filter((m) => m.completed).length}/{pMilestones.length} · Tasks:{" "}
                      {doneCount}/{pTasks.length}
                    </span>
                    <span className="italic text-berry-600">You’ve got this, sweetheart 🎀</span>
                  </div>
                </div>
              </section>
            );
          })}

          {!projectsCol.loading && visibleProjects.length === 0 && (
            <div className="cozy-card-rose space-y-3 p-8 text-center">
              <FolderHeart className="mx-auto text-berry" size={32} />
              <h2 className="font-display text-lg text-cocoa-800">No projects yet, little star ✨</h2>
              <p className="mx-auto max-w-md text-sm text-cocoa">
                Create a project with a clear <strong>Goal</strong>, break it into <strong>Milestones</strong>, and check off cozy <strong>Tasks</strong> along the way.
              </p>
              <button type="button" className="cozy-btn" onClick={() => setProjectModal("new")}>
                <Plus size={16} /> Create first project
              </button>
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: KANBAN BOARD */}
      {view === "board" && (
        <div className="grid gap-4 md:grid-cols-3">
          {(["todo", "doing", "done"] as const).map((colStatus) => {
            const colTasks = allFilteredTasks.filter((t) => t.status === colStatus);
            const bandTone = colStatus === "doing" ? "pink" : "gray";

            return (
              <div key={colStatus} className="space-y-3">
                <Band tone={bandTone}>
                  {STATUS_META[colStatus].label} ({colTasks.length})
                </Band>
                <div className="cozy-card space-y-2.5 p-3">
                  {colTasks.map((t) => {
                    const proj = projects.find((p) => p.id === t.projectId);
                    const ms = milestonesCol.items.find((m) => m.id === t.milestoneId);

                    return (
                      <div
                        key={t.id}
                        className="rounded-2xl border-2 border-cocoa/15 bg-cream-50 p-3 transition hover:border-berry/40"
                      >
                        <div className="mb-1.5 flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => cycleTaskStatus(t)}
                            className={`rounded-full px-2.5 py-0.5 font-display text-[11px] ${STATUS_META[t.status].pill}`}
                          >
                            {STATUS_META[t.status].label}
                          </button>
                          <button
                            type="button"
                            aria-label={`Edit ${t.title}`}
                            className="text-cocoa-300 hover:text-berry"
                            onClick={() =>
                              setTaskModal({
                                task: t,
                                projectId: t.projectId,
                                milestoneId: t.milestoneId ?? null,
                              })
                            }
                          >
                            <Pencil size={13} />
                          </button>
                        </div>

                        <p
                          className={`font-display text-sm ${
                            t.status === "done" ? "text-cocoa-300 line-through" : "text-cocoa-800"
                          }`}
                        >
                          {t.title}
                        </p>

                        <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                          {proj && (
                            <span className="cozy-pill-rose">
                              {proj.emoji} {proj.title}
                            </span>
                          )}
                          {ms && (
                            <span className="rounded-full bg-cream-200 px-2 py-0.5 text-cocoa">
                              🎯 {ms.title}
                            </span>
                          )}
                          <span className={`rounded-full px-2 py-0.5 font-display ${PRIORITY_BADGE[t.priority]}`}>
                            {t.priority}
                          </span>
                          {t.dueAt && (
                            <span className="text-cocoa-300">{format(t.dueAt.toDate(), "MMM d")}</span>
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {colTasks.length === 0 && (
                    <p className="py-6 text-center text-xs italic text-cocoa-300">
                      Soft & empty here 🌸
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modals */}
      {projectModal && (
        <ProjectFormModal
          project={projectModal === "new" ? null : projectModal}
          onClose={() => setProjectModal(null)}
          onSave={(data) =>
            projectModal === "new"
              ? projectsCol.add({ ...data, archived: false })
              : projectsCol.update(projectModal.id, data)
          }
          onDelete={projectModal !== "new" ? () => handleDeleteProject(projectModal) : undefined}
        />
      )}

      {milestoneModal && (
        <MilestoneFormModal
          projectId={milestoneModal.projectId}
          milestone={milestoneModal.milestone}
          onClose={() => setMilestoneModal(null)}
          onSave={(data) =>
            milestoneModal.milestone
              ? milestonesCol.update(milestoneModal.milestone.id, data)
              : milestonesCol.add(data)
          }
          onDelete={
            milestoneModal.milestone
              ? () => milestonesCol.remove(milestoneModal.milestone!.id)
              : undefined
          }
        />
      )}

      {taskModal && (
        <TaskFormModal
          projects={projects}
          milestones={milestonesCol.items}
          defaultProjectId={taskModal.projectId}
          defaultMilestoneId={taskModal.milestoneId}
          task={taskModal.task}
          onClose={() => setTaskModal(null)}
          onSave={(data) => {
            if (taskModal.task) {
              return tasksCol.update(taskModal.task.id, data);
            }
            return tasksCol.add({ ...data, order: tasksCol.items.length });
          }}
          onDelete={taskModal.task ? () => tasksCol.remove(taskModal.task!.id) : undefined}
        />
      )}
    </div>
  );
}

function TaskRow({
  task,
  onToggle,
  onCycleStatus,
  onEdit,
}: {
  task: WithId<Task>;
  onToggle: () => void;
  onCycleStatus: () => void;
  onEdit: () => void;
}) {
  const isDone = task.status === "done";
  return (
    <li className="flex items-center justify-between gap-2 py-2 text-sm">
      <div className="flex min-w-0 items-center gap-2.5">
        <button
          type="button"
          onClick={onToggle}
          aria-label={`Mark ${task.title} as ${isDone ? "not started" : "done"}`}
          className="shrink-0 text-berry hover:scale-105"
        >
          {isDone ? <CheckCircle2 size={18} className="text-leaf-600" /> : <Circle size={18} />}
        </button>
        <span className={`truncate ${isDone ? "text-cocoa-300 line-through" : "text-cocoa-800"}`}>
          {task.title}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={onCycleStatus}
          className={`rounded-full px-2 py-0.5 font-display text-[11px] ${STATUS_META[task.status].pill}`}
        >
          {STATUS_META[task.status].label}
        </button>
        <span className={`hidden rounded-full px-2 py-0.5 text-[11px] sm:inline-block ${PRIORITY_BADGE[task.priority]}`}>
          {task.priority}
        </span>
        {task.dueAt && (
          <span className="text-xs text-cocoa-300">{format(task.dueAt.toDate(), "MMM d")}</span>
        )}
        <button
          type="button"
          aria-label={`Edit task ${task.title}`}
          onClick={onEdit}
          className="p-1 text-cocoa-300 hover:text-berry"
        >
          <Pencil size={13} />
        </button>
      </div>
    </li>
  );
}