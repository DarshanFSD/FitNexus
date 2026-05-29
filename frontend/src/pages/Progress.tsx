import React, {
  useState,
  useMemo,
  useRef,
  useEffect,
  useCallback,
  type ChangeEvent,
} from "react";
import { useSocket } from "../hooks/useSocket";
import { api } from "../utils/api";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useAuth } from "../context/AuthContext";
import {
  getWorkouts,
  addWorkout,
  deleteWorkout,
  getWeightLog,
  addWeightEntry,
  computeStats,
  CAL_PER_MIN,
} from "../utils/progressStore";
import type {
  WorkoutEntry,
  WeightEntry,
  ComputedStats,
  WeeklyProgressData,
} from "../types";

const T = {
  accent: "#3ddc84",
  accentDim: "rgba(61,220,132,0.1)",
  accentBorder: "rgba(61,220,132,0.25)",
  teal: "#00d4c8",
  purple: "#8b7cf8",
  coral: "#ef4444",
  amber: "#f5a623",
  pink: "#f472b6",
  border: "#1f2937",
  muted: "#4a5a6a",
  secondary: "#8b949e",
  white4: "rgba(255,255,255,0.04)",
  white25: "rgba(255,255,255,0.025)",
} as const;

const inputBase: React.CSSProperties = {
  width: "100%",
  padding: "10px 12px",
  background: "rgba(255,255,255,0.04)",
  border: `1px solid ${T.border}`,
  borderRadius: 10,
  color: "#e6edf3",
  fontSize: 13,
  fontFamily: "var(--font-body)",
  outline: "none",
  boxSizing: "border-box",
};

const EX_ICON: Record<string, string> = {
  Running: "🏃",
  Cycling: "🚴",
  Swimming: "🏊",
  Yoga: "🧘",
  Weightlifting: "🏋️",
  HIIT: "⚡",
  Walking: "🚶",
};

