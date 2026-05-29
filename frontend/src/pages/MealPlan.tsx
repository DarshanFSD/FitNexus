import { useState } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { api } from "../utils/api";

const DAYS = ["Monday","Tuesday","Wednesday","Thursday","Friday","Saturday","Sunday"];
const MEALS = ["breakfast","lunch","dinner","snack"] as const;
type MealKey = typeof MEALS[number];

interface MealItem { name: string; calories: number; protein: number; carbs: number; fats: number; }
interface DayPlan { day: string; meals: Record<MealKey, MealItem>; }
interface MealPlanData { days: DayPlan[]; }

const PREFS = ["No Restriction","Vegetarian","Vegan","High-Protein","Low-Carb","Keto","Indian Traditional"];

const MEAL_COLORS: Record<MealKey, string> = {
  breakfast:"#f59e0b", lunch:"#3ddc84", dinner:"#818cf8", snack:"#f97316"
};

export default function MealPlan() {
  const [calorieGoal] = useLocalStorage("ft_calorie_goal", 2500);
  const [preference, setPreference] = useState("No Restriction");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [plan, setPlan] = useLocalStorage<MealPlanData | null>("ft_mealplan", null);
  const [activeDay, setActiveDay] = useState(0);

  // Calculate macro splits from calorie goal (40/30/30 carbs/protein/fat)
  const protein = Math.round((calorieGoal * 0.30) / 4);
  const carbs    = Math.round((calorieGoal * 0.40) / 4);
  const fats     = Math.round((calorieGoal * 0.30) / 9);

  const generatePlan = async () => {
    setLoading(true); setError("");
    try {
      const data = await api.post<{ success: boolean; mealPlan: MealPlanData }>("/ai/mealplan", {
        calorieGoal, protein, carbs, fats, preference
      });
      if (data.success && data.mealPlan) { setPlan(data.mealPlan); setActiveDay(0); }
      else setError("Generation failed — check your GEMINI_API_KEY in backend .env");
    } catch (e: any) {
      setError(e.message || "Generation failed");
    } finally { setLoading(false); }
  };

  const T = { border:"#1f2937", muted:"#4a5a6a", secondary:"#8b949e", accent:"#3ddc84" };
  const day = plan?.days[activeDay];

  return (
    <div className="layout">
      <div className="page-header">
        <h1>🍱 Meal Plan Generator</h1>
        <p>AI-powered weekly meal plans based on your calorie goal and dietary preferences.</p>
      </div>

      {/* Controls */}
      <div className="dashboard-card" style={{ marginBottom:24 }}>
        <div style={{ display:"flex", gap:20, flexWrap:"wrap", alignItems:"flex-end" }}>
          <div style={{ flex:1, minWidth:200 }}>
            <div style={{ fontSize:12, fontWeight:600, color:T.muted, textTransform:"uppercase", letterSpacing:1, marginBottom:8 }}>
              Dietary Preference
            </div>
            <select value={preference} onChange={e=>setPreference(e.target.value)}
              style={{ width:"100%", padding:"10px 14px", background:"var(--bg-card-2)", border:`1px solid ${T.border}`, borderRadius:10, color:"var(--text-primary)", fontFamily:"var(--font-body)", fontSize:14, outline:"none" }}>
              {PREFS.map(p=><option key={p}>{p}</option>)}
            </select>
          </div>
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:12, flex:2, minWidth:280 }}>
            {[{label:"Daily Calories",val:`${calorieGoal} kcal`,color:"#3ddc84"},{label:"Protein Target",val:`${protein}g`,color:"#818cf8"},{label:"Carbs Target",val:`${carbs}g`,color:"#f59e0b"}].map(s=>(
              <div key={s.label} style={{ padding:"10px 14px", background:"var(--bg-card-2)", borderRadius:10, border:`1px solid ${T.border}`, textAlign:"center" }}>
                <div style={{ fontSize:18, fontWeight:800, fontFamily:"var(--font-display)", color:s.color }}>{s.val}</div>
                <div style={{ fontSize:11, color:T.muted, marginTop:2 }}>{s.label}</div>
              </div>
            ))}
          </div>
          <button onClick={generatePlan} disabled={loading} className="primary-btn"
            style={{ minWidth:180, margin:0, padding:"12px 24px" }}>
            {loading ? "🤖 Generating..." : "✨ Generate Plan"}
          </button>
        </div>
        {error && <div style={{ marginTop:12, padding:"10px 14px", background:"rgba(239,68,68,0.1)", borderRadius:8, color:"#ef4444", fontSize:13 }}>{error}</div>}
      </div>

      {plan ? (
        <>
          {/* Day tabs */}
          <div style={{ display:"flex", gap:8, marginBottom:20, flexWrap:"wrap" }}>
            {DAYS.map((d,i) => (
              <button key={d} onClick={()=>setActiveDay(i)}
                style={{ padding:"8px 16px", borderRadius:99, border:"none", cursor:"pointer",
                  background: activeDay===i ? "var(--accent)" : "var(--bg-card)",
                  color: activeDay===i ? "#080c10" : "var(--text-secondary)",
                  fontWeight:600, fontSize:13, fontFamily:"var(--font-body)", transition:"var(--transition)" }}>
                {d.slice(0,3)}
              </button>
            ))}
          </div>

          {/* Day meal cards */}
          {day && (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(260px,1fr))", gap:16 }}>
              {MEALS.map(meal => {
                const m = day.meals[meal];
                return (
                  <div key={meal} className="dashboard-card" style={{ borderLeft:`3px solid ${MEAL_COLORS[meal]}` }}>
                    <div style={{ fontSize:11, fontWeight:700, textTransform:"uppercase", letterSpacing:1, color:MEAL_COLORS[meal], marginBottom:8 }}>{meal}</div>
                    <div style={{ fontSize:15, fontWeight:700, color:"var(--text-primary)", marginBottom:10 }}>{m?.name || "—"}</div>
                    <div style={{ display:"flex", gap:12, fontSize:12 }}>
                      <span style={{ color:"#3ddc84" }}>{m?.calories||0} kcal</span>
                      <span style={{ color:"#818cf8" }}>P:{m?.protein||0}g</span>
                      <span style={{ color:"#f59e0b" }}>C:{m?.carbs||0}g</span>
                      <span style={{ color:"#ef4444" }}>F:{m?.fats||0}g</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Day totals */}
          {day && (
            <div className="dashboard-card" style={{ marginTop:20 }}>
              <div style={{ fontSize:13, fontWeight:700, color:T.muted, textTransform:"uppercase", letterSpacing:1, marginBottom:12 }}>{day.day} — Daily Totals</div>
              {(() => {
                const tots = MEALS.reduce((acc,m) => {
                  const meal = day.meals[m];
                  return { cal:acc.cal+(meal?.calories||0), pro:acc.pro+(meal?.protein||0), carb:acc.carb+(meal?.carbs||0), fat:acc.fat+(meal?.fats||0) };
                }, {cal:0,pro:0,carb:0,fat:0});
                return (
                  <div style={{ display:"flex", gap:24, flexWrap:"wrap" }}>
                    {[{l:"Calories",v:`${tots.cal} kcal`,c:"#3ddc84"},{l:"Protein",v:`${tots.pro}g`,c:"#818cf8"},{l:"Carbs",v:`${tots.carb}g`,c:"#f59e0b"},{l:"Fats",v:`${tots.fat}g`,c:"#ef4444"}].map(s=>(
                      <div key={s.l} style={{ textAlign:"center" }}>
                        <div style={{ fontSize:22, fontWeight:800, fontFamily:"var(--font-display)", color:s.c }}>{s.v}</div>
                        <div style={{ fontSize:11, color:T.muted }}>{s.l}</div>
                      </div>
                    ))}
                  </div>
                );
              })()}
            </div>
          )}
        </>
      ) : (
        <div className="dashboard-card" style={{ textAlign:"center", padding:"60px 20px" }}>
          <div style={{ fontSize:64, marginBottom:16 }}>🍱</div>
          <div style={{ fontSize:18, fontWeight:700, color:"var(--text-primary)", marginBottom:8 }}>No Meal Plan Yet</div>
          <div style={{ fontSize:14, color:T.secondary }}>Choose your preference and click "Generate Plan" to get a full week of AI-powered meals.</div>
        </div>
      )}
    </div>
  );
}
