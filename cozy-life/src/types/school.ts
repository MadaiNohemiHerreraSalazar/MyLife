import type { Timestamp } from "firebase/firestore";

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
  title: string;
  status: AssignmentStatus;
  dueDate?: Timestamp | null;
  score?: number | null;
  maxScore?: number | null;
  weight?: number | null; // optional % weight for weighted average
  notes?: string;
  createdAt?: Timestamp;
}

export interface Exam {
  courseId: string;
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
  title: string;
  content: string;
  tags?: string[];
  updatedAt?: Timestamp;
  createdAt?: Timestamp;
}