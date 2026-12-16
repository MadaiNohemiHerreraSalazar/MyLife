import type { Timestamp } from "firebase/firestore";

export type WithId<T> = T & { id: string };

export interface Habit {
  name: string;
  emoji: string;
  frequency: "daily" | "weekly";
  weekdays: number[];
  color: string;
  archived: boolean;
  createdAt?: Timestamp;
}

export interface HabitLog {
  habitId: string;
  date: string;
  done: boolean;
}

export type Priority = "low" | "medium" | "high" | "urgent";
export type TaskStatus = "todo" | "doing" | "done";

export interface Project {
  title: string;
  goal: string;
  emoji: string;
  description: string;
  color: string;
  archived: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface Milestone {
  projectId: string;
  title: string;
  description: string;
  targetDate: Timestamp | null;
  order: number;
  completed: boolean;
  createdAt?: Timestamp;
}

export interface Task {
  projectId: string | null;
  milestoneId?: string | null;
  title: string;
  description: string;
  priority: Priority;
  status: TaskStatus;
  order: number;
  dueAt: Timestamp | null;
  dueHasTime: boolean;
  /** 0 = Sun, 1 = Mon, ..., 6 = Sat for recurring routines */
  repeatDays?: number[];
  /** Optional "HH:mm" time slot for recurring tasks */
  repeatTime?: string | null;
  /** Dates ("yyyy-MM-dd") when a recurring task was completed */
  completedDates?: string[];
}

export type EventSource =
  | "manual"
  | "task"
  | "milestone"
  | "assignment"
  | "exam"
  | "workout"
  | "selfcare";

export interface CalEvent {
  title: string;
  notes: string;
  color: string;
  start: Timestamp;
  end: Timestamp;
  allDay: boolean;
  source: EventSource;
  ref: { collection: string; id: string } | null;
  rrule: string | null;
  /** 0 = Sun, 1 = Mon, ..., 6 = Sat for recurring routines */
  repeatDays?: number[];
}