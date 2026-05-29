import { useState, type FormEvent, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

const API = import.meta.env.VITE_API_URL;

// ── Forgot Password inline flow ───────────────────────────
function ForgotPassword({ onBack, onSuccess }: {
  onBack: () => void;
  onSuccess: (token: string, user: unknown) => void;
}) {
  const [step, setStep]           = useState<1 | 2>(1);
  const [email, setEmail]         = useState("");
  const [emailSent, setEmailSent] = useState(false);
  const [devCode, setDevCode]     = useState(""); // only populated when no email service
  const [code, setCode]           = useState("");
  const [newPwd, setNewPwd]       = useState("");
  const [confirmPwd, setConfirmPwd] = useState("");
  const [loading, setLoading]     = useState(false);
  const [error, setError]         = useState("");

  const handleRequestCode = async (e: FormEvent) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      const res  = await fetch(`${API}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Request failed");
      setEmailSent(data.emailSent);
      setDevCode(data.devCode || "");
      setStep(2);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to send reset code");
    } finally { setLoading(false); }
  };

  const handleReset = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (newPwd !== confirmPwd) { setError("Passwords don't match"); return; }
    if (newPwd.length < 6)    { setError("Password must be at least 6 characters"); return; }
    setLoading(true);
    try {
      const res  = await fetch(`${API}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim(), code: code.trim(), newPassword: newPwd }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.message || "Reset failed");
      onSuccess(data.token, data.user);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reset failed");
    } finally { setLoading(false); }
  };

  return (
    <>
      <button onClick={onBack} style={{
        background:"none", border:"none", color:"var(--text-secondary)",
        cursor:"pointer", fontSize:13, padding:"0 0 18px",
        fontFamily:"var(--font-body)", display:"flex", alignItems:"center", gap:6,
      }}>
        ← Back to Sign In
      </button>

      <div style={{ fontFamily:"var(--font-display)", fontSize:22, fontWeight:800,
        color:"var(--text-primary)", marginBottom:6 }}>
        {step === 1 ? "🔑 Forgot Password?" : "🔒 Set New Password"}
      </div>
      <div style={{ fontSize:13, color:"var(--text-secondary)", marginBottom:24, lineHeight:1.6 }}>
        {step === 1
          ? "Enter your registered email and we'll send you a 6-digit reset code."
          : emailSent
            ? `A reset code was sent to ${email}. Check your inbox (and spam folder).`
            : "No email service is configured — your reset code is shown below."}
      </div>

      {error && (
        <div style={{
          background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.25)",
          borderRadius:10, padding:"11px 14px", color:"#ef4444", fontSize:13, marginBottom:16,
        }}>⚠️ {error}</div>
      )}

      {/* ── Step 1: email input ── */}
      {step === 1 && (
        <form onSubmit={handleRequestCode} style={{ display:"flex", flexDirection:"column", gap:16 }}>
          <div>
            <label>Registered Email</label>
            <input
              type="email" value={email} onChange={e => setEmail(e.target.value)}
              required placeholder="you@gmail.com" autoComplete="email"
            />
          </div>
          <button type="submit" disabled={loading} className="primary-btn"
            style={{ width:"100%", marginTop:4, padding:"13px", fontSize:14 }}>
            {loading ? "Sending code…" : "Send Reset Code"}
          </button>
        </form>
      )}

      {/* ── Step 2: code + new password ── */}
      {step === 2 && (
        <form onSubmit={handleReset} style={{ display:"flex", flexDirection:"column", gap:16 }}>

          {/* Dev mode: show code on screen when no email configured */}
          {devCode && (
            <div style={{
              background:"rgba(245,158,11,0.1)", border:"1px solid rgba(245,158,11,0.3)",
              borderRadius:12, padding:"16px 18px", textAlign:"center",
            }}>
              <div style={{ fontSize:11, fontWeight:700, color:"#f59e0b",
                textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>
                Dev Mode — Reset Code (configure EMAIL_USER to send via email)
              </div>
              <div style={{ fontFamily:"var(--font-display)", fontSize:44, fontWeight:900,
                letterSpacing:14, color:"#f59e0b", fontVariantNumeric:"tabular-nums" }}>
                {devCode}
              </div>
            </div>
          )}

          {/* Email sent confirmation */}
          {emailSent && (
            <div style={{
              background:"rgba(5,150,105,0.1)", border:"1px solid rgba(5,150,105,0.3)",
              borderRadius:12, padding:"14px 16px", display:"flex", alignItems:"center", gap:10,
            }}>
              <span style={{ fontSize:20 }}>📧</span>
              <div>
                <div style={{ fontWeight:700, fontSize:13, color:"var(--accent)" }}>Email sent!</div>
                <div style={{ fontSize:12, color:"var(--text-secondary)", marginTop:2 }}>
                  Check <strong>{email}</strong> — code expires in 15 minutes.
                </div>
              </div>
            </div>
          )}

          <div>
            <label>6-Digit Reset Code</label>
            <input
              type="text" value={code} onChange={e => setCode(e.target.value.replace(/\D/g,""))}
              required placeholder="######" maxLength={6}
              style={{ letterSpacing:8, textAlign:"center", fontSize:22, fontWeight:700 }}
            />
          </div>
          <div>
            <label>New Password</label>
            <input
              type="password" value={newPwd} onChange={e => setNewPwd(e.target.value)}
              required placeholder="Min 6 characters" autoComplete="new-password"
            />
          </div>
          <div>
            <label>Confirm New Password</label>
            <input
              type="password" value={confirmPwd} onChange={e => setConfirmPwd(e.target.value)}
              required placeholder="Repeat new password" autoComplete="new-password"
            />
          </div>

          <button type="submit" disabled={loading} className="primary-btn"
            style={{ width:"100%", marginTop:4, padding:"13px", fontSize:14 }}>
            {loading ? "Resetting…" : "Reset Password & Sign In"}
          </button>
          <button type="button" onClick={() => { setStep(1); setDevCode(""); setCode(""); setError(""); }}
            className="secondary-btn" style={{ marginTop:0, fontSize:13 }}>
            ← Request a New Code
          </button>
        </form>
      )}
    </>
  );
}

