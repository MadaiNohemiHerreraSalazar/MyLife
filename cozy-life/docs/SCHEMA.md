# Firestore schema

Everything is namespaced under `users/{uid}` so the security rules can be a single line
(`request.auth.uid == uid`). All timestamps are Firestore `Timestamp`s.
Every doc also carries `createdAt` and `updatedAt`.

```
users/{uid}
 ├─ habits/{habitId}
 │    name, emoji, frequency: "daily" | "weekly", weekdays: number[] (0-6),
 │    color, archived: boolean
 │
 ├─ habitLogs/{habitId}_{yyyy-MM-dd}   // flat, so "today" and streaks are one query
 │    habitId, date: "yyyy-MM-dd", done: true
 │
 ├─ projects/{projectId}
 │    title, description, color, archived
 │    └─ (tasks are a top-level collection so they can be queried across projects)
 │
 ├─ tasks/{taskId}
 │    projectId, title, description, priority: "low"|"medium"|"high"|"urgent",
 │    status: "todo"|"doing"|"done", order: number,
 │    dueAt: Timestamp | null, dueHasTime: boolean
 │
 ├─ courses/{courseId}
 │    name, teacher, color, targetGrade
 │    ├─ assignments/{id}   title, dueAt, done, grade, weight
 │    ├─ exams/{id}         title, date: Timestamp, grade, weight
 │    └─ notes/{id}         title, body
 │
 ├─ events/{eventId}                  // the calendar: single source of truth
 │    title, notes, color,
 │    start: Timestamp, end: Timestamp, allDay: boolean,   // 15-min precision
 │    source: "manual" | "task" | "assignment" | "exam" | "workout" | "selfcare",
 │    ref: { collection: string, id: string } | null,      // link back to origin
 │    rrule: string | null                                 // e.g. "FREQ=WEEKLY;BYDAY=MO,WE"
 │
 ├─ photos/{photoId}
 │    title, caption, storagePath, url, width, height, createdAt
 │
 ├─ workouts/{workoutId}
 │    name, weekday: number | null, muscleGroup: string,
 │    exercises: [{ name, sets, reps, weight }]
 │
 ├─ selfcare/{routineId}
 │    name, period: "morning"|"night"|"weekly",
 │    items: [{ id, label }], doneToday: { [yyyy-MM-dd]: string[] }
 │
 ├─ diary/{yyyy-MM-dd}
 │    date, mood: 1-5, body
 │
 ├─ transactions/{id}
 │    type: "income"|"expense", amount: number (cents), category, note, date: Timestamp
 │
 ├─ media/{id}
 │    kind: "movie"|"book", title, creator, status: "queue"|"done",
 │    rating: 0-5, review, finishedAt
 │
 ├─ wishlist/{id}
 │    name, url, price: number (cents), priority, bought: boolean
 │
 └─ notes/{id}
      body, color, pinned
```

## How the calendar syncs

The calendar only reads `events`. Other modules **write a linked event** when something has a date:

| Origin                | Event fields                                                    |
| --------------------- | --------------------------------------------------------------- |
| Task with `dueAt`     | `source: "task"`, `ref: {collection:"tasks", id}`               |
| Assignment / exam     | `source: "assignment"` / `"exam"`, `ref` to the course sub-doc  |
| Workout "Schedule" btn| `source: "workout"`, `ref` to the workout, chosen start + end   |
| Self-care "Sync" btn  | `source: "selfcare"`, `rrule` for recurring blocks              |

Editing or deleting the origin updates/deletes the event with the same `ref` (see `src/lib/calendarSync.ts`).
Dragging/resizing an event of source `task`/`assignment` writes the new time back to the origin.
