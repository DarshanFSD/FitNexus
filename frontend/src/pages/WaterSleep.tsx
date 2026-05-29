import { useState, useEffect } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useAuth } from "../context/AuthContext";

interface SleepEntry { date: string; hours: number; quality: number; }
interface WaterEntry { date: string; glasses: number; }

// ── TDEE-based calorie calculator (Mifflin-St Jeor) ──────
function calcTDEE(weight: number, height: number, age: number, isMale: boolean, activityLevel: string): number {
  if (!weight || !height || !age) return 2000;
  const bmr = isMale
    ? 10 * weight + 6.25 * height - 5 * age + 5
    : 10 * weight + 6.25 * height - 5 * age - 161;
  const multipliers: Record<string, number> = {
    "Sedentary": 1.2, "Lightly Active": 1.375, "Moderately Active": 1.55,
    "Very Active": 1.725, "Athlete": 1.9,
  };
  return Math.round(bmr * (multipliers[activityLevel] || 1.55));
}

export default function WaterSleep() {
  const { user } = useAuth() as any;
  const today = new Date().toISOString().split("T")[0];
  const T = { accent:"#3ddc84", teal:"#00d4c8", border:"#1f2937", muted:"#4a5a6a", secondary:"#8b949e" };

  // Water
  const [waterGoal] = useLocalStorage(`ft_watergoal_${user?._id}`, 8);
  const [waterLog, setWaterLog] = useLocalStorage<WaterEntry[]>(`ft_water_${user?._id}`, []);
  const todayWater = waterLog.find(w => w.date === today)?.glasses || 0;

  const addGlass = () => {
    setWaterLog(prev => {
      const exists = prev.find(w => w.date === today);
      if (exists) return prev.map(w => w.date === today ? {...w, glasses: w.glasses + 1} : w);
      return [...prev, { date: today, glasses: 1 }];
    });
  };
  const removeGlass = () => {
    setWaterLog(prev => prev.map(w => w.date === today ? {...w, glasses: Math.max(0, w.glasses - 1)} : w));
  };

  // Sleep
  const [sleepLog, setSleepLog] = useLocalStorage<SleepEntry[]>(`ft_sleep_${user?._id}`, []);
  const [sleepHours, setSleepHours] = useState("7.5");
  const [sleepQuality, setSleepQuality] = useState(3);
  const last7Sleep = sleepLog.slice(-7);
  const avgSleep = last7Sleep.length ? +(last7Sleep.reduce((s,e)=>s+e.hours,0)/last7Sleep.length).toFixed(1) : 0;

  const logSleep = () => {
    const hrs = parseFloat(sleepHours);
    if (isNaN(hrs) || hrs < 0 || hrs > 24) return;
    setSleepLog(prev => {
      const filtered = prev.filter(e => e.date !== today);
      return [...filtered, { date: today, hours: hrs, quality: sleepQuality }];
    });
  };

  // TDEE Calculator
  const [tdeeWeight, setTdeeWeight] = useState("");
  const [tdeeHeight, setTdeeHeight] = useState("");
  const [tdeeAge, setTdeeAge]       = useState("");
  const [tdeeSex, setTdeeSex]       = useState<"male"|"female">("male");
  const [tdeeActivity, setTdeeActivity] = useState("Moderately Active");
  const [tdeeResult, setTdeeResult] = useState<number|null>(null);

  // Pre-fill from profile
  useEffect(() => {
    try {
      const keys = Object.keys(localStorage).filter(k=>k.startsWith("ft_profile_"));
      if (keys.length) {
        const p = JSON.parse(localStorage.getItem(keys[0])||"{}");
        if (p.weight) setTdeeWeight(p.weight);
        if (p.height) setTdeeHeight(p.height);
        if (p.age)    setTdeeAge(p.age);
        if (p.activityLevel) setTdeeActivity(p.activityLevel);
      }
    } catch {}
  }, []);

  const calcAndSave = () => {
    const result = calcTDEE(+tdeeWeight, +tdeeHeight, +tdeeAge, tdeeSex==="male", tdeeActivity);
    setTdeeResult(result);
    localStorage.setItem("ft_calorie_goal", result.toString());
  };

  const waterPct = Math.min((todayWater / waterGoal) * 100, 100);
  const sleepColor = avgSleep >= 7 ? "#3ddc84" : avgSleep >= 6 ? "#f59e0b" : "#ef4444";

  return (
    <div className="layout">
      <div className="page-header">
        <h1>💧 Wellness Tracker</h1>
        <p>Track water intake, sleep quality, and calculate your daily calorie needs.</p>
      </div>

      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:20, marginBottom:20 }}>
        {/* Water Tracker */}
        <div className="dashboard-card">
          <h3 style={{ marginBottom:6 }}>💧 Water Intake</h3>
          <p style={{ fontSize:13, color:T.secondary, marginBottom:20 }}>Daily goal: {waterGoal} glasses</p>

          {/* Ring */}
          <div style={{ display:"flex", justifyContent:"center", marginBottom:20 }}>
            <svg width="140" height="140" viewBox="0 0 140 140">
              <circle cx="70" cy="70" r="58" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="12"/>
              <circle cx="70" cy="70" r="58" fill="none" stroke={T.teal} strokeWidth="12"
                strokeDasharray={`${(waterPct/100)*365} 365`} strokeDashoffset="91"
                strokeLinecap="round" style={{ transition:"stroke-dasharray 0.6s ease" }}/>
              <text x="70" y="66" textAnchor="middle" fill="var(--text-primary)" fontSize="28" fontWeight="800" fontFamily="var(--font-display)">{todayWater}</text>
              <text x="70" y="84" textAnchor="middle" fill={T.muted} fontSize="11">of {waterGoal} glasses</text>
            </svg>
          </div>

          {/* Glasses grid */}
          <div style={{ display:"flex", flexWrap:"wrap", gap:8, justifyContent:"center", marginBottom:16 }}>
            {Array.from({length: waterGoal}).map((_,i) => (
              <div key={i} style={{ fontSize:22, cursor:"pointer", opacity: i < todayWater ? 1 : 0.25,
                transition:"all 0.2s", transform: i < todayWater ? "scale(1.05)" : "scale(1)" }}
                onClick={addGlass}>💧</div>
            ))}
          </div>

          <div style={{ display:"flex", gap:10 }}>
            <button onClick={addGlass} className="primary-btn" style={{ margin:0, flex:1 }}>+ Add Glass</button>
            <button onClick={removeGlass} className="secondary-btn" style={{ margin:0, flex:1 }}>- Remove</button>
          </div>

          {/* Last 7 days mini chart */}
          <div style={{ marginTop:16, paddingTop:14, borderTop:`1px solid ${T.border}` }}>
            <div style={{ fontSize:11, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>Last 7 Days</div>
            <div style={{ display:"flex", gap:6, alignItems:"flex-end", height:48 }}>
              {Array.from({length:7}).map((_,i) => {
                const d = new Date(); d.setDate(d.getDate()-(6-i));
                const ds = d.toISOString().split("T")[0];
                const g = waterLog.find(w=>w.date===ds)?.glasses || 0;
                const pct = Math.min((g/waterGoal)*100, 100);
                return (
                  <div key={i} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
                    <div style={{ width:"100%", borderRadius:"3px 3px 0 0", background: pct>0?T.teal:"rgba(255,255,255,0.05)", height:`${Math.max(pct,4)}%`, transition:"height 0.5s ease" }}/>
                    <div style={{ fontSize:9, color:T.muted }}>{["Su","Mo","Tu","We","Th","Fr","Sa"][d.getDay()]}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Sleep Tracker */}
        <div className="dashboard-card">
          <h3 style={{ marginBottom:6 }}>😴 Sleep Tracker</h3>
          <p style={{ fontSize:13, color:T.secondary, marginBottom:16 }}>Log last night's sleep</p>

          <div style={{ display:"flex", gap:14, marginBottom:16 }}>
            <div style={{ flex:1 }}>
              <label style={{ fontSize:11, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Hours</label>
              <input type="number" min="0" max="24" step="0.5" value={sleepHours}
                onChange={e=>setSleepHours(e.target.value)}
                style={{ padding:"10px 12px", background:"var(--bg-card-2)", border:`1px solid ${T.border}`, borderRadius:10, color:"var(--text-primary)", fontSize:14, fontFamily:"var(--font-body)", outline:"none", width:"100%", marginTop:0 }}/>
            </div>
            <div style={{ flex:1 }}>
              <label style={{ fontSize:11, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Quality (1-5)</label>
              <div style={{ display:"flex", gap:6 }}>
                {[1,2,3,4,5].map(q => (
                  <button key={q} onClick={()=>setSleepQuality(q)} style={{ flex:1, padding:"8px 0", border:`1px solid ${q<=sleepQuality?"#f59e0b":T.border}`, borderRadius:8, background: q<=sleepQuality?"rgba(245,158,11,0.15)":"transparent", color: q<=sleepQuality?"#f59e0b":T.muted, cursor:"pointer", fontSize:14 }}>★</button>
                ))}
              </div>
            </div>
          </div>
          <button onClick={logSleep} className="primary-btn" style={{ margin:0, marginBottom:20 }}>Log Sleep</button>

          {/* Stats */}
          <div style={{ display:"flex", gap:16, marginBottom:16 }}>
            {[{l:"Avg Sleep",v:`${avgSleep}h`,c:sleepColor},{l:"Last Night",v:`${sleepLog.find(e=>e.date===today)?.hours||"—"}h`,c:"#818cf8"},{l:"Logged Days",v:`${last7Sleep.length}/7`,c:T.teal}].map(s=>(
              <div key={s.l} style={{ textAlign:"center", flex:1 }}>
                <div style={{ fontSize:22, fontWeight:800, fontFamily:"var(--font-display)", color:s.c }}>{s.v}</div>
                <div style={{ fontSize:11, color:T.muted, marginTop:2 }}>{s.l}</div>
              </div>
            ))}
          </div>

          {/* Bar chart */}
          <div style={{ fontSize:11, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, marginBottom:10 }}>Last 7 Days</div>
          <div style={{ display:"flex", gap:6, alignItems:"flex-end", height:60 }}>
            {Array.from({length:7}).map((_,i) => {
              const d = new Date(); d.setDate(d.getDate()-(6-i));
              const ds = d.toISOString().split("T")[0];
              const entry = sleepLog.find(e=>e.date===ds);
              const pct = entry ? Math.min((entry.hours/10)*100,100) : 0;
              const col = !entry ? "rgba(255,255,255,0.05)" : entry.hours>=7?"#3ddc84":entry.hours>=6?"#f59e0b":"#ef4444";
              return (
                <div key={i} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:3 }}>
                  <div style={{ width:"100%", borderRadius:"3px 3px 0 0", background:col, height:`${Math.max(pct,4)}%`, transition:"height 0.5s ease" }}/>
                  <div style={{ fontSize:9, color:T.muted }}>{["Su","Mo","Tu","We","Th","Fr","Sa"][d.getDay()]}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* TDEE Calculator */}
      <div className="dashboard-card">
        <h3 style={{ marginBottom:4 }}>⚡ Calorie Goal Calculator (TDEE)</h3>
        <p style={{ fontSize:13, color:T.secondary, marginBottom:20 }}>Uses the Mifflin-St Jeor equation — automatically updates your Nutrition page goal.</p>
        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(160px,1fr))", gap:14, marginBottom:16 }}>
          {[{label:"Weight (kg)",val:tdeeWeight,set:setTdeeWeight,type:"number",ph:"72"},{label:"Height (cm)",val:tdeeHeight,set:setTdeeHeight,type:"number",ph:"175"},{label:"Age",val:tdeeAge,set:setTdeeAge,type:"number",ph:"25"}].map(f=>(
            <div key={f.label}>
              <label style={{ fontSize:11, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>{f.label}</label>
              <input type={f.type} value={f.val} placeholder={f.ph}
                onChange={e=>f.set(e.target.value)}
                style={{ padding:"10px 12px", background:"var(--bg-card-2)", border:`1px solid ${T.border}`, borderRadius:10, color:"var(--text-primary)", fontSize:14, fontFamily:"var(--font-body)", outline:"none", width:"100%", marginTop:0 }}/>
            </div>
          ))}
          <div>
            <label style={{ fontSize:11, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Sex</label>
            <div style={{ display:"flex", gap:8 }}>
              {(["male","female"] as const).map(s=>(
                <button key={s} onClick={()=>setTdeeSex(s)} style={{ flex:1, padding:"10px 0", border:`1px solid ${tdeeSex===s?"var(--accent)":T.border}`, borderRadius:10, background: tdeeSex===s?"var(--accent-dim)":"transparent", color: tdeeSex===s?"var(--accent)":T.secondary, cursor:"pointer", fontFamily:"var(--font-body)", fontSize:13, textTransform:"capitalize" }}>{s}</button>
              ))}
            </div>
          </div>
          <div>
            <label style={{ fontSize:11, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, display:"block", marginBottom:6 }}>Activity</label>
            <select value={tdeeActivity} onChange={e=>setTdeeActivity(e.target.value)}
              style={{ padding:"10px 12px", background:"var(--bg-card-2)", border:`1px solid ${T.border}`, borderRadius:10, color:"var(--text-primary)", fontFamily:"var(--font-body)", fontSize:13, outline:"none", width:"100%", marginTop:0 }}>
              {["Sedentary","Lightly Active","Moderately Active","Very Active","Athlete"].map(a=><option key={a}>{a}</option>)}
            </select>
          </div>
        </div>
        <button onClick={calcAndSave} className="primary-btn" style={{ maxWidth:240, margin:0 }}>Calculate & Set as Goal</button>
        {tdeeResult && (
          <div style={{ marginTop:16, padding:"14px 18px", background:"rgba(61,220,132,0.08)", border:"1px solid rgba(61,220,132,0.2)", borderRadius:12, display:"flex", alignItems:"center", gap:16 }}>
            <div>
              <div style={{ fontSize:28, fontWeight:800, fontFamily:"var(--font-display)", color:"var(--accent)" }}>{tdeeResult} kcal</div>
              <div style={{ fontSize:13, color:T.secondary, marginTop:2 }}>Estimated daily need — saved as your calorie goal ✓</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