// ── Main Login Page ───────────────────────────────────────
export default function Login() {
  const { login } = useAuth() as any;
  const navigate  = useNavigate();

  const [form, setForm]         = useState({ email: "", password: "" });
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [showForgot, setShowForgot] = useState(false);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) =>
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(""); setLoading(true);
    try {
      await login(form);
      navigate("/", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Login failed. Check your credentials.");
    } finally { setLoading(false); }
  };

  const handleResetSuccess = (_token: string, user: unknown) => {
    // AuthContext session is set via login() — just navigate
    const u = user as any;
    localStorage.setItem("ft_token",   _token);
    localStorage.setItem("ft_user",    JSON.stringify(u));
    localStorage.setItem("ft_session", JSON.stringify({ user: u, token: _token, isNewUser: false }));
    navigate("/", { replace: true });
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo-wrap">
          <img src="/logo.png" alt="FitNexus" className="auth-logo" />
          <div className="auth-title">FITNEXUS</div>
          <div className="auth-sub">Track · Connect · Achieve</div>
        </div>

        {showForgot ? (
          <ForgotPassword
            onBack={() => { setShowForgot(false); setError(""); }}
            onSuccess={handleResetSuccess}
          />
        ) : (
          <>
            {error && (
              <div className="auth-error"><span>⚠️</span> {error}</div>
            )}

            <form onSubmit={handleSubmit} style={{ display:"flex", flexDirection:"column", gap:16 }}>
              <div>
                <label>Email</label>
                <input
                  type="email" name="email" value={form.email}
                  onChange={handleChange} required autoComplete="email"
                  placeholder="you@gmail.com"
                />
              </div>
              <div>
                <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:6 }}>
                  <label style={{ marginBottom:0 }}>Password</label>
                  <button
                    type="button" onClick={() => setShowForgot(true)}
                    style={{ background:"none", border:"none", color:"var(--accent)",
                      fontSize:12, fontWeight:600, cursor:"pointer",
                      fontFamily:"var(--font-body)", padding:0, textDecoration:"underline" }}>
                    Forgot password?
                  </button>
                </div>
                <input
                  type="password" name="password" value={form.password}
                  onChange={handleChange} required autoComplete="current-password"
                  placeholder="••••••••"
                />
              </div>
              <button type="submit" disabled={loading} className="primary-btn"
                style={{ width:"100%", marginTop:8, padding:"14px", fontSize:15, letterSpacing:1 }}>
                {loading ? "Signing in…" : "🚀 Sign In"}
              </button>
            </form>

            <p style={{ textAlign:"center", marginTop:24, fontSize:13, color:"var(--text-secondary)" }}>
              No account?{" "}
              <Link to="/register" style={{ color:"var(--blue)", fontWeight:700, textDecoration:"none" }}>
                Create one free →
              </Link>
            </p>
          </>
        )}
      </div>
    </div>
  );
}
