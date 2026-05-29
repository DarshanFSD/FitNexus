import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useSocket } from "../hooks/useSocket";
import type { TodayStats, WeeklyDayData } from "../types";

function Home() {
  const navigate = useNavigate();
  const { socket } = useSocket();

  // Real-time: refresh stats when a workout or nutrition event fires
  useEffect(() => {
    if (!socket) return;
    const refresh = () => { calculateTodayStats(); calculateWeeklyProgress(); };
    socket.on("activity:update", refresh);
    socket.on("friend:workout",  refresh);
    return () => { socket.off("activity:update", refresh); socket.off("friend:workout", refresh); };
  }, [socket]);
  const [userName, setUserName] = useState<string>("User");
  const [todayStats, setTodayStats] = useState<TodayStats>({
    caloriesConsumed: 0,
    caloriesBurned: 0,
    workoutMinutes: 0,
    workoutsCount: 0,
  });
  const [weeklyData, setWeeklyData] = useState<WeeklyDayData[]>([]);
  const [currentQuote, setCurrentQuote] = useState<number>(0);

  const motivationalQuotes: string[] = [
    "The only bad workout is the one that didn't happen.",
    "Your body can stand almost anything. It's your mind you have to convince.",
    "Progress, not perfection.",
    "Don't stop when you're tired. Stop when you're done.",
    "The pain you feel today will be the strength you feel tomorrow.",
    "Success starts with self-discipline.",
    "Your health is an investment, not an expense.",
  ];

  useEffect(() => {
    loadUserData();
    calculateTodayStats();
    calculateWeeklyProgress();

    const quoteInterval = setInterval(() => {
      setCurrentQuote((prev) => (prev + 1) % motivationalQuotes.length);
    }, 10000);

    const handleFocus = (): void => {
      loadUserData();
      calculateTodayStats();
      calculateWeeklyProgress();
    };

    const handleStorageChange = (e: StorageEvent): void => {
      if (e.key === "ft_profileForm") loadUserData();
    };

    window.addEventListener("focus", handleFocus);
    window.addEventListener("storage", handleStorageChange);

    return () => {
      clearInterval(quoteInterval);
      window.removeEventListener("focus", handleFocus);
      window.removeEventListener("storage", handleStorageChange);
    };
  }, []);

  const loadUserData = (): void => {
    try {
      // Try profile storage first (most up-to-date name)
      const profileKeys = Object.keys(localStorage).filter(k => k.startsWith("ft_profile_"));
      if (profileKeys.length) {
        const profile = JSON.parse(localStorage.getItem(profileKeys[0]) || "{}") as { name?: string };
        if (profile.name && profile.name.trim()) { setUserName(profile.name.trim().split(" ")[0]); return; }
      }
      // Fall back to auth user
      const authUser = JSON.parse(localStorage.getItem("ft_user") || "null") as { name?: string } | null;
      if (authUser?.name) { setUserName(authUser.name.split(" ")[0]); return; }
    } catch (error) {
      console.error("Error loading user data:", error);
    }
  };

  const calculateTodayStats = (): void => {
    try {
      const today = new Date().toISOString().split("T")[0];
      const nutritionLogs = JSON.parse(localStorage.getItem("ft_nutrition") || "[]") as Array<{ date: string; calories: number }>;
      const todayNutrition = nutritionLogs.filter((log) => log.date === today);
      const caloriesConsumed = todayNutrition.reduce((sum, log) => sum + log.calories, 0);

      const workouts = JSON.parse(localStorage.getItem("ft_workouts") || "[]") as Array<{ date: string; duration?: number; calories?: number }>;
      const todayWorkouts = workouts.filter((w) => w.date === today);
      const workoutMinutes = todayWorkouts.reduce((sum, w) => sum + (w.duration || 0), 0);
      const caloriesBurned = todayWorkouts.reduce((sum, w) => sum + (w.calories || 0), 0);

      setTodayStats({ caloriesConsumed, caloriesBurned, workoutMinutes, workoutsCount: todayWorkouts.length });
    } catch (error) {
      console.error("Error calculating today's stats:", error);
    }
  };

  const calculateWeeklyProgress = (): void => {
    try {
      const workouts = JSON.parse(localStorage.getItem("ft_workouts") || "[]") as Array<{ date: string; calories?: number; duration?: number }>;
      const nutritionLogs = JSON.parse(localStorage.getItem("ft_nutrition") || "[]") as Array<{ date: string; calories?: number; protein?: number }>;
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      const weekData: WeeklyDayData[] = [];
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

      for (let i = 6; i >= 0; i--) {
        const date = new Date(today);
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split("T")[0];

        const dayWorkouts = workouts.filter((w) => w.date === dateStr);
        const caloriesBurned = dayWorkouts.reduce((sum, w) => sum + (w.calories || 0), 0);
        const minutes = dayWorkouts.reduce((sum, w) => sum + (w.duration || 0), 0);

        const dayNutrition = nutritionLogs.filter((n) => n.date === dateStr);
        const caloriesConsumed = dayNutrition.reduce((sum, n) => sum + (n.calories || 0), 0);
        const protein = dayNutrition.reduce((sum, n) => sum + ((n as { protein?: number }).protein || 0), 0);

        weekData.push({
          day: days[date.getDay()],
          date: dateStr,
          caloriesBurned,
          caloriesConsumed,
          netCalories: caloriesConsumed - caloriesBurned,
          minutes,
          workouts: dayWorkouts.length,
          meals: dayNutrition.length,
          protein,
          isActive: dayWorkouts.length > 0 || dayNutrition.length > 0,
        });
      }

      setWeeklyData(weekData);
    } catch (error) {
      console.error("Error calculating weekly progress:", error);
    }
  };

  const getGreeting = (): string => {
    const hour = new Date().getHours();
    if (hour < 12) return "Good Morning";
    if (hour < 18) return "Good Afternoon";
    return "Good Evening";
  };

  const maxCalories = Math.max(...weeklyData.map((d) => d.caloriesBurned), 1);
  const maxConsumed = Math.max(...weeklyData.map((d) => d.caloriesConsumed), 1);

  const refreshAll = (): void => {
    loadUserData();
    calculateTodayStats();
    calculateWeeklyProgress();
  };

  return (
    <div className="layout">
      <div className="page-header">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap" }}>
          <div>
            <h1>{getGreeting()}, {userName}! 👋</h1>
            <p>Here's your fitness overview for today</p>
          </div>
          <button
            onClick={refreshAll}
            style={{ padding: "10px 20px", border: "1px solid var(--border-bright)", background: "var(--blue-dim)", color: "var(--blue)", borderRadius: "var(--radius-sm)", cursor: "pointer", fontSize: "14px", fontWeight: 600, display: "flex", alignItems: "center", gap: "8px" }}
          >
            🔄 Refresh Data
          </button>
        </div>
      </div>

      {/* Motivational Banner */}
      <div className="motivation-banner" style={{ marginBottom:28 }}>
        <h2>"{motivationalQuotes[currentQuote]}"</h2>
        <p>💪 Stay consistent. The results will come.</p>
      </div>

      {/* Today's Summary Cards */}
      {/* Today Stats - compact 2x2 grid */}
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14, marginBottom: 28 }}>
        {[
          { label: "Calories Consumed", icon:"🍽️", value: todayStats.caloriesConsumed, color: "#0ea5e9", sub: "from nutrition" },
          { label: "Calories Burned", icon:"🔥", value: todayStats.caloriesBurned, color: "#f97316", sub: `from ${todayStats.workoutsCount} workout${todayStats.workoutsCount !== 1 ? "s" : ""}` },
          { label: "Workout Minutes", icon:"⏱️", value: todayStats.workoutMinutes, color: "#00d4c8", sub: "total time today" },
          {
            label: "Net Calories",
            icon: "⚡",
            value: todayStats.caloriesConsumed - todayStats.caloriesBurned,
            color: todayStats.caloriesConsumed - todayStats.caloriesBurned <= 0 ? "#3ddc84" : "#ef4444",
            sub: "consumed − burned",
          },
        ].map((stat) => (
          <div key={stat.label} style={{ background: "var(--bg-card)", border: "1px solid var(--border)", borderRadius: 16, padding: "16px 18px", display: "flex", alignItems: "center", gap: 14, transition: "var(--transition)", position: "relative", overflow: "hidden" }}
            onMouseEnter={e => (e.currentTarget.style.borderColor = "rgba(61,220,132,0.3)")}
            onMouseLeave={e => (e.currentTarget.style.borderColor = "var(--border)")}>
            <div style={{ width: 40, height: 40, borderRadius: "50%", background: `${stat.color}18`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 }}>{stat.icon}</div>
            <div>
              <div style={{ fontSize: 24, fontWeight: 800, fontFamily: "var(--font-display)", color: stat.color, lineHeight: 1 }}>{stat.value}</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--text-primary)", marginTop: 3 }}>{stat.label}</div>
              <div style={{ fontSize: 11, color: "var(--text-muted)", marginTop: 1 }}>{stat.sub}</div>
            </div>
          </div>
        ))}
      </div>

      <div className="cards-grid">
        {/* Weekly Chart */}
        <div className="dashboard-card" style={{ gridColumn: "1 / -1" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <h3>Weekly Activity Overview</h3>
            <div style={{ display: "flex", gap: "20px", fontSize: "12px" }}>
              {[{ color: "var(--orange)", label: "Consumed" }, { color: "var(--blue)", label: "Burned" }].map((l) => (
                <div key={l.label} style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                  <div style={{ width: "12px", height: "12px", background: l.color, borderRadius: "3px" }} />
                  <span style={{ color: "var(--text-secondary)" }}>{l.label}</span>
                </div>
              ))}
            </div>
          </div>

          <div style={{ marginTop: "20px" }}>
            <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "15px", alignItems: "flex-end", height: "280px", paddingTop: "40px" }}>
              {weeklyData.map((day, idx) => (
                <div
                  key={idx}
                  style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", cursor: day.isActive ? "pointer" : "default" }}
                  onClick={() => {
                    if (day.isActive) {
                      localStorage.setItem("ft_selected_date", day.date);
                      navigate("/progress");
                    }
                  }}
                >
                  <div style={{ width: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", height: "220px", position: "relative" }}>
                    {/* Consumed bar */}
                    <div
                      style={{
                        width: "45%",
                        height: `${(day.caloriesConsumed / maxConsumed) * 100}%`,
                        minHeight: day.caloriesConsumed > 0 ? "20px" : "5px",
                        background: day.caloriesConsumed > 0 ? "linear-gradient(180deg, var(--orange), #d97706)" : "rgba(255,255,255,0.04)",
                        borderRadius: "8px 8px 0 0",
                        position: "absolute",
                        bottom: "0",
                        left: "5%",
                        transition: "all 0.3s ease",
                        opacity: day.isActive ? 1 : 0.5,
                      }}
                    >
                      {day.caloriesConsumed > 0 && (
                        <div style={{ position: "absolute", bottom: "100%", left: "50%", transform: "translateX(-50%)", fontSize: "11px", fontWeight: 600, color: "var(--orange)", whiteSpace: "nowrap", marginBottom: "8px" }}>
                          {day.caloriesConsumed}
                        </div>
                      )}
                    </div>
                    {/* Burned bar */}
                    <div
                      style={{
                        width: "45%",
                        height: `${(day.caloriesBurned / maxCalories) * 100}%`,
                        minHeight: day.caloriesBurned > 0 ? "20px" : "5px",
                        background: day.caloriesBurned > 0 ? "linear-gradient(180deg, var(--blue), var(--cyan))" : "rgba(255,255,255,0.04)",
                        borderRadius: "8px 8px 0 0",
                        position: "absolute",
                        bottom: "0",
                        right: "5%",
                        transition: "all 0.3s ease",
                        opacity: day.isActive ? 1 : 0.5,
                      }}
                    >
                      {day.caloriesBurned > 0 && (
                        <div style={{ position: "absolute", bottom: "100%", left: "50%", transform: "translateX(-50%)", fontSize: "11px", fontWeight: 600, color: "var(--blue)", whiteSpace: "nowrap", marginBottom: "8px" }}>
                          {day.caloriesBurned}
                        </div>
                      )}
                    </div>
                  </div>
                  <div style={{ fontSize: "12px", fontWeight: 600, color: day.isActive ? "#e6edf3" : "var(--text-secondary)", textAlign: "center" }}>
                    <div>{day.day}</div>
                    <div style={{ fontSize: "10px", color: "var(--text-secondary)", marginTop: "2px" }}>
                      {new Date(day.date).getDate()}/{new Date(day.date).getMonth() + 1}
                    </div>
                  </div>
                  {day.isActive && (
                    <div style={{ fontSize: "10px", color: "var(--text-secondary)", textAlign: "center" }}>
                      {day.workouts}W • {day.meals}M
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div style={{ marginTop: "30px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: "15px", fontSize: "14px", color: "var(--text-secondary)" }}>
              {[
                { label: "cal consumed", value: weeklyData.reduce((sum, d) => sum + d.caloriesConsumed, 0).toLocaleString(), color: "var(--orange)" },
                { label: "cal burned", value: weeklyData.reduce((sum, d) => sum + d.caloriesBurned, 0).toLocaleString(), color: "var(--blue)" },
                { label: "total minutes", value: weeklyData.reduce((sum, d) => sum + d.minutes, 0).toString(), color: "var(--cyan)" },
                { label: "total protein", value: `${weeklyData.reduce((sum, d) => sum + d.protein, 0)}g`, color: "var(--blue)" },
              ].map((s) => (
                <div key={s.label} style={{ padding: "12px", background: "var(--bg-card)", borderRadius: "var(--radius-sm)", border: "1px solid var(--border)" }}>
                  <span style={{ color: s.color, fontWeight: 600 }}>{s.value}</span> {s.label}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Motivational Quote */}
        <div
          className="dashboard-card"
          style={{ background: "linear-gradient(135deg, rgba(10,132,255,0.15), rgba(50,216,224,0.08))", border: "none", minHeight: "180px", display: "flex", flexDirection: "column", justifyContent: "center", alignItems: "center", textAlign: "center", padding: "40px 30px", position: "relative", overflow: "hidden" }}
        >
          <div style={{ position: "absolute", top: "20px", left: "30px", fontSize: "60px", opacity: 0.2, fontFamily: "Georgia, serif" }}>"</div>
          <div style={{ position: "absolute", bottom: "20px", right: "30px", fontSize: "60px", opacity: 0.2, fontFamily: "Georgia, serif" }}>"</div>
          <p style={{ fontSize: "20px", fontWeight: 500, lineHeight: 1.6, color: "var(--text-secondary)", maxWidth: "500px", zIndex: 1 }}>
            {motivationalQuotes[currentQuote]}
          </p>
          <div style={{ marginTop: "20px", display: "flex", gap: "8px", zIndex: 1 }}>
            {motivationalQuotes.map((_, idx) => (
              <div
                key={idx}
                style={{ width: "8px", height: "8px", borderRadius: "50%", background: idx === currentQuote ? "#fff" : "rgba(255,255,255,0.3)", cursor: "pointer" }}
                onClick={() => setCurrentQuote(idx)}
              />
            ))}
          </div>
        </div>

        {/* Quick Actions */}
        <div className="dashboard-card">
          <h3>Quick Actions</h3>
          <div style={{ display: "flex", flexDirection: "column", gap: "12px", marginTop: "15px" }}>
            <button className="primary-btn" onClick={() => navigate("/workout")} style={{ width: "100%" }}>📝 Log Workout</button>
            <button className="primary-btn" onClick={() => navigate("/nutrition")} style={{ width: "100%" }}>🍎 Log Meal</button>
            <button className="secondary-btn" onClick={() => navigate("/progress")} style={{ width: "100%" }}>📊 View Progress</button>
            <button className="secondary-btn" onClick={() => navigate("/mindfulness")} style={{ width: "100%" }}>🧘 Mindfulness</button>
          </div>
        </div>
      </div>

      {/* Weekly Summary */}
      <div className="dashboard-card" style={{ marginTop: "25px" }}>
        <h3>This Week's Complete Overview</h3>
        <div style={{ marginTop: "20px", display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: "20px" }}>
          {[
            { label: "Total Workouts", value: weeklyData.reduce((s, d) => s + d.workouts, 0), color: "var(--blue)", sub: `${weeklyData.reduce((s, d) => s + d.minutes, 0)} minutes` },
            { label: "Total Meals Logged", value: weeklyData.reduce((s, d) => s + d.meals, 0), color: "var(--orange)", sub: `${weeklyData.reduce((s, d) => s + d.protein, 0)}g protein` },
            { label: "Active Days", value: `${weeklyData.filter((d) => d.isActive).length}/7`, color: "var(--cyan)", sub: `${Math.round((weeklyData.filter((d) => d.isActive).length / 7) * 100)}% consistency` },
            { label: "Net Calories (Avg)", value: Math.round(weeklyData.reduce((s, d) => s + d.netCalories, 0) / 7), color: weeklyData.reduce((s, d) => s + d.netCalories, 0) / 7 > 0 ? "var(--blue)" : "var(--red)", sub: "consumed - burned" },
            { label: "Avg Daily Burned", value: Math.round(weeklyData.reduce((s, d) => s + d.caloriesBurned, 0) / 7), color: "var(--blue)", sub: "calories per day" },
            { label: "Avg Daily Consumed", value: Math.round(weeklyData.reduce((s, d) => s + d.caloriesConsumed, 0) / 7), color: "var(--orange)", sub: "calories per day" },
          ].map((s) => (
            <div key={s.label} style={{ padding: "20px", background: "var(--bg-card)", borderRadius: "var(--radius-md)", border: "1px solid var(--border)" }}>
              <p style={{ fontSize: "14px", color: "var(--text-secondary)", marginBottom: "8px" }}>{s.label}</p>
              <h2 style={{ fontSize: "32px", color: s.color }}>{s.value}</h2>
              <p style={{ fontSize: "12px", color: "var(--text-secondary)", marginTop: "4px" }}>{s.sub}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default Home;
