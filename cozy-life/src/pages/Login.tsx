import { useState, type FormEvent } from "react";
import { useAuth } from "../context/AuthContext";

export default function Login() {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");

  async function submit(e: FormEvent) {
    e.preventDefault();
    try {
      await login(email, password);
    } catch {
      setError("Couldn't sign in. Check your email and password.");
    }
  }

  return (
    <div className="grid h-full place-items-center p-4">
      <form onSubmit={submit} className="cozy-card w-full max-w-sm overflow-hidden">
        <div className="dotted-bar bg-berry px-4 py-3 text-center font-display text-lg text-cream-50">
          Welcome back!
        </div>
        <div className="space-y-3 p-5">
          <input className="cozy-input" type="email" placeholder="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
          <input className="cozy-input" type="password" placeholder="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
          {error && <p className="text-sm text-berry">{error}</p>}
          <button className="cozy-btn w-full">Sign in</button>
        </div>
      </form>
    </div>
  );
}
