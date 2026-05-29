import { useState, type FormEvent, type ChangeEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function Register() {
  const { register } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", email: "", password: "", confirm: "" });
  const [error, setError] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e: ChangeEvent<HTMLInputElement>): void => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>): Promise<void> => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm) { setError("Passwords don't match"); return; }
    if (form.password.length < 6) { setError("Password must be at least 6 characters"); return; }
    setLoading(true);
    try {
      await register({ name: form.name, email: form.email, password: form.password });
      navigate("/profile", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-wrap">
      <div className="auth-card">
        <div className="auth-logo-wrap">
          <img src="/logo.png" alt="FitNexus" className="auth-logo" />
          <div className="auth-title">JOIN FITNEXUS</div>
          <div className="auth-sub">Start your transformation today</div>
        </div>

        {error && <div className="auth-error"><span>⚠️</span> {error}</div>}

        <form onSubmit={handleSubmit} style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div>
            <label>Full Name</label>
            <input type="text" name="name" value={form.name} onChange={handleChange} required placeholder="John Doe" />
          </div>
          <div>
            <label>Email</label>
            <input type="email" name="email" value={form.email} onChange={handleChange} required placeholder="you@example.com" />
          </div>
          <div>
            <label>Password</label>
            <input type="password" name="password" value={form.password} onChange={handleChange} required placeholder="Min 6 characters" />
          </div>
          <div>
            <label>Confirm Password</label>
            <input type="password" name="confirm" value={form.confirm} onChange={handleChange} required placeholder="Repeat password" />
          </div>
          <button
            type="submit"
            disabled={loading}
            className="primary-btn"
            style={{ width:"100%", marginTop:8, padding:"14px", fontSize:15, letterSpacing:1 }}
          >
            {loading ? "Creating account..." : "🚀 Create Account"}
          </button>
        </form>

        <p style={{ textAlign:"center", marginTop:24, fontSize:13, color:"var(--text-secondary)" }}>
          Already have an account?{" "}
          <Link to="/login" style={{ color:"var(--blue)", fontWeight:700, textDecoration:"none" }}>
            Sign in →
          </Link>
        </p>
      </div>
    </div>
  );
}

export default Register;
