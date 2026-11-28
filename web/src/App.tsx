import { HashRouter, Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useAuth } from "./store/auth";
import { Layout } from "./components/Layout";
import { Toaster } from "./components/Toaster";
import { Login } from "./pages/Login";
import { Dashboard } from "./pages/Dashboard";
import { Generate } from "./pages/Generate";
import { Jobs } from "./pages/Jobs";
import { Sessions } from "./pages/Sessions";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const apiKey = useAuth((s) => s.apiKey);
  const loc = useLocation();
  return apiKey ? <>{children}</> : <Navigate to="/login" replace state={{ from: loc.pathname }} />;
}

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route element={<RequireAuth><Layout /></RequireAuth>}>
          <Route index element={<Dashboard />} />
          <Route path="generate" element={<Generate />} />
          <Route path="jobs" element={<Jobs />} />
          <Route path="sessions" element={<Sessions />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <Toaster />
    </HashRouter>
  );
}
