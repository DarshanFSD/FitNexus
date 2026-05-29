import { useState, useMemo, useEffect, type ChangeEvent } from "react";
import { getLiveStats } from "../utils/progressStore";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useAuth } from "../context/AuthContext";
import type { ProfileForm, LiveStats, Badge } from "../types";
import { api } from "../utils/api";

const kgToLbs = (kg: number) => +(kg * 2.20462).toFixed(1);
const lbsToKg = (lbs: number) => +(lbs / 2.20462).toFixed(1);
const cmToFtIn = (cm: number) => { const i = cm / 2.54; return `${Math.floor(i/12)}ft ${Math.round(i%12)}in`; };
const ftInToCm = (s: string) => { const [ft,rem] = s.split("ft"); const i = parseFloat((rem||"").replace("in","").trim())||0; return +((parseFloat(ft)*12+i)*2.54).toFixed(1); };

function calcBMI(w: number, h: number) { const hm=h/100; if(!hm||!w||isNaN(w)||isNaN(hm)) return null; return +(w/(hm*hm)).toFixed(1); }
function bmiCategory(b: number) {
  if(b<18.5) return { label:"Underweight", color:"#60a5fa" };
  if(b<25) return { label:"Healthy ✓", color:"#3ddc84" };
  if(b<30) return { label:"Overweight", color:"#f97316" };
  return { label:"Obese", color:"#ef4444" };
}
function buildBadges(p: LiveStats): Badge[] {
  return [
    { icon:"🔥", label:"Streak Starter", desc:"7-day streak", color:"#f97316", earned:p.streak>=7 },
    { icon:"💎", label:"Streak Master", desc:"14-day streak", color:"#818cf8", earned:p.streak>=14 },
    { icon:"👟", label:"First Step", desc:"First workout logged", color:"#3ddc84", earned:p.totalWorkouts>=1 },
    { icon:"💪", label:"Consistent", desc:"50 workouts done", color:"#00d4c8", earned:p.totalWorkouts>=50 },
    { icon:"🏆", label:"Century Club", desc:"100 workouts done", color:"#f5a623", earned:p.totalWorkouts>=100 },
    { icon:"🚀", label:"Calorie Crusher", desc:"10k calories burnt", color:"#ef4444", earned:p.caloriesBurnt>=10000 },
    { icon:"⚡", label:"Power Surge", desc:"30 days active", color:"#facc15", earned:p.daysActive>=30 },
    { icon:"🌟", label:"Elite", desc:"200 workouts done", color:"#c084fc", earned:p.totalWorkouts>=200 },
  ];
}

// T uses CSS vars so both dark and light modes work
const T = {
  accent:"var(--accent)", teal:"var(--teal)", border:"var(--border)",
  muted:"var(--text-muted)", secondary:"var(--text-secondary)",
  white4:"var(--bg-card-2)", white25:"var(--bg-hover)"
} as const;

function FieldRow({ label, name, icon, displayValue, rawValue, editMode, onChange }: { label:string;name:string;icon:string;displayValue:string;rawValue:string;editMode:boolean;onChange:(e:ChangeEvent<HTMLInputElement>)=>void }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:14, padding:"12px 14px", borderRadius:12, border:`1px solid ${editMode?"rgba(61,220,132,0.25)":"transparent"}`, background:editMode?"rgba(61,220,132,0.03)":"transparent" }}>
      <div style={{ width:36, height:36, borderRadius:10, background:T.white4, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, flexShrink:0 }}>{icon}</div>
      <div style={{ flex:1 }}>
        <div style={{ fontSize:11, fontWeight:600, letterSpacing:1, textTransform:"uppercase", color:T.muted, marginBottom:3 }}>{label}</div>
        {editMode ? (
          <input name={name} value={rawValue} onChange={onChange} autoComplete="off"
            style={{ fontSize:14, fontWeight:500, color:"var(--text-primary)", background:"rgba(61,220,132,0.07)", border:"1px solid rgba(61,220,132,0.25)", borderRadius:8, padding:"5px 10px", fontFamily:"var(--font-body)", outline:"none", width:"100%", marginTop:0 }} />
        ) : (
          <div style={{ fontSize:14, fontWeight:500, color:"var(--text-primary)" }}>{displayValue || <span style={{color:T.muted}}>Not set</span>}</div>
        )}
      </div>
    </div>
  );
}

function SelectRow({ label, name, icon, value, options, editMode, onChange }: { label:string;name:string;icon:string;value:string;options:string[];editMode:boolean;onChange:(v:string)=>void }) {
  return (
    <div style={{ display:"flex", alignItems:"center", gap:14, padding:"12px 14px", borderRadius:12, border:`1px solid ${editMode?"rgba(61,220,132,0.25)":"transparent"}`, background:editMode?"rgba(61,220,132,0.03)":"transparent" }}>
      <div style={{ width:36, height:36, borderRadius:10, background:T.white4, display:"flex", alignItems:"center", justifyContent:"center", fontSize:16, flexShrink:0 }}>{icon}</div>
      <div style={{ flex:1 }}>
        <div style={{ fontSize:11, fontWeight:600, letterSpacing:1, textTransform:"uppercase", color:T.muted, marginBottom:3 }}>{label}</div>
        {editMode ? (
          <select name={name} value={value} onChange={e=>onChange(e.target.value)}
            style={{ fontSize:14, fontWeight:500, color:"var(--text-primary)", background:"var(--bg-card-2)", border:"1px solid rgba(61,220,132,0.25)", borderRadius:8, padding:"5px 10px", fontFamily:"var(--font-body)", outline:"none", width:"100%", marginTop:0 }}>
            {options.map(o => <option key={o}>{o}</option>)}
          </select>
        ) : (
          <div style={{ fontSize:14, fontWeight:500, color:"var(--text-primary)" }}>{value || <span style={{color:T.muted}}>Not set</span>}</div>
        )}
      </div>
    </div>
  );
}

