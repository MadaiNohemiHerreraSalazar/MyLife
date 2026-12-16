import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  type User,
} from "firebase/auth";
import { auth } from "../lib/firebase";

interface AuthValue {
  user: User | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthValue>(null!);
export const useAuth = () => useContext(Ctx);

// Sign-ups are not exposed in the UI: create your single account in the Firebase console
// (Authentication > Users > Add user), then disable new sign-ups there.
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(
    () =>
      onAuthStateChanged(auth, (u) => {
        setUser(u);
        setLoading(false);
      }),
    []
  );

  return (
    <Ctx.Provider
      value={{
        user,
        loading,
        login: async (e, p) => void (await signInWithEmailAndPassword(auth, e, p)),
        logout: () => signOut(auth),
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