// ── Weight Trend with Projection ─────────────────────────
function WeightTrendChart({
  data,
}: {
  data: Array<{ kg: number; date: string }>;
}) {
  if (data.length < 2)
    return (
      <div
        style={{
          height: 120,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#4a5a6a",
          fontSize: 12,
        }}
      >
        Add at least 2 weight entries
      </div>
    );
  const min = Math.min(...data.map((d) => d.kg)) - 2;
  const max = Math.max(...data.map((d) => d.kg)) + 2;
  const W = 400,
    H = 120;
  const x = (i: number) => (i / (data.length - 1)) * W;
  const y = (kg: number) => H - ((kg - min) / (max - min)) * H;
  const pts = data.map((d, i) => `${x(i)},${y(d.kg)}`).join(" ");
  // Linear regression for trend
  const n = data.length,
    sumX = data.reduce((_, __, i) => _ + i, 0),
    sumY = data.reduce((_, d) => _ + d.kg, 0);
  const sumXY = data.reduce((_, d, i) => _ + i * d.kg, 0),
    sumX2 = data.reduce((_, __, i) => _ + i * i, 0);
  const slope = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX);
  const intercept = (sumY - slope * sumX) / n;
  const proj4 = intercept + slope * (n + 3),
    proj8 = intercept + slope * (n + 7);
  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      style={{ width: "100%", overflow: "visible" }}
    >
      <defs>
        <linearGradient id="wGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#818cf8" stopOpacity="0.3" />
          <stop offset="100%" stopColor="#818cf8" stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${H} ${pts} ${W},${H}`} fill="url(#wGrad)" />
      <polyline
        points={pts}
        fill="none"
        stroke="#818cf8"
        strokeWidth="2.5"
        strokeLinejoin="round"
      />
      {/* Projection dotted line */}
      <line
        x1={x(n - 1)}
        y1={y(data[n - 1].kg)}
        x2={W + 80}
        y2={y(proj8)}
        stroke="#818cf8"
        strokeWidth="1.5"
        strokeDasharray="5,4"
        opacity="0.5"
      />
      {/* Data points */}
      {data.map((d, i) => (
        <circle
          key={i}
          cx={x(i)}
          cy={y(d.kg)}
          r="4"
          fill="#818cf8"
          stroke="var(--bg-card-2)"
          strokeWidth="2"
        />
      ))}
      {/* Projection labels */}
      <text x={W + 10} y={y(proj4)} fill="#818cf8" fontSize="10" opacity="0.7">
        +4wk: {proj4.toFixed(1)}kg
      </text>
      <text x={W + 10} y={y(proj8)} fill="#818cf8" fontSize="10" opacity="0.7">
        +8wk: {proj8.toFixed(1)}kg
      </text>
    </svg>
  );
}

// ── Bar Chart ─────────────────────────────────────────────
interface BarChartProps {
  data: WeeklyProgressData[];
  valueKey: keyof WeeklyProgressData;
  color: string;
  height?: number;
  label: string;
}

function BarChart({
  data,
  valueKey,
  color,
  height = 120,
  label,
}: BarChartProps) {
  const max = Math.max(...data.map((d) => Number(d[valueKey])), 1);
  return (
    <div>
      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: 1,
          color: T.muted,
          marginBottom: 10,
        }}
      >
        {label}
      </div>
      <div style={{ display: "flex", alignItems: "flex-end", gap: 5, height }}>
        {data.map((d, i) => {
          const val = Number(d[valueKey]);
          const pct = (val / max) * 100;
          return (
            <div
              key={i}
              style={{
                flex: 1,
                display: "flex",
                flexDirection: "column",
                alignItems: "center",
                gap: 4,
              }}
            >
              <div
                style={{
                  fontSize: 9,
                  color: T.muted,
                  fontWeight: 600,
                  minHeight: 12,
                }}
              >
                {val > 0 ? val : ""}
              </div>
              <div
                title={`${d.label}: ${val}`}
                style={{
                  width: "100%",
                  borderRadius: "4px 4px 0 0",
                  background:
                    pct > 0
                      ? `linear-gradient(180deg,${color},${color}88)`
                      : "rgba(255,255,255,0.04)",
                  height: `${Math.max(pct, 2)}%`,
                  minHeight: pct > 0 ? 4 : 2,
                  transition: "height 0.9s cubic-bezier(0.4,0,0.2,1)",
                }}
              />
              <div
                style={{
                  fontSize: 9,
                  color: T.muted,
                  whiteSpace: "nowrap",
                  overflow: "hidden",
                  maxWidth: 38,
                  textOverflow: "ellipsis",
                }}
              >
                {d.label}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

// ── Line Chart ────────────────────────────────────────────
interface LineChartProps {
  data: WeightEntry[];
  height?: number;
  color?: string;
  label: string;
}

function LineChart({
  data,
  height = 120,
  color = T.purple,
  label,
}: LineChartProps) {
  if (!data || data.length < 2) {
    return (
      <div
        style={{
          height,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: T.muted,
          fontSize: 12,
        }}
      >
        Add at least 2 weight entries to see the chart
      </div>
    );
  }
  const values = data.map((d) => d.kg);
  const minV = Math.min(...values) - 1;
  const maxV = Math.max(...values) + 1;
  const W = 400,
    H = height;
  const px = (i: number): number => (i / (data.length - 1)) * W;
  const py = (v: number): number => H - ((v - minV) / (maxV - minV)) * (H - 16);
  const pathD = data
    .map(
      (d, i) =>
        `${i === 0 ? "M" : "L"} ${px(i).toFixed(1)} ${py(d.kg).toFixed(1)}`,
    )
    .join(" ");
  const areaD = `${pathD} L ${px(data.length - 1).toFixed(1)} ${H} L 0 ${H} Z`;

  return (
    <div>
      <div
        style={{
          fontSize: 11,
          fontWeight: 600,
          textTransform: "uppercase",
          letterSpacing: 1,
          color: T.muted,
          marginBottom: 10,
        }}
      >
        {label}
      </div>
      <svg
        viewBox={`0 0 ${W} ${H}`}
        style={{ width: "100%", height }}
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="wLineArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.22" />
            <stop offset="100%" stopColor={color} stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={areaD} fill="url(#wLineArea)" />
        <path
          d={pathD}
          fill="none"
          stroke={color}
          strokeWidth="2.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        {data.map((d, i) => (
          <g key={i}>
            <circle
              cx={px(i)}
              cy={py(d.kg)}
              r="4"
              fill={color}
              stroke="#111827"
              strokeWidth="2"
            />
            <text
              x={px(i)}
              y={py(d.kg) - 9}
              textAnchor="middle"
              fontSize="9"
              fill={color}
              fontWeight="600"
            >
              {d.kg}
            </text>
          </g>
        ))}
      </svg>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          marginTop: 6,
        }}
      >
        {data.map((d, i) => (
          <div
            key={i}
            style={{ fontSize: 9, color: T.muted, textAlign: "center" }}
          >
            {new Date(d.date).toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Donut Ring ────────────────────────────────────────────
interface DonutRingProps {
  pct: number;
  color: string;
  size?: number;
  label: string;
  sub?: string;
}

function DonutRing({ pct, color, size = 80, label, sub }: DonutRingProps) {
  const r = 32;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.min(pct, 100) / 100);
  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        gap: 8,
      }}
    >
      <div
        style={{
          position: "relative",
          width: size,
          height: size,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        <svg width={size} height={size} viewBox="0 0 80 80">
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke="rgba(255,255,255,0.06)"
            strokeWidth="8"
          />
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={circ}
            strokeDashoffset={offset}
            transform="rotate(-90 40 40)"
            style={{
              transition: "stroke-dashoffset 1.2s cubic-bezier(0.4,0,0.2,1)",
            }}
          />
        </svg>
        <div style={{ position: "absolute", textAlign: "center" }}>
          <div
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 14,
              fontWeight: 800,
              color,
              letterSpacing: -0.5,
            }}
          >
            {pct}%
          </div>
        </div>
      </div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 12, fontWeight: 600, color: "#e6edf3" }}>
          {label}
        </div>
        {sub && (
          <div style={{ fontSize: 10, color: T.muted, marginTop: 2 }}>
            {sub}
          </div>
        )}
      </div>
    </div>
  );
}

// ── Progress Page ─────────────────────────────────────────
interface WorkoutForm {
  exercise: string;
  custom: string;
  duration: string;
  date: string;
  notes: string;
}

export default function Progress() {
  const { user } = useAuth() as any;
  const { socket } = useSocket();
  const [progressTab, setProgressTab] = useState<"📈 Workouts" | "📸 Photos">(
    "📈 Workouts",
  );
  const [prs, setPrs] = useState<Record<string, { val: number; date: string }>>(
    () => {
      try {
        return JSON.parse(localStorage.getItem("ft_prs") || "{}");
      } catch {
        return {};
      }
    },
  );

  const today = new Date().toISOString().slice(0, 10);
  const [workouts, setWorkouts] = useState<WorkoutEntry[]>(() => getWorkouts());
  const [weightLog, setWeightLog] = useState<WeightEntry[]>(() =>
    getWeightLog(),
  );

  // Injury prevention alerts — computed after workouts is available
  const injuryAlerts = (() => {
    const alerts: string[] = [];
    const muscleGroups = ["shoulders", "chest", "back", "arms", "core", "legs"];
    muscleGroups.forEach((mg) => {
      let streak = 0;
      for (let i = 0; i < 3; i++) {
        const d = new Date();
        d.setDate(d.getDate() - i);
        const ds = d.toISOString().split("T")[0];
        if (
          workouts.some(
            (w) => w.date === ds && w.notes?.toLowerCase().includes(mg),
          )
        )
          streak++;
      }
      if (streak >= 3)
        alerts.push(
          `⚠️ ${mg.charAt(0).toUpperCase() + mg.slice(1)} trained 3 days in a row — consider a rest day`,
        );
    });
    const recent = workouts.slice(0, 5).map((w) => w.duration || 0);
    const older = workouts.slice(5, 10).map((w) => w.duration || 0);
    if (recent.length >= 3 && older.length >= 3) {
      const avgR = recent.reduce((a, b) => a + b, 0) / recent.length;
      const avgO = older.reduce((a, b) => a + b, 0) / older.length;
      if (avgO > 0 && avgR < avgO * 0.5)
        alerts.push(
          "📉 Workout duration dropped significantly — consider a deload week",
        );
    }
    return alerts;
  })();
  const [showForm, setShowForm] = useState<boolean>(false);
  const [newWeight, setNewWeight] = useState<string>("");
  const [deleted, setDeleted] = useState<WorkoutEntry | null>(null);

  const [form, setForm] = useState<WorkoutForm>({
    exercise: "Running",
    custom: "",
    duration: "",
    date: today,
    notes: "",
  });

  const stats: ComputedStats = useMemo(
    () => computeStats(workouts),
    [workouts],
  );

  const estimatedCal = useMemo(() => {
    const mins = +form.duration || 0;
    const rate = CAL_PER_MIN[form.exercise] || CAL_PER_MIN["Other"];
    return Math.round(mins * rate);
  }, [form.duration, form.exercise]);

  const handleFormChange = (
    e: ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>,
  ): void => {
    setForm((p) => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleAddWorkout = (): void => {
    if (!form.duration || !form.date) return;
    const name =
      form.exercise === "Other" && form.custom ? form.custom : form.exercise;
    const entry: Omit<WorkoutEntry, "id"> = {
      type: name,
      duration: +form.duration,
      date: form.date,
      calories: estimatedCal,
      notes: form.notes,
    };
    const updated = addWorkout(entry);
    setWorkouts(updated);
    // Check for Personal Records
    const newPrs = { ...prs };
    let prBroken = false;
    if (estimatedCal > (prs["maxCalories"]?.val || 0)) {
      newPrs["maxCalories"] = { val: estimatedCal, date: today };
      prBroken = true;
    }
    if (+form.duration > (prs["maxDuration"]?.val || 0)) {
      newPrs["maxDuration"] = { val: +form.duration, date: today };
      prBroken = true;
    }
    if (prBroken) {
      setPrs(newPrs);
      localStorage.setItem("ft_prs", JSON.stringify(newPrs));
    }
    // Emit real-time event so Home and friends see it instantly
    socket?.emit("workout:logged", { workout: updated[0], friendIds: [] });
    setForm({
      exercise: "Running",
      custom: "",
      duration: "",
      date: today,
      notes: "",
    });
    setShowForm(false);
  };

  const handleDelete = (id: number): void => {
    const toDelete = workouts.find((w) => w.id === id);
    if (toDelete) setDeleted(toDelete);
    setWorkouts(deleteWorkout(id));
    setTimeout(() => setDeleted(null), 4000);
  };

  const handleUndoDelete = (): void => {
    if (!deleted) return;
    setWorkouts(addWorkout(deleted));
    setDeleted(null);
  };

  const handleAddWeight = (): void => {
    if (!newWeight || isNaN(+newWeight)) return;
    setWeightLog(addWeightEntry(+newWeight, today));
    setNewWeight("");
  };

  const avgCalPerWorkout =
    stats.totalWorkouts > 0
      ? Math.round(stats.totalCalories / stats.totalWorkouts)
      : 0;

  const statCards = [
    {
      label: "Total Workouts",
      value: stats.totalWorkouts,
      icon: "🏋️",
      color: T.accent,
    },
    {
      label: "Total Calories",
      value: `${stats.totalCalories.toLocaleString()} kcal`,
      icon: "🔥",
      color: T.coral,
    },
    {
      label: "Total Active Minutes",
      value: `${stats.totalMinutes} min`,
      icon: "⏱️",
      color: T.teal,
    },
    {
      label: "Current Streak",
      value: `${stats.streak} days`,
      icon: "⚡",
      color: T.amber,
    },
    {
      label: "Days Active",
      value: stats.daysActive,
      icon: "📅",
      color: T.purple,
    },
    {
      label: "Weekly Consistency",
      value: `${stats.consistency}%`,
      icon: "🎯",
      color: T.pink,
    },
  ];

  return (
    <div className="layout">
      <div className="page-header">
        <h1>Progress 📈</h1>
        <p>Track workouts, analyse performance, and watch yourself improve.</p>
      </div>
      {/* Progress page tabs */}
      <div
        style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}
      >
        {(["📈 Workouts", "📸 Photos"] as const).map((t) => (
          <button
            key={t}
            onClick={() => setProgressTab(t)}
            style={{
              padding: "9px 20px",
              borderRadius: 99,
              border: "none",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "var(--font-body)",
              transition: "var(--transition)",
              background:
                progressTab === t ? "var(--accent)" : "var(--bg-card)",
              color: progressTab === t ? "#080c10" : "var(--text-secondary)",
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {progressTab === "📸 Photos" && <PhotoProgressTab />}
      {progressTab === "📈 Workouts" && (
        <div>
          {/* Injury Prevention Alerts */}
          {injuryAlerts.map((a, i) => (
            <div
              key={i}
              style={{
                background: "rgba(249,115,22,0.1)",
                border: "1px solid rgba(249,115,22,0.3)",
                borderRadius: 12,
                padding: "12px 16px",
                marginBottom: 12,
                fontSize: 13,
                color: "#f97316",
                display: "flex",
                gap: 10,
                alignItems: "center",
              }}
            >
              {a}
            </div>
          ))}
          {/* Personal Records */}
          {Object.keys(prs).length > 0 && (
            <div className="dashboard-card" style={{ marginBottom: 20 }}>
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: 1,
                  textTransform: "uppercase",
                  color: "#4a5a6a",
                  marginBottom: 14,
                }}
              >
                🏆 Personal Records
              </div>
              <div style={{ display: "flex", gap: 14, flexWrap: "wrap" }}>
                {prs["maxCalories"] && (
                  <div
                    style={{
                      padding: "12px 18px",
                      background: "rgba(249,115,22,0.08)",
                      border: "1px solid rgba(249,115,22,0.2)",
                      borderRadius: 12,
                      minWidth: 160,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        color: "#f97316",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: 1,
                      }}
                    >
                      Most Calories Burned
                    </div>
                    <div
                      style={{
                        fontSize: 26,
                        fontWeight: 800,
                        fontFamily: "var(--font-display)",
                        color: "#f97316",
                        marginTop: 4,
                      }}
                    >
                      {prs["maxCalories"].val} kcal
                    </div>
                    <div
                      style={{ fontSize: 11, color: "#4a5a6a", marginTop: 2 }}
                    >
                      {prs["maxCalories"].date}
                    </div>
                  </div>
                )}
                {prs["maxDuration"] && (
                  <div
                    style={{
                      padding: "12px 18px",
                      background: "rgba(129,140,248,0.08)",
                      border: "1px solid rgba(129,140,248,0.2)",
                      borderRadius: 12,
                      minWidth: 160,
                    }}
                  >
                    <div
                      style={{
                        fontSize: 11,
                        color: "#818cf8",
                        fontWeight: 700,
                        textTransform: "uppercase",
                        letterSpacing: 1,
                      }}
                    >
                      Longest Session
                    </div>
                    <div
                      style={{
                        fontSize: 26,
                        fontWeight: 800,
                        fontFamily: "var(--font-display)",
                        color: "#818cf8",
                        marginTop: 4,
                      }}
                    >
                      {prs["maxDuration"].val} min
                    </div>
                    <div
                      style={{ fontSize: 11, color: "#4a5a6a", marginTop: 2 }}
                    >
                      {prs["maxDuration"].date}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Stat Cards */}
          <div
            className="stats-wrapper"
            style={{ gridTemplateColumns: "repeat(3,1fr)", marginBottom: 24 }}
          >
            {statCards.map(({ label, value, icon, color }, i) => (
              <div
                className="stat-card"
                key={label}
                style={{ animationDelay: `${i * 0.07}s` }}
              >
                <div style={{ fontSize: 22, marginBottom: 10 }}>{icon}</div>
                <p>{label}</p>
                <h2
                  style={{
                    fontFamily: "var(--font-display)",
                    fontSize: 26,
                    fontWeight: 800,
                    letterSpacing: -1,
                    background: `linear-gradient(135deg,${color},${color}aa)`,
                    WebkitBackgroundClip: "text",
                    WebkitTextFillColor: "transparent",
                    backgroundClip: "text",
                  }}
                >
                  {value}
                </h2>
              </div>
            ))}
          </div>

          {/* Log Button + Undo Toast */}
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 16,
            }}
          >
            {deleted ? (
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 12,
                  padding: "10px 16px",
                  background: T.white25,
                  border: `1px solid ${T.border}`,
                  borderRadius: 12,
                  fontSize: 13,
                  color: T.secondary,
                }}
              >
                <span>Deleted: {deleted.type}</span>
                <button
                  onClick={handleUndoDelete}
                  style={{
                    background: T.accentDim,
                    border: `1px solid ${T.accentBorder}`,
                    borderRadius: 8,
                    color: T.accent,
                    padding: "4px 12px",
                    cursor: "pointer",
                    fontSize: 12,
                    fontWeight: 600,
                    fontFamily: "var(--font-body)",
                  }}
                >
                  Undo
                </button>
              </div>
            ) : (
              <div />
            )}
            <button
              onClick={() => setShowForm(!showForm)}
              className="primary-btn"
            >
              {showForm ? "✕ Cancel" : "+ Log Workout"}
            </button>
          </div>

          {/* Log Form */}
          {showForm && (
            <div
              className="dashboard-card"
              style={{
                marginBottom: 20,
                animation: "fadeSlideUp 0.3s ease both",
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: 1,
                  textTransform: "uppercase",
                  color: T.muted,
                  marginBottom: 16,
                }}
              >
                New Workout Entry
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
                  gap: 12,
                  marginBottom: 12,
                }}
              >
                <div>
                  <label
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: T.muted,
                      textTransform: "uppercase",
                      letterSpacing: 1,
                      display: "block",
                      marginBottom: 6,
                    }}
                  >
                    Exercise Type
                  </label>
                  <select
                    name="exercise"
                    value={form.exercise}
                    onChange={handleFormChange}
                    style={{ ...inputBase, cursor: "pointer" }}
                  >
                    {Object.keys(EX_ICON).map((k) => (
                      <option key={k} value={k}>
                        {EX_ICON[k]} {k}
                      </option>
                    ))}
                    <option value="Other">Other</option>
                  </select>
                </div>
                {form.exercise === "Other" && (
                  <div>
                    <label
                      style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: T.muted,
                        textTransform: "uppercase",
                        letterSpacing: 1,
                        display: "block",
                        marginBottom: 6,
                      }}
                    >
                      Custom Name
                    </label>
                    <input
                      name="custom"
                      value={form.custom}
                      onChange={handleFormChange}
                      placeholder="Exercise name"
                      style={inputBase}
                    />
                  </div>
                )}
                <div>
                  <label
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: T.muted,
                      textTransform: "uppercase",
                      letterSpacing: 1,
                      display: "block",
                      marginBottom: 6,
                    }}
                  >
                    Duration (min)
                  </label>
                  <input
                    name="duration"
                    type="number"
                    value={form.duration}
                    onChange={handleFormChange}
                    placeholder="30"
                    min="1"
                    style={inputBase}
                  />
                </div>
                <div>
                  <label
                    style={{
                      fontSize: 11,
                      fontWeight: 600,
                      color: T.muted,
                      textTransform: "uppercase",
                      letterSpacing: 1,
                      display: "block",
                      marginBottom: 6,
                    }}
                  >
                    Date
                  </label>
                  <input
                    name="date"
                    type="date"
                    value={form.date}
                    onChange={handleFormChange}
                    style={inputBase}
                  />
                </div>
              </div>
              {form.duration && (
                <div
                  style={{
                    fontSize: 12,
                    color: T.accent,
                    marginBottom: 12,
                    fontWeight: 600,
                  }}
                >
                  ≈ {estimatedCal} kcal estimated
                </div>
              )}
              <div style={{ marginBottom: 14 }}>
                <label
                  style={{
                    fontSize: 11,
                    fontWeight: 600,
                    color: T.muted,
                    textTransform: "uppercase",
                    letterSpacing: 1,
                    display: "block",
                    marginBottom: 6,
                  }}
                >
                  Notes (optional)
                </label>
                <input
                  name="notes"
                  value={form.notes}
                  onChange={handleFormChange}
                  placeholder="How did it go?"
                  style={inputBase}
                />
              </div>
              <button
                onClick={handleAddWorkout}
                className="primary-btn"
                disabled={!form.duration || !form.date}
              >
                Add Workout
              </button>
            </div>
          )}

          {/* Charts */}
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1fr 1fr",
              gap: 20,
              marginBottom: 20,
            }}
          >
            <div className="dashboard-card">
              <BarChart
                data={stats.weeklyData}
                valueKey="calories"
                color={T.coral}
                height={140}
                label="Weekly Calories Burned"
              />
            </div>
            <div className="dashboard-card">
              <BarChart
                data={stats.weeklyData}
                valueKey="minutes"
                color={T.teal}
                height={140}
                label="Weekly Active Minutes"
              />
            </div>
          </div>

          {/* Performance Rings */}
          <div className="dashboard-card" style={{ marginBottom: 20 }}>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: 1,
                textTransform: "uppercase",
                color: T.muted,
                marginBottom: 20,
              }}
            >
              Performance Overview
            </div>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                gap: 24,
              }}
            >
              <DonutRing
                pct={stats.consistency}
                color={T.accent}
                label="Consistency"
                sub="This week"
              />
              <DonutRing
                pct={Math.min(
                  Math.round((stats.totalMinutes / 150) * 100),
                  100,
                )}
                color={T.teal}
                label="Active Minutes"
                sub="vs 150min goal"
              />
              <DonutRing
                pct={Math.min(Math.round((stats.streak / 7) * 100), 100)}
                color={T.amber}
                label="Streak"
                sub={`${stats.streak} days`}
              />
              <DonutRing
                pct={
                  stats.totalWorkouts > 0
                    ? Math.min(
                        Math.round(
                          (stats.totalCalories / (stats.totalWorkouts * 300)) *
                            100,
                        ),
                        100,
                      )
                    : 0
                }
                color={T.coral}
                label="Avg Intensity"
                sub={`${avgCalPerWorkout} kcal/session`}
              />
            </div>
          </div>

          {/* Weight Log */}
          <div className="dashboard-card" style={{ marginBottom: 20 }}>
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: 16,
              }}
            >
              <div
                style={{
                  fontFamily: "var(--font-display)",
                  fontSize: 13,
                  fontWeight: 700,
                  letterSpacing: 1,
                  textTransform: "uppercase",
                  color: T.muted,
                }}
              >
                Weight Log
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <input
                  type="number"
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value)}
                  placeholder="kg"
                  style={{ ...inputBase, width: 90 }}
                />
                <button
                  onClick={handleAddWeight}
                  className="primary-btn"
                  style={{ padding: "8px 16px" }}
                >
                  + Add
                </button>
              </div>
            </div>
            <WeightTrendChart data={weightLog} />
          </div>

          {/* Workout History */}
          <div className="dashboard-card">
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 13,
                fontWeight: 700,
                letterSpacing: 1,
                textTransform: "uppercase",
                color: T.muted,
                marginBottom: 16,
              }}
            >
              Workout History
            </div>
            {workouts.length === 0 ? (
              <div
                style={{ textAlign: "center", padding: "40px", color: T.muted }}
              >
                <div style={{ fontSize: "40px", marginBottom: "12px" }}>🏋️</div>
                <p>No workouts logged yet. Add your first workout above!</p>
              </div>
            ) : (
              <div
                style={{ display: "flex", flexDirection: "column", gap: 10 }}
              >
                {workouts.slice(0, 20).map((w) => (
                  <div
                    key={w.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "12px 16px",
                      background: T.white4,
                      borderRadius: 12,
                      border: `1px solid ${T.border}`,
                      transition: "all 0.2s ease",
                    }}
                    onMouseEnter={(e) =>
                      (e.currentTarget.style.background = T.white25)
                    }
                    onMouseLeave={(e) =>
                      (e.currentTarget.style.background = T.white4)
                    }
                  >
                    <div
                      style={{ display: "flex", alignItems: "center", gap: 12 }}
                    >
                      <div style={{ fontSize: 22 }}>
                        {EX_ICON[w.type] || "🏃"}
                      </div>
                      <div>
                        <div style={{ fontWeight: 600, fontSize: 14 }}>
                          {w.type}
                        </div>
                        <div style={{ fontSize: 11, color: T.muted }}>
                          {w.date}
                        </div>
                        {w.notes && (
                          <div
                            style={{
                              fontSize: 11,
                              color: T.secondary,
                              marginTop: 2,
                            }}
                          >
                            {w.notes}
                          </div>
                        )}
                      </div>
                    </div>
                    <div
                      style={{
                        display: "flex",
                        gap: 16,
                        alignItems: "center",
                        fontSize: 13,
                      }}
                    >
                      <span style={{ color: T.teal }}>{w.duration} min</span>
                      <span style={{ color: T.coral, fontWeight: 600 }}>
                        {w.calories} kcal
                      </span>
                      <button
                        onClick={() => handleDelete(w.id)}
                        style={{
                          background: "rgba(239,68,68,0.1)",
                          border: "1px solid rgba(239,68,68,0.2)",
                          borderRadius: 6,
                          color: T.coral,
                          cursor: "pointer",
                          fontSize: 11,
                          padding: "4px 10px",
                          fontFamily: "var(--font-body)",
                        }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

interface ProgressPhoto {
  id: string;
  date: string;
  weight: string;
  note: string;
  dataUrl: string;
}

function PhotoProgressTab() {
  const { user } = useAuth() as any;
  const VITE_API = import.meta.env.VITE_API_URL;
  const token = () => localStorage.getItem("ft_token") || "";

  const [photos, setPhotos] = useState<ProgressPhoto[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [note, setNote] = useState("");
  const [weight, setWeight] = useState("");
  const [compare, setCompare] = useState<[number, number]>([0, 1]);
  const [view, setView] = useState<"gallery" | "compare">("gallery");
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  // Fetch photos from MongoDB
  useEffect(() => {
    fetchPhotos();
  }, []);

  const fetchPhotos = async () => {
    setLoading(true);
    try {
      const r = await fetch(`${VITE_API}/photos`, {
        headers: { Authorization: `Bearer ${token()}` },
      });
      const data = await r.json();
      if (data.success) setPhotos(data.photos);
    } catch (e) {
      setError("Could not load photos. Check backend is running.");
    } finally {
      setLoading(false);
    }
  };

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (fileRef.current) fileRef.current.value = "";

    // Compress image before uploading (resize to max 800px)
    const compressed = await compressImage(file, 800, 0.82);

    setUploading(true);
    setError("");
    try {
      const r = await fetch(`${VITE_API}/photos`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token()}`,
        },
        body: JSON.stringify({
          date: new Date().toISOString().split("T")[0],
          weight,
          note,
          dataUrl: compressed,
        }),
      });
      const data = await r.json();
      if (data.success) {
        setPhotos((prev) => [data.photo, ...prev]);
        setNote("");
        setWeight("");
      } else {
        setError(data.error || "Upload failed");
      }
    } catch {
      setError("Upload failed — check backend connection");
    } finally {
      setUploading(false);
    }
  };

  const deletePhoto = async (id: string) => {
    try {
      await fetch(`${VITE_API}/photos/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token()}` },
      });
      setPhotos((prev) => prev.filter((p) => p.id !== id));
    } catch {
      setError("Delete failed");
    }
  };

  const inSt = {
    padding: "10px 12px",
    background: "var(--bg-card-2)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    color: "var(--text-primary)",
    fontFamily: "var(--font-body)",
    fontSize: 14,
    outline: "none",
    marginTop: 0,
  } as React.CSSProperties;

  return (
    <div>
      <div className="dashboard-card" style={{ marginBottom: 16 }}>
        <h3 style={{ marginBottom: 14 }}>📸 Add Progress Photo</h3>
        <div
          style={{
            display: "flex",
            gap: 12,
            flexWrap: "wrap",
            alignItems: "flex-end",
          }}
        >
          <div style={{ flex: "0 0 130px" }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "var(--text-muted)",
                textTransform: "uppercase",
                letterSpacing: 1,
                marginBottom: 6,
              }}
            >
              Weight (kg)
            </div>
            <input
              value={weight}
              onChange={(e) => setWeight(e.target.value)}
              placeholder="72.5"
              style={inSt}
            />
          </div>
          <div style={{ flex: 2, minWidth: 200 }}>
            <div
              style={{
                fontSize: 11,
                fontWeight: 700,
                color: "var(--text-muted)",
                textTransform: "uppercase",
                letterSpacing: 1,
                marginBottom: 6,
              }}
            >
              Note
            </div>
            <input
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Week 4 — feeling stronger"
              style={inSt}
            />
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            onChange={handleUpload}
            style={{ display: "none" }}
          />
          <button
            onClick={() => fileRef.current?.click()}
            disabled={uploading}
            className="primary-btn"
            style={{ margin: 0, minWidth: 160, opacity: uploading ? 0.7 : 1 }}
          >
            {uploading ? "⏳ Uploading…" : "📷 Choose Photo"}
          </button>
        </div>
        {error && (
          <div
            style={{
              marginTop: 10,
              padding: "8px 12px",
              background: "rgba(239,68,68,0.1)",
              border: "1px solid rgba(239,68,68,0.2)",
              borderRadius: 8,
              fontSize: 13,
              color: "#ef4444",
            }}
          >
            {error}
          </div>
        )}
        <div style={{ marginTop: 8, fontSize: 11, color: "var(--text-muted)" }}>
          📦 Photos are stored in MongoDB — they persist across devices and
          logins.
        </div>
      </div>

      {loading ? (
        <div style={{ textAlign: "center", padding: "60px 20px" }}>
          <div className="spinner" style={{ margin: "0 auto" }} />
        </div>
      ) : photos.length === 0 ? (
        <div
          className="dashboard-card"
          style={{ textAlign: "center", padding: "60px 20px" }}
        >
          <div style={{ fontSize: 56, marginBottom: 12 }}>📸</div>
          <div
            style={{
              fontSize: 16,
              fontWeight: 700,
              color: "var(--text-primary)",
              marginBottom: 6,
            }}
          >
            No Photos Yet
          </div>
          <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
            Upload your first progress photo to start tracking your
            transformation.
          </div>
        </div>
      ) : (
        <>
          <div style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            {(["gallery", "compare"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                style={{
                  padding: "8px 20px",
                  borderRadius: 99,
                  border: "none",
                  cursor: "pointer",
                  fontWeight: 600,
                  fontSize: 13,
                  fontFamily: "var(--font-body)",
                  textTransform: "capitalize",
                  background: view === v ? "var(--accent)" : "var(--bg-card)",
                  color: view === v ? "#080c10" : "var(--text-secondary)",
                }}
              >
                {v}
              </button>
            ))}
          </div>
          {view === "gallery" ? (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill,minmax(210px,1fr))",
                gap: 14,
              }}
            >
              {photos.map((p, i) => (
                <div
                  key={p.id}
                  className="dashboard-card"
                  style={{ padding: 0, overflow: "hidden" }}
                >
                  <img
                    src={p.dataUrl}
                    alt={p.date}
                    style={{
                      width: "100%",
                      aspectRatio: "3/4",
                      objectFit: "cover",
                      display: "block",
                    }}
                  />
                  <div style={{ padding: "10px 12px" }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 13,
                        color: "var(--text-primary)",
                      }}
                    >
                      {new Date(p.date).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </div>
                    {p.weight && (
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--accent)",
                          marginTop: 2,
                        }}
                      >
                        ⚖️ {p.weight} kg
                      </div>
                    )}
                    {p.note && (
                      <div
                        style={{
                          fontSize: 12,
                          color: "var(--text-secondary)",
                          marginTop: 3,
                        }}
                      >
                        {p.note}
                      </div>
                    )}
                    <div style={{ display: "flex", gap: 6, marginTop: 8 }}>
                      <button
                        onClick={() => setCompare([i, compare[1]])}
                        style={{
                          flex: 1,
                          padding: "4px 0",
                          fontSize: 11,
                          background: "rgba(61,220,132,0.1)",
                          border: "1px solid rgba(61,220,132,0.2)",
                          borderRadius: 6,
                          color: "var(--accent)",
                          cursor: "pointer",
                          fontFamily: "var(--font-body)",
                        }}
                      >
                        Before
                      </button>
                      <button
                        onClick={() => setCompare([compare[0], i])}
                        style={{
                          flex: 1,
                          padding: "4px 0",
                          fontSize: 11,
                          background: "rgba(14,165,233,0.1)",
                          border: "1px solid rgba(14,165,233,0.2)",
                          borderRadius: 6,
                          color: "#0ea5e9",
                          cursor: "pointer",
                          fontFamily: "var(--font-body)",
                        }}
                      >
                        After
                      </button>
                      <button
                        onClick={() => deletePhoto(p.id)}
                        style={{
                          padding: "4px 8px",
                          fontSize: 11,
                          background: "rgba(239,68,68,0.08)",
                          border: "1px solid rgba(239,68,68,0.2)",
                          borderRadius: 6,
                          color: "#ef4444",
                          cursor: "pointer",
                          fontFamily: "var(--font-body)",
                        }}
                      >
                        🗑
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="dashboard-card">
              <h3 style={{ marginBottom: 16 }}>Before / After Comparison</h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 16,
                }}
              >
                {["Before", "After"].map((label, si) => {
                  const p = photos[compare[si]];
                  return (
                    <div key={label}>
                      <div
                        style={{
                          fontSize: 11,
                          fontWeight: 700,
                          textTransform: "uppercase",
                          letterSpacing: 1,
                          color: si === 0 ? "#f59e0b" : "#3ddc84",
                          marginBottom: 8,
                        }}
                      >
                        {label}
                      </div>
                      {p ? (
                        <>
                          <img
                            src={p.dataUrl}
                            alt={label}
                            style={{
                              width: "100%",
                              aspectRatio: "3/4",
                              objectFit: "cover",
                              borderRadius: 12,
                            }}
                          />
                          <div
                            style={{
                              marginTop: 6,
                              fontSize: 12,
                              color: "var(--text-secondary)",
                            }}
                          >
                            {new Date(p.date).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "short",
                            })}
                            {p.weight ? ` — ${p.weight}kg` : ""}
                          </div>
                        </>
                      ) : (
                        <div
                          style={{
                            aspectRatio: "3/4",
                            background: "var(--bg-card-2)",
                            borderRadius: 12,
                            border: "2px dashed var(--border)",
                            display: "flex",
                            alignItems: "center",
                            justifyContent: "center",
                            color: "var(--text-muted)",
                            fontSize: 13,
                          }}
                        >
                          Use "{label}" in gallery
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// Compress image to reduce size for MongoDB storage
async function compressImage(
  file: File,
  maxDim: number,
  quality: number,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      let { width, height } = img;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height / width) * maxDim);
          width = maxDim;
        } else {
          width = Math.round((width / height) * maxDim);
          height = maxDim;
        }
      }
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.onerror = reject;
    img.src = url;
  });
}
