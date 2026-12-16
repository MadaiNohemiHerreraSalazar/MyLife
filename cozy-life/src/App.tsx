import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { AppLayout } from "./components/layout/AppLayout";
import Dashboard from "./pages/Dashboard";
import Login from "./pages/Login";
import ComingSoon from "./pages/ComingSoon";
import Habits from "./pages/Habits";
import Projects from "./pages/Projects";
import Calendar from "./pages/Calendar";
import School from "./pages/School";
import Personal from "./pages/Personal";

function Gate() {
  const { user, loading } = useAuth();
  if (loading) return <div className="grid h-full place-items-center font-display">Loading…</div>;
  if (!user) return <Login />;
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<Dashboard />} />
        <Route path="habits" element={<Habits />} />
        <Route path="projects" element={<Projects />} />
        <Route path="calendar" element={<Calendar />} />
        <Route path="school" element={<School />} />
        <Route path="personal" element={<Personal />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Gate />
      </BrowserRouter>
    </AuthProvider>
  );
}