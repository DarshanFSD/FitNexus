import { NavLink, useNavigate, Link } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

export default function Navbar() {
  const { isAuthenticated, isInitialized, user, logout } = useAuth() as any;
  const navigate = useNavigate();
  const handleLogout = () => { logout(); navigate("/login"); };
  const getFirstName = (): string => {
    try {
      const keys = Object.keys(localStorage).filter(k => k.startsWith("ft_profile_"));
      if (keys.length) { const p = JSON.parse(localStorage.getItem(keys[0]) || "{}"); if (p.name?.trim()) return p.name.trim().split(" ")[0]; }
    } catch {}
    return user?.name?.split(" ")[0] || "Athlete";
  };
  const NAV = [
    { to:"/",            label:"🏠 Home",       end:true  },
    { to:"/workout",     label:"💪 Workout",     end:false },
    { to:"/nutrition",   label:"🥗 Nutrition",   end:false },
    { to:"/progress",    label:"📈 Progress",    end:false },
    { to:"/mindfulness", label:"🧘 Mindfulness", end:false },
    { to:"/social",      label:"👥 Social",      end:false },
    { to:"/profile",     label:"👤 Profile",     end:false },
  ];
  return (
    <nav className="navbar">
      <Link to={isAuthenticated ? "/" : "/login"} className="navbar-brand">
        <img src="/logo.png" alt="FitNexus" className="navbar-logo" />
        <span className="navbar-name">FITNEXUS</span>
      </Link>
      {isAuthenticated && (
        <div className="nav-links">
          {NAV.map(({ to, label, end }) => <NavLink key={to} to={to} end={end}>{label}</NavLink>)}
        </div>
      )}
      <div className="nav-auth">
        {!isInitialized ? null : isAuthenticated ? (
          <>
            <span className="nav-user-name">🔥 {getFirstName()}</span>
            <button className="btn-logout" onClick={handleLogout}>Sign Out</button>
          </>
        ) : (
          <NavLink to="/login" className="btn-signin">Sign In</NavLink>
        )}
      </div>
    </nav>
  );
}
