import { useEffect, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  type QueryConstraint,
} from "firebase/firestore";
import { db } from "./firebase";
import { useAuth } from "../context/AuthContext";
import type { WithId } from "../types";

/** Real-time list + CRUD helpers for any collection under users/{uid}/{name}. */
export function useCollection<T extends object>(name: string, ...constraints: QueryConstraint[]) {
  const { user } = useAuth();
  const [items, setItems] = useState<WithId<T>[]>([]);
  const [loading, setLoading] = useState(true);

  // constraints are rebuilt each render, so key the effect on a stable string instead
  const key = constraints.map((c) => JSON.stringify(c)).join("|");

  useEffect(() => {
    if (!user) return;
    const q = query(collection(db, "users", user.uid, name), ...constraints);
    return onSnapshot(q, (snap) => {
      setItems(snap.docs.map((d) => ({ id: d.id, ...(d.data() as T) })));
      setLoading(false);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, name, key]);

  const base = () => collection(db, "users", user!.uid, name);

  return {
    items,
    loading,
    add: (data: T) => addDoc(base(), { ...data, createdAt: serverTimestamp(), updatedAt: serverTimestamp() }),
    set: (id: string, data: T) => setDoc(doc(base(), id), { ...data, updatedAt: serverTimestamp() }, { merge: true }),
    update: (id: string, data: Partial<T>) => updateDoc(doc(base(), id), { ...data, updatedAt: serverTimestamp() }),
    remove: (id: string) => deleteDoc(doc(base(), id)),
  };
}
