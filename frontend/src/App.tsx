import { BrowserRouter, Routes, Route, Navigate, useNavigate } from "react-router-dom";
import React, { Suspense, lazy, useEffect } from "react";
import Navbar from "./components/Navbar";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { onForegroundMessage } from "./utils/notifications";
import OfflineIndicator from "./components/OfflineIndicator";
import FitCoach from "./components/FitCoach";
import "./App.css";

const Home        = lazy(() => import("./pages/Home"));
const Mindfulness = lazy(() => import("./pages/Mindfulness"));
const Nutrition   = lazy(() => import("./pages/Nutrition"));
const Profile     = lazy(() => import("./pages/Profile"));
const Progress    = lazy(() => import("./pages/Progress"));
const Workout     = lazy(() => import("./pages/Workout"));
const Login        = lazy(() => import("./pages/Login"));
const Register     = lazy(() => import("./pages/Register"));
const Social       = lazy(() => import("./pages/Social"));

function Loading() {
  return (
    <div style={{ display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", minHeight:"60vh", gap:16 }}>
      <div className="spinner" />
      <p style={{ color:"var(--text-muted)", fontSize:13 }}>Loading...</p>
    </div>
  );
}

// After login, redirect new users to /profile, returning users to /
function AuthRedirect() {
  const { isAuthenticated, isInitialized, isNewUser, clearNewUser } = useAuth() as any;
  const navigate = useNavigate();
  useEffect(() => {
    if (!isInitialized || !isAuthenticated) return;
    if (isNewUser) {
      clearNewUser();
      navigate("/profile", { replace: true });
    }
  }, [isAuthenticated, isInitialized, isNewUser]);
  return null;
}

function PrivateRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitialized } = useAuth() as any;
  if (!isInitialized) return <Loading />;
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function PublicRoute({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isInitialized, isNewUser } = useAuth() as any;
  if (!isInitialized) return <Loading />;
  if (isAuthenticated) return <Navigate to={isNewUser ? "/profile" : "/"} replace />;
  return <>{children}</>;
}

// ── Foreground push notification toast ───────────────────
function NotificationToast() {
  const [toast, setToast] = React.useState<{ title: string; body: string } | null>(null);
  const { isAuthenticated } = useAuth() as any;

  useEffect(() => {
    if (!isAuthenticated) return;
    let unsub: (() => void) | undefined;
    onForegroundMessage(payload => {
      setToast(payload);
      setTimeout(() => setToast(null), 5000);
    }).then(fn => { unsub = fn; });
    return () => { unsub?.(); };
  }, [isAuthenticated]);

  if (!toast) return null;
  return (
    <div style={{
      position: "fixed", top: 80, right: 20, zIndex: 9999,
      background: "var(--bg-card)", border: "1px solid rgba(61,220,132,0.4)",
      borderRadius: 14, padding: "14px 18px", maxWidth: 320,
      boxShadow: "0 8px 32px rgba(0,0,0,0.5)", animation: "fadeSlideDown 0.3s ease",
      display: "flex", alignItems: "flex-start", gap: 12,
    }}>
      <span style={{ fontSize: 20 }}>🔔</span>
      <div>
        <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text-primary)" }}>{toast.title}</div>
        <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 3 }}>{toast.body}</div>
      </div>
      <button onClick={() => setToast(null)} style={{ marginLeft: "auto", background: "none", border: "none", color: "var(--text-muted)", cursor: "pointer", fontSize: 16, padding: 0 }}>✕</button>
    </div>
  );
}

// ── Global keyboard shortcuts ────────────────────────────
function KeyboardShortcuts() {
  const { isAuthenticated } = useAuth() as any;
  const navigate = useNavigate();
  const [showHelp, setShowHelp] = React.useState(false);

  useEffect(() => {
    if (!isAuthenticated) return;
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      switch (e.key.toLowerCase()) {
        case "n": navigate("/nutrition"); break;
        case "w": navigate("/workout"); break;
        case "p": navigate("/progress"); break;
        case "h": navigate("/"); break;
        case "m": navigate("/mindfulness"); break;
        case "s": navigate("/social"); break;
        case "?": setShowHelp(h => !h); break;
        case "escape": setShowHelp(false); break;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [isAuthenticated, navigate]);

  if (!showHelp) return (
    isAuthenticated ? (
      <div title="Keyboard shortcuts (?)" onClick={() => setShowHelp(true)}
        style={{ position:"fixed", bottom:24, right:24, zIndex:900, width:36, height:36,
          background:"var(--bg-card)", border:"1px solid var(--border)", borderRadius:"50%",
          display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer",
          fontSize:14, color:"var(--text-muted)", transition:"var(--transition)" }}
        onMouseEnter={e=>(e.currentTarget.style.borderColor="var(--accent)")}
        onMouseLeave={e=>(e.currentTarget.style.borderColor="var(--border)")}>
        ?
      </div>
    ) : null
  );

  return (
    <div className="modal-overlay" onClick={() => setShowHelp(false)}>
      <div className="modal-card" style={{ maxWidth:360 }} onClick={e=>e.stopPropagation()}>
        <div style={{ fontFamily:"var(--font-display)", fontSize:18, fontWeight:800, marginBottom:20 }}>
          ⌨️ Keyboard Shortcuts
        </div>
        {[
          ["H","Home"], ["N","Nutrition"], ["W","Workout"],
          ["P","Progress"], ["M","Mindfulness"], ["S","Social"], ["?","Toggle this help"],
        ].map(([k,v]) => (
          <div key={k} style={{ display:"flex", justifyContent:"space-between", alignItems:"center",
            padding:"10px 0", borderBottom:"1px solid var(--border)" }}>
            <span style={{ fontSize:14, color:"var(--text-secondary)" }}>{v}</span>
            <kbd style={{ background:"var(--bg-card-2)", border:"1px solid var(--border)",
              borderRadius:6, padding:"3px 10px", fontSize:13, fontFamily:"monospace",
              color:"var(--accent)" }}>{k}</kbd>
          </div>
        ))}
        <button onClick={() => setShowHelp(false)} className="secondary-btn" style={{ marginTop:16 }}>Close</button>
      </div>
    </div>
  );
}

function App() {
  return (
    <AuthProvider>
        <BrowserRouter>
          <AuthRedirect />
          <NotificationToast />
          <KeyboardShortcuts />
          <OfflineIndicator />
          <FitCoach />
          <Navbar />
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/login"    element={<PublicRoute><Login /></PublicRoute>} />
              <Route path="/register" element={<PublicRoute><Register /></PublicRoute>} />
              <Route path="/"              element={<PrivateRoute><Home /></PrivateRoute>} />
              <Route path="/workout"       element={<PrivateRoute><Workout /></PrivateRoute>} />
              <Route path="/nutrition"     element={<PrivateRoute><Nutrition /></PrivateRoute>} />
              <Route path="/progress"      element={<PrivateRoute><Progress /></PrivateRoute>} />
              <Route path="/mindfulness"   element={<PrivateRoute><Mindfulness /></PrivateRoute>} />
              <Route path="/profile"       element={<PrivateRoute><Profile /></PrivateRoute>} />
              <Route path="/social"        element={<PrivateRoute><Social /></PrivateRoute>} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </BrowserRouter>
      </AuthProvider>
  );
}

export default App;
