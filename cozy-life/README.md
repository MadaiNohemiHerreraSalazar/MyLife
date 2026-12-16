# Cozy Life

Personal PWA: habits, projects, calendar (15-min grid), school and personal stuff.
React + Vite + Tailwind + Firebase (Auth, Firestore, Storage).

## Setup

1. Create a Firebase project. Enable **Authentication > Email/Password**, **Firestore** and **Storage**.
2. In Authentication > Users, add your own account, then disable new sign-ups.
3. `cp .env.example .env` and fill in the web app config values.
4. `npm install && npm run dev`
5. Deploy rules: `npx firebase-tools deploy --only firestore,storage`
6. Add `pwa-192.png` and `pwa-512.png` to `public/` (app icons) for installability.

## Structure

See `docs/SCHEMA.md` for the Firestore collections and how the calendar syncs.

```
src/
  lib/        firebase.ts, useCollection.ts (realtime CRUD hook)
  context/    AuthContext.tsx
  components/ layout/ (sidebar + bottom nav), ui/ (Window, ProgressBar)
  pages/      Dashboard, Login, (modules to come)
  types/      shared TypeScript types
```

## Roadmap (one module at a time)

1. Habits  2. Projects (Kanban)  3. Calendar (FullCalendar, 15-min slots, drag/resize, sync)
4. School  5. Personal: Board, Workout, Self-care, Diary, Expenses, Movies & Books, Wish list, Notes