function ToggleRow({ icon, label, desc, val, onToggle }: { icon:string;label:string;desc:string;val:boolean;onToggle:()=>void }) {
  return (
    <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", padding:"13px 14px", borderRadius:12, cursor:"pointer" }}
      onMouseEnter={e=>(e.currentTarget.style.background=T.white25)} onMouseLeave={e=>(e.currentTarget.style.background="transparent")}>
      <div>
        <div style={{ fontSize:14, fontWeight:500, color:"var(--text-primary)" }}>{icon} {label}</div>
        <div style={{ fontSize:11, color:T.muted, marginTop:2 }}>{desc}</div>
      </div>
      <div onClick={onToggle} style={{ width:44, height:24, borderRadius:99, background:val?T.accent:"rgba(255,255,255,0.1)", position:"relative", cursor:"pointer", transition:"var(--transition)", flexShrink:0 }}>
        <div style={{ position:"absolute", top:3, left:val?"calc(100% - 21px)":3, width:18, height:18, borderRadius:"50%", background:val?"#080c10":T.muted, transition:"var(--transition)" }} />
      </div>
    </div>
  );
}

// ── Change Password Modal ─────────────────────────────────
function ChangePasswordModal({ onClose }: { onClose:()=>void }) {
  const { changePassword } = useAuth() as any;
  const [oldPw, setOldPw] = useState("");
  const [newPw, setNewPw] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError("");
    if (newPw !== confirm) { setError("New passwords don't match"); return; }
    if (newPw.length < 6) { setError("Password must be at least 6 characters"); return; }
    setLoading(true);
    try {
      await changePassword(oldPw, newPw);
      setSuccess(true);
      setTimeout(onClose, 1500);
    } catch(e:any) { setError(e.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="modal-overlay" onClick={e=>e.target===e.currentTarget&&onClose()}>
      <div className="modal-card">
        <div style={{ fontFamily:"var(--font-display)", fontSize:20, fontWeight:800, marginBottom:6 }}>🔒 Change Password</div>
        <div style={{ fontSize:13, color:T.secondary, marginBottom:24 }}>Your password is stored locally and securely hashed.</div>
        {success ? (
          <div style={{ textAlign:"center", padding:"20px 0", color:T.accent, fontSize:16, fontWeight:700 }}>✓ Password changed successfully!</div>
        ) : (
          <>
            {error && <div style={{ background:"rgba(239,68,68,0.1)", border:"1px solid rgba(239,68,68,0.3)", borderRadius:8, padding:"10px 14px", color:"#ef4444", fontSize:13, marginBottom:16 }}>{error}</div>}
            <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
              <div><label>Current Password</label><input type="password" value={oldPw} onChange={e=>setOldPw(e.target.value)} placeholder="••••••••" /></div>
              <div><label>New Password</label><input type="password" value={newPw} onChange={e=>setNewPw(e.target.value)} placeholder="Min 6 characters" /></div>
              <div><label>Confirm New Password</label><input type="password" value={confirm} onChange={e=>setConfirm(e.target.value)} placeholder="Repeat new password" /></div>
            </div>
            <div style={{ display:"flex", gap:10, marginTop:24 }}>
              <button onClick={handleSubmit} disabled={loading} className="primary-btn" style={{ flex:1, margin:0 }}>{loading?"Updating...":"Update Password"}</button>
              <button onClick={onClose} className="secondary-btn" style={{ flex:1, margin:0 }}>Cancel</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// ── Export & PDF ──────────────────────────────────────────
function exportDataAsJSON(profile: ProfileForm, stats: LiveStats) {
  const data = {
    exportedAt: new Date().toISOString(),
    profile,
    stats,
    nutrition: JSON.parse(localStorage.getItem("ft_nutrition") || "[]"),
    workouts: JSON.parse(localStorage.getItem("ft_workouts") || "[]"),
    mood: JSON.parse(localStorage.getItem("ft_moodData") || "{}"),
  };
  const blob = new Blob([JSON.stringify(data, null, 2)], { type:"application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `fitnexus_export_${new Date().toISOString().split("T")[0]}.json`;
  a.click();
}

function drawMiniChart(
  labels: string[], values: number[], color: string, title: string, width=400, height=120
): string {
  const canvas = document.createElement("canvas");
  canvas.width = width; canvas.height = height + 40;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#f8fafc"; ctx.fillRect(0, 0, canvas.width, canvas.height);

  // Title
  ctx.fillStyle = "#0f172a"; ctx.font = "bold 13px Arial"; ctx.textAlign = "left";
  ctx.fillText(title, 10, 20);

  const max = Math.max(...values, 1);
  const bw = (width - 40) / labels.length - 4;

  labels.forEach((l, i) => {
    const bh = ((values[i] || 0) / max) * height * 0.85;
    const x = 20 + i * (bw + 4);
    const y = 30 + height - bh;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(x, y, bw, bh, 3);
    ctx.fill();
    // Label
    ctx.fillStyle = "#94a3b8"; ctx.font = "9px Arial"; ctx.textAlign = "center";
    ctx.fillText(l.slice(0,3), x + bw/2, canvas.height - 4);
    // Value on bar
    if (values[i] > 0) {
      ctx.fillStyle = "#0f172a"; ctx.font = "bold 9px Arial";
      ctx.fillText(String(values[i]), x + bw/2, Math.max(y - 3, 35));
    }
  });

  return canvas.toDataURL("image/png");
}

function generatePDF(profile: ProfileForm, stats: LiveStats) {
  const nutrition = JSON.parse(localStorage.getItem("ft_nutrition") || "[]");
  const workouts = JSON.parse(localStorage.getItem("ft_workouts") || "[]");
  const today = new Date().toLocaleDateString("en-IN", { day:"numeric", month:"long", year:"numeric" });

  // Build last-7-days chart data
  const last7 = Array.from({length:7}, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6-i));
    const ds = d.toISOString().split("T")[0];
    const dayN = JSON.parse(localStorage.getItem("ft_nutrition")||"[]").filter((l:any)=>l.date===ds);
    const dayW = JSON.parse(localStorage.getItem("ft_workouts")||"[]").filter((w:any)=>w.date===ds);
    return {
      label: d.toLocaleDateString("en-US",{weekday:"short"}),
      calories: dayN.reduce((s:number,l:any)=>s+l.calories,0),
      burned:   dayW.reduce((s:number,w:any)=>s+w.calories,0),
    };
  });

  const calChart     = drawMiniChart(last7.map(d=>d.label), last7.map(d=>d.calories), "#16a34a", "Calories Consumed (Last 7 Days)");
  const burnChart    = drawMiniChart(last7.map(d=>d.label), last7.map(d=>d.burned),   "#f97316", "Calories Burned (Last 7 Days)");
  const weightLog    = JSON.parse(localStorage.getItem("ft_weightLog")||"[]") as Array<{kg:number;date:string}>;
  const weightChart  = weightLog.length >= 2
    ? drawMiniChart(weightLog.slice(-8).map((_,i)=>`W${i+1}`), weightLog.slice(-8).map(w=>w.kg), "#818cf8", "Weight Trend (kg)")
    : null;
  
  const html = `<!DOCTYPE html>
<html>
<head>
<title>FitNexus Report - ${profile.name || "Athlete"}</title>
<style>
  body{font-family:Arial,sans-serif;background:#fff;color:#111;margin:0;padding:32px}
  h1{color:#0a7a4a;font-size:28px;margin-bottom:4px}
  h2{color:#0a7a4a;font-size:16px;border-bottom:2px solid #0a7a4a;padding-bottom:6px;margin-top:28px}
  .meta{color:#666;font-size:13px;margin-bottom:24px}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0}
  .card{background:#f7faf8;border:1px solid #d1e7dd;border-radius:8px;padding:14px}
  .stat-val{font-size:28px;font-weight:700;color:#0a7a4a}
  .stat-label{font-size:12px;color:#555;text-transform:uppercase;letter-spacing:1px}
  table{width:100%;border-collapse:collapse;margin-top:12px;font-size:13px}
  th{background:#0a7a4a;color:#fff;padding:8px 12px;text-align:left}
  td{padding:7px 12px;border-bottom:1px solid #eee}
  tr:nth-child(even) td{background:#f9f9f9}
  .badge{display:inline-block;background:#e6f4ed;border:1px solid #0a7a4a;border-radius:4px;padding:3px 8px;font-size:12px;margin:3px}
  @media print{body{margin:0;padding:20px}}
</style>
</head>
<body>
<h1>🏃 FitNexus Fitness Report</h1>
<div class="meta">Generated for: <strong>${profile.name || "Athlete"}</strong> · ${today}</div>

<h2>Profile Summary</h2>
<div class="grid">
  <div class="card"><div class="stat-label">Goal</div><div style="font-size:16px;font-weight:600;color:#0a7a4a;margin-top:4px">${profile.goal || "Not set"}</div></div>
  <div class="card"><div class="stat-label">Activity Level</div><div style="font-size:16px;font-weight:600;color:#0a7a4a;margin-top:4px">${profile.activityLevel || "Not set"}</div></div>
  <div class="card"><div class="stat-label">Weight</div><div style="font-size:16px;font-weight:600;color:#0a7a4a;margin-top:4px">${profile.weight ? profile.weight+" kg" : "Not set"}</div></div>
  <div class="card"><div class="stat-label">Height</div><div style="font-size:16px;font-weight:600;color:#0a7a4a;margin-top:4px">${profile.height ? profile.height+" cm" : "Not set"}</div></div>
</div>

<h2>Activity Stats</h2>
<div class="grid">
  <div class="card"><div class="stat-val">${stats.totalWorkouts}</div><div class="stat-label">Total Workouts</div></div>
  <div class="card"><div class="stat-val">${stats.caloriesBurnt}</div><div class="stat-label">Calories Burnt</div></div>
  <div class="card"><div class="stat-val">${stats.streak}d</div><div class="stat-label">Current Streak</div></div>
  <div class="card"><div class="stat-val">${stats.daysActive}</div><div class="stat-label">Days Active</div></div>
</div>

<h2>Recent Nutrition Logs (Last 10)</h2>
<table>
  <tr><th>Date</th><th>Food</th><th>Calories</th><th>Protein</th><th>Carbs</th><th>Fats</th></tr>
  ${nutrition.slice(-10).map((n:any)=>`<tr><td>${n.date||"-"}</td><td>${n.foodName||n.name||"-"}</td><td>${n.calories||0} kcal</td><td>${n.protein||0}g</td><td>${n.carbs||0}g</td><td>${n.fats||0}g</td></tr>`).join("")||"<tr><td colspan='6' style='text-align:center;color:#999'>No nutrition data logged yet</td></tr>"}
</table>

<h2>Weekly Activity Charts</h2>
  <div style="display:grid;grid-template-columns:1fr 1fr;gap:16px;margin:16px 0">
    <img src="${calChart}" style="width:100%;border-radius:8px;border:1px solid #e2e8f0"/>
    <img src="${burnChart}" style="width:100%;border-radius:8px;border:1px solid #e2e8f0"/>
    ${weightChart ? `<img src="${weightChart}" style="width:100%;border-radius:8px;border:1px solid #e2e8f0;grid-column:1/-1"/>` : ""}
  </div>

<h2>Recent Workouts (Last 10)</h2>
<table>
  <tr><th>Date</th><th>Type</th><th>Duration</th><th>Calories</th></tr>
  ${workouts.slice(-10).map((w:any)=>`<tr><td>${w.date||"-"}</td><td>${w.type||w.muscle||"Workout"}</td><td>${w.duration||0} min</td><td>${w.calories||0} kcal</td></tr>`).join("")||"<tr><td colspan='4' style='text-align:center;color:#999'>No workout data logged yet</td></tr>"}
</table>

<div style="margin-top:32px;font-size:11px;color:#999;text-align:center">FitNexus · Track | Connect | Achieve · Exported ${today}</div>
</body>
</html>`;
  const w = window.open("", "_blank");
  if (w) {
    w.document.write(html);
    w.document.close();
    setTimeout(() => w.print(), 500);
  }
}

// ── Profile-based Recommendations ────────────────────────
function getRecommendations(profile: ProfileForm) {
  const goal = (profile.goal || "").toLowerCase();
  const activity = (profile.activityLevel || "").toLowerCase();
  const weight = parseFloat(profile.weight) || 0;
  const height = parseFloat(profile.height) || 0;
  const age = parseInt(profile.age) || 0;
  const bmi = height > 0 && weight > 0 ? +(weight / Math.pow(height/100, 2)).toFixed(1) : null;

  const recs: { icon:string; title:string; desc:string; color:string }[] = [];

  // Goal-based
  if (goal.includes("lose") || goal.includes("weight loss") || goal.includes("fat")) {
    recs.push({ icon:"🏃", title:"Cardio Focus", desc:"Aim for 150+ min moderate cardio/week. HIIT 3x/week burns fat efficiently.", color:"#f97316" });
    recs.push({ icon:"🥗", title:"Caloric Deficit", desc:`Target ${Math.round((weight*24*0.8))} kcal/day. Prioritize protein (${Math.round(weight*1.6)}g/day) to preserve muscle.`, color:"#3ddc84" });
  } else if (goal.includes("gain") || goal.includes("muscle") || goal.includes("bulk")) {
    recs.push({ icon:"💪", title:"Progressive Overload", desc:"Increase weights by 2.5-5% weekly. Train each muscle 2x/week for hypertrophy.", color:"#818cf8" });
    recs.push({ icon:"🍗", title:"Caloric Surplus", desc:`Target ${Math.round((weight*24*1.15))} kcal/day. Eat ${Math.round(weight*2)}g protein daily to build muscle.`, color:"#f5a623" });
  } else {
    recs.push({ icon:"⚖️", title:"Balanced Training", desc:"Mix strength (3x/week) and cardio (2x/week) for overall fitness.", color:"#00d4c8" });
    recs.push({ icon:"🥦", title:"Maintenance Nutrition", desc:`Target ${Math.round(weight*24)} kcal/day. Balanced macros: 40% carbs, 30% protein, 30% fat.`, color:"#3ddc84" });
  }

  // Activity-based
  if (activity.includes("sedentary") || activity.includes("low")) {
    recs.push({ icon:"🚶", title:"Start Moving", desc:"Start with 20-min daily walks. Gradually increase to 30-45 min of structured exercise.", color:"#60a5fa" });
  } else if (activity.includes("high") || activity.includes("very") || activity.includes("athlete")) {
    recs.push({ icon:"😴", title:"Recovery Priority", desc:"High activity demands 8-9h sleep and 48h muscle group rest. Add active recovery days.", color:"#c084fc" });
  }

  // BMI-based
  if (bmi && bmi > 27) {
    recs.push({ icon:"💧", title:"Hydration Critical", desc:"Drink 3-4L water daily. Proper hydration boosts metabolism by up to 30%.", color:"#38bdf8" });
  }
  if (age > 40) {
    recs.push({ icon:"🧘", title:"Mobility & Flexibility", desc:"Add 10-15 min daily stretching. Prevents injury and improves recovery as you age.", color:"#fb923c" });
  }

  // Always
  recs.push({ icon:"💤", title:"Sleep for Gains", desc:"7-9h sleep is when muscles repair. Poor sleep increases cortisol and sabotages results.", color:"#818cf8" });

  return recs.slice(0, 4);
}

// ── Main Profile Component ────────────────────────────────
export default function Profile() {
  const { user, logout, updateUser } = useAuth() as any;
  const [editMode, setEditMode] = useState(false);
  const [saved, setSaved] = useState(false);
  const [showChangePw, setShowChangePw] = useState(false);

  // No predefined defaults — start blank, pull from auth user
  const [form, setForm] = useLocalStorage<ProfileForm>(`ft_profile_${user?._id || "guest"}`, {
    name: user?.name || "",
    email: user?.email || "",
    age: "",
    goal: "",
    weight: "",
    height: "",
    activityLevel: "",
    bio: "",
  });

  // Load profile from backend on mount
  useEffect(() => {
    if (!user?._id) return;
    api.get<{ profile: Partial<ProfileForm> }>("/profile")
      .then(data => {
        if (data.profile && Object.keys(data.profile).length > 0) {
          setForm(f => ({
            ...f,
            name: f.name || user.name || "",
            email: f.email || user.email || "",
            age: data.profile.age || f.age,
            goal: data.profile.goal || f.goal,
            weight: data.profile.weight || f.weight,
            height: data.profile.height || f.height,
            activityLevel: data.profile.activityLevel || f.activityLevel,
            bio: data.profile.bio || f.bio,
          }));
        } else if (!form.name) {
          setForm(f => ({ ...f, name: user.name || "", email: user.email || "" }));
        }
      })
      .catch(() => {
        if (!form.name) setForm(f => ({ ...f, name: user.name || "", email: user.email || "" }));
      });
  }, [user?._id]);

  const [metricWeight, setMetricWeight] = useLocalStorage<number>(`ft_wkg_${user?._id}`, 0);
  const [metricHeight, setMetricHeight] = useLocalStorage<number>(`ft_hcm_${user?._id}`, 0);
  const [weightInput, setWeightInput] = useLocalStorage<string>(`ft_win_${user?._id}`, "");
  const [heightInput, setHeightInput] = useLocalStorage<string>(`ft_hin_${user?._id}`, "");
  const [units, setUnits] = useLocalStorage<string>(`ft_units_${user?._id}`, "metric");
  const [notifications, setNotifications] = useLocalStorage<boolean>(`ft_notif_${user?._id}`, true);

  const liveStats: LiveStats = getLiveStats();
  const bmi = useMemo(() => calcBMI(metricWeight, metricHeight), [metricWeight, metricHeight]);
  const bmiCat = useMemo(() => bmi ? bmiCategory(bmi) : null, [bmi]);
  const badges = useMemo(() => buildBadges(liveStats), [liveStats.totalWorkouts, liveStats.caloriesBurnt, liveStats.streak]);
  const earnedCount = badges.filter(b => b.earned).length;
  const recommendations = useMemo(() => getRecommendations(form), [form.goal, form.activityLevel, form.weight, form.height, form.age]);

  const isProfileComplete = !!(form.name && form.goal && form.weight && form.height && form.activityLevel);

  const handleChange = (e: ChangeEvent<HTMLInputElement>) => {
    setForm(p => ({ ...p, [e.target.name]: e.target.value }));
  };

  const handleSave = () => {
    if (user && form.name !== user.name) updateUser({ ...user, name: form.name });
    const w = parseFloat(weightInput);
    const h = parseFloat(heightInput);
    if (!isNaN(w) && w > 0) setMetricWeight(units==="imperial" ? lbsToKg(w) : w);
    if (!isNaN(h) && h > 0) setMetricHeight(units==="imperial" ? ftInToCm(heightInput) : h);
    const updatedForm = { ...form, weight: units==="imperial" ? String(lbsToKg(parseFloat(weightInput)||0)) : weightInput, height: units==="imperial" ? String(ftInToCm(heightInput)) : heightInput };
    setForm(updatedForm);
    // Persist to backend
    api.put("/profile", { ...updatedForm, name: updatedForm.name }).catch(() => {});
    setEditMode(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const handleUnitSwitch = (u: string) => {
    if (u === units) return;
    if (u==="imperial") { setWeightInput(String(kgToLbs(metricWeight))); setHeightInput(cmToFtIn(metricHeight)); }
    else { setWeightInput(String(metricWeight)); setHeightInput(String(metricHeight)); }
    setUnits(u);
  };

  const handleWeightChange = (e: ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value; setWeightInput(v);
    const n = parseFloat(v);
    if(!isNaN(n)) setMetricWeight(units==="imperial" ? lbsToKg(n) : n);
  };
  const handleHeightChange = (e: ChangeEvent<HTMLInputElement>) => {
    const v = e.target.value; setHeightInput(v);
    if(units==="imperial") { const c=ftInToCm(v); if(!isNaN(c)&&c>0) setMetricHeight(c); }
    else { const n=parseFloat(v); if(!isNaN(n)) setMetricHeight(n); }
  };

  const initials = (form.name || user?.name || "??").split(" ").map((w:string) => w[0]).slice(0,2).join("").toUpperCase();
  const displayName = (form.name || user?.name || "Athlete").split(" ")[0];
  const calDisplay = liveStats.caloriesBurnt >= 1000 ? `${(liveStats.caloriesBurnt/1000).toFixed(0)}k` : `${liveStats.caloriesBurnt}`;

  const bmiGaugeR = 80;
  const bmiCirc = Math.PI * bmiGaugeR;
  const arc = bmiCirc * 0.5;
  const bmiStrokeDash = bmi ? `${(Math.min(Math.max((bmi-10)/30,0),1)*arc).toFixed(1)} ${bmiCirc.toFixed(1)}` : `0 ${bmiCirc.toFixed(1)}`;

  const timeOfDay = () => { const h = new Date().getHours(); if(h<12) return "Morning"; if(h<17) return "Afternoon"; return "Evening"; };

  return (
    <div className="layout">
      {showChangePw && <ChangePasswordModal onClose={() => setShowChangePw(false)} />}

      <div className="page-header">
        <h1>Good {timeOfDay()}, {displayName}! 👋</h1>
        <p>Manage your profile and see personalized recommendations.</p>
      </div>

      {saved && (
        <div style={{ position:"fixed", top:20, right:20, zIndex:999, padding:"12px 20px", background:"rgba(61,220,132,0.15)", border:"1px solid rgba(61,220,132,0.4)", borderRadius:12, color:"#3ddc84", fontWeight:700, fontSize:14 }}>
          ✓ Profile saved!
        </div>
      )}

      {!isProfileComplete && (
        <div style={{ background:"rgba(245,166,35,0.1)", border:"1px solid rgba(245,166,35,0.3)", borderRadius:14, padding:"16px 20px", marginBottom:24, display:"flex", alignItems:"center", gap:14 }}>
          <span style={{ fontSize:24 }}>⚠️</span>
          <div>
            <div style={{ fontWeight:700, color:"#f5a623", fontSize:14 }}>Complete Your Profile</div>
            <div style={{ fontSize:13, color:"var(--text-secondary)", marginTop:2 }}>Add your goal, weight, height and activity level to get personalized recommendations.</div>
          </div>
          <button onClick={() => setEditMode(true)} style={{ marginLeft:"auto", padding:"8px 16px", background:"rgba(245,166,35,0.2)", border:"1px solid rgba(245,166,35,0.4)", borderRadius:8, color:"#f5a623", fontWeight:700, fontSize:13, cursor:"pointer", fontFamily:"var(--font-body)", whiteSpace:"nowrap" }}>
            Complete Now →
          </button>
        </div>
      )}

      {/* Avatar Hero */}
      <div className="dashboard-card" style={{ display:"flex", alignItems:"center", gap:32, flexWrap:"wrap", marginBottom:24 }}>
        <div style={{ position:"relative", flexShrink:0 }}>
          <div style={{ width:86, height:86, borderRadius:"50%", background:`linear-gradient(135deg,#3ddc84,#00d4c8)`, display:"flex", alignItems:"center", justifyContent:"center", fontFamily:"var(--font-display)", fontSize:30, fontWeight:800, color:"#080c10", boxShadow:"0 0 0 4px rgba(61,220,132,0.15),0 8px 24px rgba(0,0,0,0.4)" }}>
            {initials}
          </div>
        </div>
        <div style={{ flex:1 }}>
          <div style={{ fontFamily:"var(--font-display)", fontSize:22, fontWeight:800, color:"var(--text-primary)" }}>{form.name || user?.name || "Complete your profile"}</div>
          <div style={{ fontSize:13, color:"#8b949e", marginTop:4 }}>{form.email || user?.email}</div>
          <div style={{ fontSize:12, color:"#4a5a6a", marginTop:4 }}>
            {form.goal ? `Goal: ${form.goal}` : "No goal set"} {form.age ? `· Age ${form.age}` : ""}
          </div>
        </div>
        {[{ label:"Workouts", value:liveStats.totalWorkouts, color:"#3ddc84" },{ label:"Cal Burnt", value:calDisplay, color:"#f97316" },{ label:"Streak", value:`${liveStats.streak}d`, color:"#fbbf24" },{ label:"Days Active", value:liveStats.daysActive, color:"#00d4c8" }].map(s => (
          <div key={s.label} style={{ textAlign:"center", padding:"0 16px" }}>
            <div style={{ fontSize:24, fontWeight:800, fontFamily:"var(--font-display)", color:s.color }}>{s.value}</div>
            <div style={{ fontSize:10, color:"#4a5a6a", textTransform:"uppercase", letterSpacing:1 }}>{s.label}</div>
          </div>
        ))}
        <div style={{ display:"flex", gap:10, marginLeft:"auto" }}>
          {editMode ? (
            <>
              <button onClick={handleSave} className="primary-btn" style={{ padding:"10px 20px", margin:0 }}>Save</button>
              <button onClick={() => setEditMode(false)} className="secondary-btn" style={{ padding:"10px 20px", margin:0 }}>Cancel</button>
            </>
          ) : (
            <button onClick={() => setEditMode(true)} className="primary-btn" style={{ padding:"10px 20px", margin:0 }}>✎ Edit Profile</button>
          )}
        </div>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20 }}>
        {/* Personal Info */}
        <div className="dashboard-card">
          <div style={{ fontFamily:"var(--font-display)", fontSize:13, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"#4a5a6a", marginBottom:16 }}>Personal Info</div>
          <FieldRow label="Full Name" name="name" icon="👤" displayValue={form.name} rawValue={form.name} editMode={editMode} onChange={handleChange} />
          <FieldRow label="Email" name="email" icon="✉️" displayValue={form.email} rawValue={form.email} editMode={editMode} onChange={handleChange} />
          <FieldRow label="Age" name="age" icon="🎂" displayValue={form.age ? `${form.age} years old` : ""} rawValue={form.age} editMode={editMode} onChange={handleChange} />
          <SelectRow label="Fitness Goal" name="goal" icon="🎯" value={form.goal} options={["","Lose Weight","Gain Muscle","Maintain Fitness","Improve Endurance","Get Stronger"]} editMode={editMode} onChange={v=>setForm(f=>({...f,goal:v}))} />
          <SelectRow label="Activity Level" name="activityLevel" icon="⚡" value={form.activityLevel} options={["","Sedentary","Lightly Active","Moderately Active","Very Active","Athlete"]} editMode={editMode} onChange={v=>setForm(f=>({...f,activityLevel:v}))} />

          <div style={{ marginTop:12, padding:"10px 0", borderTop:"1px solid #1f2937" }}>
            <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:12 }}>
              <div style={{ fontSize:11, fontWeight:600, letterSpacing:1, textTransform:"uppercase", color:"#4a5a6a" }}>Units</div>
              <div style={{ display:"flex", gap:6 }}>
                {["metric","imperial"].map(u => (
                  <button key={u} onClick={() => handleUnitSwitch(u)} style={{ padding:"4px 12px", borderRadius:8, background:units===u?"#3ddc84":"rgba(255,255,255,0.04)", border:"none", color:units===u?"#080c10":"#8b949e", fontWeight:600, fontSize:11, cursor:"pointer", fontFamily:"var(--font-body)", textTransform:"capitalize" }}>{u}</button>
                ))}
              </div>
            </div>
            <FieldRow label={`Weight (${units==="imperial"?"lbs":"kg"})`} name="weight" icon="⚖️" displayValue={weightInput ? `${weightInput} ${units==="imperial"?"lbs":"kg"}` : ""} rawValue={weightInput} editMode={editMode} onChange={handleWeightChange} />
            <FieldRow label={`Height (${units==="imperial"?"ft in":"cm"})`} name="height" icon="📏" displayValue={heightInput ? (units==="imperial"?heightInput:`${heightInput} cm`) : ""} rawValue={heightInput} editMode={editMode} onChange={handleHeightChange} />
          </div>
        </div>

        {/* BMI Card */}
        <div className="dashboard-card" style={{ textAlign:"center" }}>
          <div style={{ fontFamily:"var(--font-display)", fontSize:13, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"#4a5a6a", marginBottom:16 }}>BMI Calculator</div>
          <svg width="200" height="110" viewBox="0 0 200 110" style={{ overflow:"visible" }}>
            <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="14" strokeLinecap="round" />
            <path d="M 20 100 A 80 80 0 0 1 180 100" fill="none" stroke={bmiCat?.color||"#4a5a6a"} strokeWidth="14" strokeLinecap="round" strokeDasharray={bmiStrokeDash} style={{ transition:"stroke-dasharray 1s ease" }} />
            {[{label:"Under",x:10,y:60,color:"#60a5fa"},{label:"Normal",x:78,y:22,color:"#3ddc84"},{label:"Over",x:148,y:40,color:"#f97316"},{label:"Obese",x:170,y:72,color:"#ef4444"}].map(m=>(
              <text key={m.label} x={m.x} y={m.y} textAnchor="middle" fill={m.color} fontSize="9" fontWeight="600">{m.label}</text>
            ))}
          </svg>
          <div style={{ fontSize:36, fontWeight:800, fontFamily:"var(--font-display)", color:bmiCat?.color||"#4a5a6a" }}>{bmi??( metricWeight>0&&metricHeight>0 ? "..." : "--")}</div>
          <div style={{ fontSize:14, fontWeight:600, color:bmiCat?.color||"#4a5a6a" }}>{bmiCat?.label||"Enter weight & height"}</div>
          <div style={{ fontSize:12, color:"#8b949e", marginTop:6 }}>{metricWeight>0?`${metricWeight} kg`:""} {metricHeight>0?`· ${metricHeight} cm`:""}</div>
        </div>

        {/* Preferences */}
        <div className="dashboard-card">
          <div style={{ fontFamily:"var(--font-display)", fontSize:13, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"#4a5a6a", marginBottom:8 }}>Preferences</div>
          <ToggleRow icon="🔔" label="Notifications" desc="Get workout reminders" val={notifications} onToggle={() => setNotifications(!notifications)} />
        </div>

        {/* Account */}
        <div className="dashboard-card">
          <div style={{ fontFamily:"var(--font-display)", fontSize:13, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"#4a5a6a", marginBottom:8 }}>Account</div>
          
          {/* Change Password */}
          <div onClick={() => setShowChangePw(true)} style={{ display:"flex", alignItems:"center", gap:14, padding:"13px 14px", borderRadius:12, cursor:"pointer" }}
            onMouseEnter={e=>(e.currentTarget.style.background="rgba(255,255,255,0.025)")}
            onMouseLeave={e=>(e.currentTarget.style.background="transparent")}>
            <div style={{ width:36, height:36, borderRadius:10, background:"rgba(255,255,255,0.04)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16 }}>🔒</div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:14, fontWeight:500, color:"var(--text-primary)" }}>Change Password</div>
              <div style={{ fontSize:11, color:"#4a5a6a", marginTop:2 }}>Update your password</div>
            </div>
            <div style={{ fontSize:16, color:"#4a5a6a" }}>›</div>
          </div>

          {/* Export JSON */}
          <div onClick={() => exportDataAsJSON(form, liveStats)} style={{ display:"flex", alignItems:"center", gap:14, padding:"13px 14px", borderRadius:12, cursor:"pointer" }}
            onMouseEnter={e=>(e.currentTarget.style.background="rgba(255,255,255,0.025)")}
            onMouseLeave={e=>(e.currentTarget.style.background="transparent")}>
            <div style={{ width:36, height:36, borderRadius:10, background:"rgba(255,255,255,0.04)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16 }}>📤</div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:14, fontWeight:500, color:"var(--text-primary)" }}>Export Data</div>
              <div style={{ fontSize:11, color:"#4a5a6a", marginTop:2 }}>Download as JSON</div>
            </div>
            <div style={{ fontSize:16, color:"#4a5a6a" }}>›</div>
          </div>

          {/* Download PDF Report */}
          <div onClick={() => generatePDF(form, liveStats)} style={{ display:"flex", alignItems:"center", gap:14, padding:"13px 14px", borderRadius:12, cursor:"pointer" }}
            onMouseEnter={e=>(e.currentTarget.style.background="rgba(255,255,255,0.025)")}
            onMouseLeave={e=>(e.currentTarget.style.background="transparent")}>
            <div style={{ width:36, height:36, borderRadius:10, background:"rgba(255,255,255,0.04)", display:"flex", alignItems:"center", justifyContent:"center", fontSize:16 }}>📄</div>
            <div style={{ flex:1 }}>
              <div style={{ fontSize:14, fontWeight:500, color:"var(--text-primary)" }}>Download PDF Report</div>
              <div style={{ fontSize:11, color:"#4a5a6a", marginTop:2 }}>Full fitness report as PDF</div>
            </div>
            <div style={{ fontSize:16, color:"#4a5a6a" }}>›</div>
          </div>

          <div style={{ marginTop:8, paddingTop:12, borderTop:"1px solid #1f2937" }}>
            <button onClick={() => { logout(); }} style={{ width:"100%", padding:"12px", background:"rgba(239,68,68,0.08)", border:"1px solid rgba(239,68,68,0.2)", borderRadius:10, color:"#ef4444", fontWeight:600, fontSize:13, cursor:"pointer", fontFamily:"var(--font-body)" }}>
              Sign Out
            </button>
          </div>
        </div>
      </div>

      {/* Personalized Recommendations */}
      {isProfileComplete && (
        <div className="dashboard-card" style={{ marginTop:20 }}>
          <div style={{ fontFamily:"var(--font-display)", fontSize:13, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"#4a5a6a", marginBottom:16 }}>
            🎯 Personalized Recommendations for {displayName}
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(260px,1fr))", gap:14 }}>
            {recommendations.map((rec,i) => (
              <div key={i} style={{ padding:"18px 16px", borderRadius:14, background:`rgba(255,255,255,0.02)`, border:`1px solid ${rec.color}30` }}>
                <div style={{ fontSize:24, marginBottom:8 }}>{rec.icon}</div>
                <div style={{ fontSize:14, fontWeight:700, color:rec.color, marginBottom:6 }}>{rec.title}</div>
                <div style={{ fontSize:13, color:"#8b949e", lineHeight:1.6 }}>{rec.desc}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Badges */}
      <div className="dashboard-card" style={{ marginTop:20 }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:20 }}>
          <div style={{ fontFamily:"var(--font-display)", fontSize:13, fontWeight:700, letterSpacing:1, textTransform:"uppercase", color:"#4a5a6a" }}>Achievement Badges</div>
          <div style={{ fontSize:12, color:"#8b949e" }}>{earnedCount} / {badges.length} earned</div>
        </div>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(160px,1fr))", gap:12 }}>
          {badges.map(badge => (
            <div key={badge.label} style={{ padding:"16px 14px", borderRadius:14, background:"rgba(255,255,255,0.02)", border:`1px solid ${badge.earned?badge.color+"40":"#1f2937"}`, textAlign:"center", opacity:badge.earned?1:0.4, transition:"var(--transition)" }}>
              <div style={{ fontSize:28, marginBottom:8 }}>{badge.icon}</div>
              <div style={{ fontSize:12, fontWeight:700, color:badge.earned?badge.color:"#8b949e" }}>{badge.label}</div>
              <div style={{ fontSize:10, color:"#4a5a6a", marginTop:4 }}>{badge.desc}</div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
