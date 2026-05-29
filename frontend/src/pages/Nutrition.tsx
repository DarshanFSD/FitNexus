import React, { useState, useEffect } from "react";
import RequiredFieldsModal from "../components/RequiredFieldsModal";
import type { NutritionLog, WeeklyNutritionDay } from "../types";
import { api } from "../utils/api";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useAuth } from "../context/AuthContext";

// ── Macro Donut Chart ─────────────────────────────────────
function MacroDonut({
  protein,
  carbs,
  fats,
}: {
  protein: number;
  carbs: number;
  fats: number;
}) {
  const total = protein + carbs + fats;
  if (total === 0)
    return (
      <div
        style={{
          textAlign: "center",
          color: "var(--text-muted)",
          fontSize: 12,
          padding: "20px 0",
        }}
      >
        Log food to see macro split
      </div>
    );
  const slices = [
    { val: protein, color: "#818cf8", label: "Protein" },
    { val: carbs, color: "#f59e0b", label: "Carbs" },
    { val: fats, color: "#ef4444", label: "Fats" },
  ];
  const cx = 80,
    cy = 80,
    r = 60,
    inner = 36;
  let angle = -Math.PI / 2;
  const arcs = slices.map((s) => {
    const a = (s.val / total) * 2 * Math.PI;
    const x1 = cx + r * Math.cos(angle),
      y1 = cy + r * Math.sin(angle);
    angle += a;
    const x2 = cx + r * Math.cos(angle),
      y2 = cy + r * Math.sin(angle);
    const xi1 = cx + inner * Math.cos(angle - a),
      yi1 = cy + inner * Math.sin(angle - a);
    const xi2 = cx + inner * Math.cos(angle),
      yi2 = cy + inner * Math.sin(angle);
    const large = a > Math.PI ? 1 : 0;
    return {
      ...s,
      d: `M${x1},${y1} A${r},${r},0,${large},1,${x2},${y2} L${xi2},${yi2} A${inner},${inner},0,${large},0,${xi1},${yi1}Z`,
    };
  });
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        gap: 20,
        flexWrap: "wrap",
      }}
    >
      <svg width="160" height="160" viewBox="0 0 160 160">
        {arcs.map((a, i) => (
          <path
            key={i}
            d={a.d}
            fill={a.color}
            style={{ transition: "all 0.5s ease" }}
          />
        ))}
        <text
          x="80"
          y="75"
          textAnchor="middle"
          fill="var(--text-primary)"
          fontSize="18"
          fontWeight="800"
          fontFamily="var(--font-display)"
        >
          {total}g
        </text>
        <text
          x="80"
          y="91"
          textAnchor="middle"
          fill="var(--text-muted)"
          fontSize="10"
        >
          macros
        </text>
      </svg>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {slices.map((s) => (
          <div
            key={s.label}
            style={{ display: "flex", alignItems: "center", gap: 8 }}
          >
            <div
              style={{
                width: 10,
                height: 10,
                borderRadius: 2,
                background: s.color,
                flexShrink: 0,
              }}
            />
            <span
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
                minWidth: 60,
              }}
            >
              {s.label}
            </span>
            <span style={{ fontSize: 13, fontWeight: 700, color: s.color }}>
              {s.val}g
            </span>
            <span style={{ fontSize: 11, color: "var(--text-muted)" }}>
              ({Math.round((s.val / total) * 100)}%)
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Local nutrition fallback ──────────────────────────────
const _nutritionDB: Record<
  string,
  { cal: number; pro: number; carb: number; fat: number }
> = {
  paratha: { cal: 260, pro: 5, carb: 35, fat: 11 },
  roti: { cal: 120, pro: 3, carb: 22, fat: 3 },
  chapati: { cal: 120, pro: 3, carb: 22, fat: 3 },
  rice: { cal: 200, pro: 4, carb: 44, fat: 0 },
  dal: { cal: 150, pro: 9, carb: 22, fat: 3 },
  curd: { cal: 100, pro: 6, carb: 8, fat: 4 },
  yogurt: { cal: 100, pro: 6, carb: 8, fat: 4 },
  milk: { cal: 120, pro: 6, carb: 9, fat: 5 },
  egg: { cal: 78, pro: 6, carb: 1, fat: 5 },
  chicken: { cal: 220, pro: 27, carb: 0, fat: 12 },
  paneer: { cal: 265, pro: 18, carb: 4, fat: 20 },
  idli: { cal: 60, pro: 2, carb: 12, fat: 0 },
  dosa: { cal: 170, pro: 4, carb: 30, fat: 4 },
  biryani: { cal: 400, pro: 15, carb: 55, fat: 14 },
  banana: { cal: 89, pro: 1, carb: 23, fat: 0 },
  apple: { cal: 80, pro: 0, carb: 21, fat: 0 },
  bread: { cal: 80, pro: 3, carb: 15, fat: 1 },
  oats: { cal: 150, pro: 5, carb: 27, fat: 3 },
  burger: { cal: 350, pro: 18, carb: 30, fat: 18 },
  pizza: { cal: 285, pro: 12, carb: 36, fat: 10 },
  coffee: { cal: 20, pro: 0, carb: 3, fat: 0 },
  samosa: { cal: 262, pro: 4, carb: 32, fat: 13 },
  curry: { cal: 180, pro: 8, carb: 15, fat: 10 },
  fish: { cal: 200, pro: 28, carb: 0, fat: 9 },
  butter: { cal: 100, pro: 0, carb: 0, fat: 11 },
  sandwich: { cal: 250, pro: 10, carb: 30, fat: 10 },
  poha: { cal: 180, pro: 3, carb: 35, fat: 4 },
  upma: { cal: 200, pro: 5, carb: 33, fat: 6 },
};

function parseNutritionLocal(desc: string): {
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
} {
  const text = desc.toLowerCase();
  let cal = 0,
    pro = 0,
    carb = 0,
    fat = 0;
  const items: string[] = [];

  // Parse quantity words
  const wordNums: Record<string, number> = {
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    half: 0.5,
    a: 1,
    an: 1,
  };

  for (const [food, m] of Object.entries(_nutritionDB)) {
    const rx = new RegExp(
      `(\\d+(?:\\.\\d+)?|one|two|three|four|five|half|a|an)?\\s*(?:${food}s?|${food})`,
      "gi",
    );
    const matches = [...text.matchAll(rx)];
    for (const mt of matches) {
      let qty = 1;
      if (mt[1]) {
        const num = parseFloat(mt[1]);
        qty = isNaN(num) ? wordNums[mt[1].toLowerCase()] || 1 : num;
      }
      // Avoid double-counting substrings (e.g. "chicken" inside "chicken curry")
      const alreadyMapped = items.some((i) => i.includes(food));
      if (!alreadyMapped) {
        cal += m.cal * qty;
        pro += m.pro * qty;
        carb += m.carb * qty;
        fat += m.fat * qty;
        items.push(qty !== 1 ? `${qty}x ${food}` : food);
      }
    }
  }

  // If nothing matched, try to estimate from meal-type keywords
  if (items.length === 0) {
    const mealEstimates: Record<
      string,
      { cal: number; pro: number; carb: number; fat: number }
    > = {
      breakfast: { cal: 400, pro: 15, carb: 55, fat: 12 },
      lunch: { cal: 600, pro: 25, carb: 70, fat: 18 },
      dinner: { cal: 650, pro: 30, carb: 65, fat: 20 },
      snack: { cal: 200, pro: 6, carb: 30, fat: 7 },
      shake: { cal: 200, pro: 25, carb: 15, fat: 5 },
      salad: { cal: 150, pro: 5, carb: 18, fat: 6 },
      smoothie: { cal: 250, pro: 8, carb: 45, fat: 4 },
      soup: { cal: 180, pro: 8, carb: 22, fat: 6 },
    };
    for (const [keyword, est] of Object.entries(mealEstimates)) {
      if (text.includes(keyword)) {
        return {
          foodName: desc,
          calories: est.cal,
          protein: est.pro,
          carbs: est.carb,
          fats: est.fat,
        };
      }
    }
    // Generic fallback with slight variation based on desc length
    const seed = desc.length % 5;
    const fallbacks = [
      { cal: 320, pro: 12, carb: 42, fat: 9 },
      { cal: 380, pro: 16, carb: 48, fat: 11 },
      { cal: 450, pro: 20, carb: 55, fat: 14 },
      { cal: 280, pro: 10, carb: 38, fat: 8 },
      { cal: 520, pro: 22, carb: 62, fat: 16 },
    ];
    const fb = fallbacks[seed];
    return {
      foodName: desc,
      calories: fb.cal,
      protein: fb.pro,
      carbs: fb.carb,
      fats: fb.fat,
    };
  }

  return {
    foodName: items.join(", "),
    calories: Math.round(cal),
    protein: Math.round(pro),
    carbs: Math.round(carb),
    fats: Math.round(fat),
  };
}

function NutritionLogTab() {
  const [foodName, setFoodName] = useState<string>("");
  const [calories, setCalories] = useState<string>("");
  const [protein, setProtein] = useState<string>("");
  const [carbs, setCarbs] = useState<string>("");
  const [fats, setFats] = useState<string>("");
  const [loadingFood, setLoadingFood] = useState<boolean>(false);
  const [todayLogs, setTodayLogs] = useState<NutritionLog[]>([]);
  const [showForm, setShowForm] = useState<boolean>(false);
  const [calorieGoal, setCalorieGoal] = useState<number>(2500);
  const [editingGoal, setEditingGoal] = useState<boolean>(false);
  const [tempGoal, setTempGoal] = useState<string>("");
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [weeklyData, setWeeklyData] = useState<WeeklyNutritionDay[]>([]);
  const [viewMode, setViewMode] = useState<"today" | "weekly">("today");
  const [showModal, setShowModal] = useState<boolean>(false);
  const [modalMsg, setModalMsg] = useState<string>("");
  const [lastLogged, setLastLogged] = useState<{
    foodName: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
  } | null>(null);

  const today = new Date().toISOString().split("T")[0];
  const SPOON_KEY = import.meta.env.VITE_SPOONACULAR_API_KEY || "";

  useEffect(() => {
    const savedGoal = localStorage.getItem("ft_calorie_goal");
    if (savedGoal) setCalorieGoal(parseInt(savedGoal, 10));
    const savedDate = localStorage.getItem("ft_selected_date");
    if (savedDate) {
      setSelectedDate(savedDate);
      localStorage.removeItem("ft_selected_date");
    } else {
      setSelectedDate(today);
    }
  }, []);

  useEffect(() => {
    if (selectedDate) {
      fetchTodayLogs();
      calculateWeeklyData();
    }
  }, [selectedDate]);

  const fetchTodayLogs = (): void => {
    const dateToUse = selectedDate || today;
    api
      .get<{ logs: Array<NutritionLog & { _id?: string }> }>(
        `/nutrition?date=${dateToUse}`,
      )
      .then((data) => {
        const normalised = (data.logs || []).map((l) => ({
          ...l,
          id: l.id ?? parseInt((l._id || "0").slice(-8), 16),
        }));
        const all = JSON.parse(
          localStorage.getItem("ft_nutrition") || "[]",
        ) as NutritionLog[];
        const other = all.filter((l) => l.date !== dateToUse);
        localStorage.setItem(
          "ft_nutrition",
          JSON.stringify([...other, ...normalised]),
        );
        setTodayLogs(normalised);
      })
      .catch(() => {
        try {
          const all = JSON.parse(
            localStorage.getItem("ft_nutrition") || "[]",
          ) as NutritionLog[];
          setTodayLogs(all.filter((l) => l.date === (selectedDate || today)));
        } catch {
          setTodayLogs([]);
        }
      });
  };

  const calculateWeeklyData = (): void => {
    try {
      const allLogs = JSON.parse(
        localStorage.getItem("ft_nutrition") || "[]",
      ) as NutritionLog[];
      const todayDate = new Date();
      todayDate.setHours(0, 0, 0, 0);
      const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
      const weekData: WeeklyNutritionDay[] = [];
      for (let i = 6; i >= 0; i--) {
        const date = new Date(todayDate);
        date.setDate(date.getDate() - i);
        const dateStr = date.toISOString().split("T")[0];
        const dayLogs = allLogs.filter((log) => log.date === dateStr);
        weekData.push({
          day: days[date.getDay()],
          date: dateStr,
          calories: dayLogs.reduce((s, l) => s + (l.calories || 0), 0),
          protein: dayLogs.reduce((s, l) => s + (l.protein || 0), 0),
          carbs: dayLogs.reduce((s, l) => s + (l.carbs || 0), 0),
          fats: dayLogs.reduce((s, l) => s + (l.fats || 0), 0),
          meals: dayLogs.length,
        });
      }
      setWeeklyData(weekData);
    } catch (e) {
      console.error("Weekly data:", e);
    }
  };

  // ── Spoonacular quantity parser (from reference) ──────────
  const parseQuantity = (input: string) => {
    const unitMap: Record<string, number> = {
      ml: 1,
      milliliter: 1,
      milliliters: 1,
      l: 1000,
      liter: 1000,
      liters: 1000,
      g: 1,
      gram: 1,
      grams: 1,
      kg: 1000,
      kilogram: 1000,
      kilograms: 1000,
      oz: 28.35,
      ounce: 28.35,
      ounces: 28.35,
      lb: 453.6,
      pound: 453.6,
      pounds: 453.6,
      cup: 240,
      cups: 240,
      tbsp: 15,
      tablespoon: 15,
      tablespoons: 15,
      tsp: 5,
      teaspoon: 5,
      teaspoons: 5,
    };
    const unitPattern = Object.keys(unitMap).join("|");
    const regex = new RegExp(
      `^(\\d+\\.?\\d*)\\s*(${unitPattern})?\\s*(.*)`,
      "i",
    );
    const match = input.toLowerCase().match(regex);
    if (!match)
      return { amount: 1, unit: "piece", name: input.trim(), isCount: true };
    const rawNum = parseFloat(match[1]) || 1;
    const rawUnit = match[2]?.toLowerCase();
    const name = match[3]?.trim() || input.trim();
    if (!rawUnit) return { amount: rawNum, unit: "piece", name, isCount: true };
    const normalised = rawNum * (unitMap[rawUnit] ?? 1);
    return { amount: normalised, unit: rawUnit, name, isCount: false };
  };

  // ── Fetch nutrition from Spoonacular ──────────────────────
  const fetchFoodDetails = async (): Promise<void> => {
    if (!foodName.trim()) return;
    setLoadingFood(true);
    try {
      const { amount, unit, name, isCount } = parseQuantity(foodName.trim());
      // Step 1: search ingredient
      const key = SPOON_KEY || "d0c83018a41d4bdab3bfb6479fcf083c"; // dev fallback
      const searchRes = await fetch(
        `https://api.spoonacular.com/food/ingredients/search?query=${encodeURIComponent(name)}&number=1&apiKey=${key}`,
        { signal: AbortSignal.timeout(8000) },
      );
      const searchData = await searchRes.json();
      const ingredient = searchData.results?.[0];
      if (!ingredient) {
        setModalMsg(
          "Ingredient not found in Spoonacular. Please enter nutrition manually.",
        );
        setShowModal(true);
        setLoadingFood(false);
        return;
      }
      // Step 2: get nutrition info
      let apiAmount: number, apiUnit: string;
      if (isCount) {
        apiAmount = amount;
        apiUnit = "piece";
      } else {
        const liquidUnits = [
          "ml",
          "l",
          "liter",
          "liters",
          "milliliter",
          "milliliters",
          "cup",
          "cups",
          "tbsp",
          "tablespoon",
          "tablespoons",
          "tsp",
          "teaspoon",
          "teaspoons",
        ];
        apiAmount = amount;
        apiUnit = liquidUnits.includes(unit) ? "ml" : "grams";
      }
      const infoRes = await fetch(
        `https://api.spoonacular.com/food/ingredients/${ingredient.id}/information?amount=${apiAmount}&unit=${apiUnit}&apiKey=${key}`,
        { signal: AbortSignal.timeout(8000) },
      );
      const infoData = await infoRes.json();
      const get = (n: string) =>
        infoData.nutrition?.nutrients?.find(
          (x: any) => x.name.toLowerCase() === n.toLowerCase(),
        )?.amount ?? 0;
      setCalories(String(Math.round(get("Calories"))));
      setProtein(String(Math.round(get("Protein"))));
      setCarbs(String(Math.round(get("Carbohydrates"))));
      setFats(String(Math.round(get("Fat"))));
    } catch (err) {
      setModalMsg(
        "Failed to fetch food details. Please enter nutrition manually.",
      );
      setShowModal(true);
    }
    setLoadingFood(false);
  };

  const saveFoodLog = (): void => {
    if (!foodName.trim() || !calories) {
      setModalMsg("Please fill all required fields before submitting.");
      setShowModal(true);
      return;
    }
    const newLog: NutritionLog = {
      id: Date.now(),
      date: selectedDate || today,
      foodName: foodName.trim(),
      calories: parseInt(calories, 10) || 0,
      protein: parseInt(protein, 10) || 0,
      carbs: parseInt(carbs, 10) || 0,
      fats: parseInt(fats, 10) || 0,
      timestamp: new Date().toISOString(),
    };
    const all = JSON.parse(
      localStorage.getItem("ft_nutrition") || "[]",
    ) as NutritionLog[];
    localStorage.setItem("ft_nutrition", JSON.stringify([...all, newLog]));
    api.post("/nutrition", newLog).catch(() => {});
    setFoodName("");
    setCalories("");
    setProtein("");
    setCarbs("");
    setFats("");
    setShowForm(false);
    // Immediately update today's log list without a network round-trip
    if ((selectedDate || today) === today) {
      setTodayLogs((prev) => [...prev, newLog]);
    }
    setLastLogged({
      foodName: newLog.foodName,
      calories: newLog.calories,
      protein: newLog.protein,
      carbs: newLog.carbs,
      fats: newLog.fats,
    });
    calculateWeeklyData();
    setTimeout(() => setLastLogged(null), 5000);
  };

  const deleteLog = (logId: number): void => {
    // 1. Optimistically update UI state immediately
    setTodayLogs((prev) => prev.filter((l) => l.id !== logId));

    // 2. Remove from localStorage immediately
    const all = JSON.parse(
      localStorage.getItem("ft_nutrition") || "[]",
    ) as NutritionLog[];
    const updated = all.filter((l) => l.id !== logId);
    localStorage.setItem("ft_nutrition", JSON.stringify(updated));

    // 3. Recalculate weekly data from the already-updated localStorage
    calculateWeeklyData();

    // 4. Sync with server in background — don't re-fetch (it would undo the delete)
    api.delete(`/nutrition/${logId}`).catch(() => {});
  };

  const saveCalorieGoal = (): void => {
    const ng = parseInt(tempGoal, 10);
    if (ng > 0 && ng <= 10000) {
      setCalorieGoal(ng);
      localStorage.setItem("ft_calorie_goal", ng.toString());
      setEditingGoal(false);
      setTempGoal("");
    } else {
      setModalMsg("Please enter a valid calorie goal between 1 and 10,000.");
      setShowModal(true);
    }
  };

  const quickAddFood = (preset: {
    name: string;
    calories: number;
    protein: number;
    carbs: number;
    fats: number;
  }) => {
    setFoodName(preset.name);
    setCalories(String(preset.calories));
    setProtein(String(preset.protein));
    setCarbs(String(preset.carbs));
    setFats(String(preset.fats));
    setShowForm(true);
  };

  const foodPresets = [
    {
      name: "Chicken Breast (100g)",
      calories: 165,
      protein: 31,
      carbs: 0,
      fats: 4,
    },
    {
      name: "Brown Rice (1 cup)",
      calories: 216,
      protein: 5,
      carbs: 45,
      fats: 2,
    },
    { name: "Banana", calories: 105, protein: 1, carbs: 27, fats: 0 },
    {
      name: "Greek Yogurt (1 cup)",
      calories: 130,
      protein: 20,
      carbs: 9,
      fats: 0,
    },
    { name: "Oatmeal (1 cup)", calories: 150, protein: 5, carbs: 27, fats: 3 },
    { name: "Eggs (2 large)", calories: 140, protein: 12, carbs: 1, fats: 10 },
    { name: "2 Rotis", calories: 240, protein: 6, carbs: 44, fats: 6 },
    { name: "Dal (1 bowl)", calories: 150, protein: 9, carbs: 22, fats: 3 },
  ];

  const totalCalories = todayLogs.reduce((s, l) => s + l.calories, 0);
  const totalProtein = todayLogs.reduce((s, l) => s + l.protein, 0);
  const totalCarbs = todayLogs.reduce((s, l) => s + l.carbs, 0);
  const totalFats = todayLogs.reduce((s, l) => s + l.fats, 0);
  const progressPct = Math.min((totalCalories / calorieGoal) * 100, 100);

  const weeklyTotalCal = weeklyData.reduce((s, d) => s + d.calories, 0);
  const weeklyTotalPro = weeklyData.reduce((s, d) => s + d.protein, 0);
  const weeklyTotalMeals = weeklyData.reduce((s, d) => s + d.meals, 0);
  const maxDailyCal = Math.max(...weeklyData.map((d) => d.calories), 1);

  const inStyle: React.CSSProperties = {
    width: "100%",
    padding: "12px 16px",
    border: "1px solid #1f2937",
    borderRadius: 12,
    background: "#0f1720",
    color: "#e6edf3",
    fontSize: 14,
    outline: "none",
    fontFamily: "var(--font-body)",
    boxSizing: "border-box",
  };

  return (
    <div>
      {/* Required Fields Modal */}
      <RequiredFieldsModal
        open={showModal}
        onClose={() => setShowModal(false)}
        message={modalMsg}
      />

      {/* Header controls */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: 15,
          marginBottom: 20,
        }}
      >
        <div style={{ display: "flex", gap: 8 }}>
          {(["today", "weekly"] as const).map((m) => (
            <button
              key={m}
              onClick={() => setViewMode(m)}
              style={{
                padding: "8px 18px",
                borderRadius: 8,
                cursor: "pointer",
                fontSize: 13,
                fontWeight: 600,
                border: `1px solid ${viewMode === m ? "var(--accent)" : "var(--border)"}`,
                background:
                  viewMode === m ? "var(--accent-dim)" : "transparent",
                color:
                  viewMode === m ? "var(--accent)" : "var(--text-secondary)",
                fontFamily: "var(--font-body)",
              }}
            >
              {m === "today" ? "Daily View" : "Weekly Report"}
            </button>
          ))}
        </div>

        {viewMode === "today" && (
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 20,
              flexWrap: "wrap",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ color: "var(--text-secondary)", fontSize: 14 }}>
                Date:
              </span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                max={today}
                style={{ ...inStyle, width: "auto", padding: "6px 12px" }}
              />
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <span style={{ color: "var(--text-secondary)", fontSize: 14 }}>
                Goal:
              </span>
              {!editingGoal ? (
                <>
                  <span
                    style={{
                      color: "var(--accent)",
                      fontSize: 18,
                      fontWeight: 600,
                    }}
                  >
                    {calorieGoal} cal
                  </span>
                  <button
                    onClick={() => {
                      setEditingGoal(true);
                      setTempGoal(String(calorieGoal));
                    }}
                    style={{
                      padding: "4px 12px",
                      border: "1px solid var(--border)",
                      background: "transparent",
                      color: "var(--text-secondary)",
                      borderRadius: 8,
                      cursor: "pointer",
                      fontSize: 12,
                      fontFamily: "var(--font-body)",
                    }}
                  >
                    Edit
                  </button>
                </>
              ) : (
                <>
                  <input
                    type="number"
                    value={tempGoal}
                    onChange={(e) => setTempGoal(e.target.value)}
                    placeholder="2500"
                    style={{ ...inStyle, width: 100, padding: "6px 12px" }}
                  />
                  <button
                    onClick={saveCalorieGoal}
                    style={{
                      padding: "6px 14px",
                      border: "1px solid var(--accent)",
                      background: "var(--accent)",
                      color: "#080c10",
                      borderRadius: 8,
                      cursor: "pointer",
                      fontSize: 12,
                      fontWeight: 700,
                      fontFamily: "var(--font-body)",
                    }}
                  >
                    Save
                  </button>
                  <button
                    onClick={() => {
                      setEditingGoal(false);
                      setTempGoal("");
                    }}
                    style={{
                      padding: "6px 12px",
                      border: "1px solid var(--border)",
                      background: "transparent",
                      color: "var(--text-secondary)",
                      borderRadius: 8,
                      cursor: "pointer",
                      fontSize: 12,
                      fontFamily: "var(--font-body)",
                    }}
                  >
                    Cancel
                  </button>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Stats */}
      <div className="stats-wrapper" style={{ marginBottom: 24 }}>
        {[
          {
            p: viewMode === "today" ? "Calories Today" : "Weekly Calories",
            v: viewMode === "today" ? totalCalories : weeklyTotalCal,
            c: "var(--accent)",
          },
          {
            p: viewMode === "today" ? "Protein Today" : "Weekly Protein",
            v: viewMode === "today" ? `${totalProtein}g` : `${weeklyTotalPro}g`,
            c: "#f59e0b",
          },
          {
            p: viewMode === "today" ? "Goal Progress" : "Total Meals",
            v:
              viewMode === "today"
                ? `${progressPct.toFixed(0)}%`
                : weeklyTotalMeals,
            c: "#818cf8",
          },
        ].map((s) => (
          <div key={s.p} className="stat-card">
            <p>{s.p}</p>
            <h2 style={{ color: s.c }}>{s.v}</h2>
          </div>
        ))}
      </div>

      {/* Last logged flash */}
      {lastLogged && (
        <div
          style={{
            marginBottom: 16,
            padding: "12px 18px",
            background: "rgba(61,220,132,0.08)",
            border: "1px solid rgba(61,220,132,0.25)",
            borderRadius: 12,
            display: "flex",
            alignItems: "center",
            gap: 12,
            animation: "fadeSlideUp 0.3s ease",
          }}
        >
          <span style={{ fontSize: 20 }}>✅</span>
          <div>
            <div
              style={{ fontSize: 14, fontWeight: 700, color: "var(--accent)" }}
            >
              {lastLogged.foodName} logged!
            </div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              {lastLogged.calories} cal · {lastLogged.protein}g P ·{" "}
              {lastLogged.carbs}g C · {lastLogged.fats}g F
            </div>
          </div>
        </div>
      )}

      {/* ── WEEKLY VIEW ── */}
      {viewMode === "weekly" && (
        <div className="dashboard-card">
          <h3 style={{ marginBottom: 20 }}>Weekly Nutrition Overview</h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(7,1fr)",
              gap: 12,
              alignItems: "flex-end",
              height: 220,
              marginBottom: 24,
            }}
          >
            {weeklyData.map((day, idx) => (
              <div
                key={idx}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  gap: 8,
                }}
              >
                <div
                  style={{
                    width: "100%",
                    display: "flex",
                    flexDirection: "column",
                    justifyContent: "flex-end",
                    height: 180,
                  }}
                >
                  <div
                    style={{
                      width: "100%",
                      height: `${(day.calories / maxDailyCal) * 100}%`,
                      minHeight: day.calories > 0 ? 20 : 5,
                      background:
                        day.calories > 0
                          ? "linear-gradient(180deg,#f59e0b,#d97706)"
                          : "#1f2937",
                      borderRadius: "8px 8px 0 0",
                      transition: "height 0.3s ease",
                      position: "relative",
                      cursor: day.calories > 0 ? "pointer" : "default",
                    }}
                    title={`${day.calories} cal · ${day.meals} meals · ${day.protein}g protein`}
                    onClick={() => {
                      if (day.calories > 0) {
                        setSelectedDate(day.date);
                        setViewMode("today");
                      }
                    }}
                  >
                    {day.calories > 0 && (
                      <div
                        style={{
                          position: "absolute",
                          top: -22,
                          left: "50%",
                          transform: "translateX(-50%)",
                          fontSize: 11,
                          fontWeight: 600,
                          color: "#f59e0b",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {day.calories}
                      </div>
                    )}
                  </div>
                </div>
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    color:
                      day.meals > 0
                        ? "var(--text-primary)"
                        : "var(--text-muted)",
                    textAlign: "center",
                  }}
                >
                  <div>{day.day}</div>
                  <div
                    style={{
                      fontSize: 10,
                      color: "var(--text-muted)",
                      marginTop: 2,
                    }}
                  >
                    {new Date(day.date).getDate()}/
                    {new Date(day.date).getMonth() + 1}
                  </div>
                </div>
                {day.meals > 0 && (
                  <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                    {day.meals}M
                  </div>
                )}
              </div>
            ))}
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit,minmax(180px,1fr))",
              gap: 14,
            }}
          >
            {[
              {
                label: "Total Calories",
                value: weeklyTotalCal.toLocaleString(),
                sub: `Avg: ${Math.round(weeklyTotalCal / 7)}/day`,
                color: "#f59e0b",
              },
              {
                label: "Total Protein",
                value: `${weeklyTotalPro}g`,
                sub: `Avg: ${Math.round(weeklyTotalPro / 7)}g/day`,
                color: "var(--accent)",
              },
              {
                label: "Total Meals",
                value: weeklyTotalMeals,
                sub: `Avg: ${(weeklyTotalMeals / 7).toFixed(1)}/day`,
                color: "#818cf8",
              },
              {
                label: "Tracking Days",
                value: `${weeklyData.filter((d) => d.meals > 0).length}/7`,
                sub: `${Math.round((weeklyData.filter((d) => d.meals > 0).length / 7) * 100)}% consistency`,
                color: "var(--accent)",
              },
            ].map((item, i) => (
              <div
                key={i}
                style={{
                  padding: 16,
                  background: "var(--bg-card)",
                  borderRadius: 12,
                  border: "1px solid var(--border)",
                }}
              >
                <p
                  style={{
                    fontSize: 12,
                    color: "var(--text-muted)",
                    marginBottom: 8,
                  }}
                >
                  {item.label}
                </p>
                <div
                  style={{
                    fontSize: 26,
                    fontWeight: 800,
                    fontFamily: "var(--font-display)",
                    color: item.color,
                  }}
                >
                  {item.value}
                </div>
                <p
                  style={{
                    fontSize: 11,
                    color: "var(--text-muted)",
                    marginTop: 4,
                  }}
                >
                  {item.sub}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ── DAILY VIEW ── */}
      {viewMode === "today" && (
        <>
          <div className="dashboard-grid">
            {/* Add Food */}
            <div className="dashboard-card">
              <h3>Add Food</h3>
              {!showForm ? (
                <>
                  <button
                    onClick={() => setShowForm(true)}
                    className="primary-btn"
                    style={{ marginBottom: 20 }}
                  >
                    + Custom Food Entry
                  </button>
                  <div>
                    <p
                      style={{
                        marginBottom: 12,
                        color: "var(--text-secondary)",
                        fontSize: 14,
                      }}
                    >
                      Quick Add:
                    </p>
                    <div style={{ display: "grid", gap: 8 }}>
                      {foodPresets.map((preset, idx) => (
                        <button
                          key={idx}
                          onClick={() => quickAddFood(preset)}
                          className="secondary-btn"
                          style={{
                            textAlign: "left",
                            padding: "12px 16px",
                            display: "flex",
                            justifyContent: "space-between",
                            alignItems: "center",
                            margin: 0,
                          }}
                        >
                          <span>{preset.name}</span>
                          <span
                            style={{ fontSize: 12, color: "var(--text-muted)" }}
                          >
                            {preset.calories} cal
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div>
                  <div style={{ marginBottom: 16 }}>
                    <label
                      style={{
                        display: "block",
                        marginBottom: 8,
                        color: "var(--text-primary)",
                        fontSize: 13,
                        fontWeight: 600,
                      }}
                    >
                      Food Name <span style={{ color: "#ef4444" }}>*</span>
                    </label>
                    <input
                      type="text"
                      value={foodName}
                      onChange={(e) => setFoodName(e.target.value)}
                      placeholder="e.g. 5 bananas  or  300g chicken  or  2 cups rice"
                      style={inStyle}
                    />
                    <p
                      style={{
                        marginTop: 6,
                        fontSize: 12,
                        color: "var(--text-muted)",
                      }}
                    >
                      Works with counts — <em>5 bananas</em>, weights —{" "}
                      <em>300g chicken</em>, volumes — <em>500ml milk</em>
                    </p>
                    <button
                      onClick={fetchFoodDetails}
                      disabled={loadingFood}
                      style={{
                        marginTop: 10,
                        padding: "9px 16px",
                        border: "1px solid var(--accent)",
                        background: "var(--accent)",
                        color: "#080c10",
                        borderRadius: 8,
                        cursor: loadingFood ? "not-allowed" : "pointer",
                        fontSize: 13,
                        fontWeight: 700,
                        fontFamily: "var(--font-body)",
                        opacity: loadingFood ? 0.7 : 1,
                      }}
                    >
                      {loadingFood
                        ? "Fetching…"
                        : "⚡ Auto Fill from Spoonacular"}
                    </button>
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "1fr 1fr",
                      gap: 14,
                      marginBottom: 16,
                    }}
                  >
                    {[
                      {
                        label: "Calories",
                        required: true,
                        value: calories,
                        setter: setCalories,
                      },
                      {
                        label: "Protein (g)",
                        required: false,
                        value: protein,
                        setter: setProtein,
                      },
                      {
                        label: "Carbs (g)",
                        required: false,
                        value: carbs,
                        setter: setCarbs,
                      },
                      {
                        label: "Fats (g)",
                        required: false,
                        value: fats,
                        setter: setFats,
                      },
                    ].map(({ label, required, value, setter }) => (
                      <div key={label}>
                        <label
                          style={{
                            display: "block",
                            marginBottom: 8,
                            fontSize: 13,
                            fontWeight: 600,
                            color: "var(--text-primary)",
                          }}
                        >
                          {label}
                          {required && (
                            <span style={{ color: "#ef4444" }}> *</span>
                          )}
                        </label>
                        <input
                          type="number"
                          placeholder="0"
                          value={value}
                          onChange={(e) => setter(e.target.value)}
                          style={inStyle}
                        />
                      </div>
                    ))}
                  </div>
                  <div style={{ display: "flex", gap: 10 }}>
                    <button
                      onClick={saveFoodLog}
                      className="primary-btn"
                      style={{ flex: 1, margin: 0 }}
                    >
                      Save Food
                    </button>
                    <button
                      onClick={() => {
                        setShowForm(false);
                        setFoodName("");
                        setCalories("");
                        setProtein("");
                        setCarbs("");
                        setFats("");
                      }}
                      className="secondary-btn"
                      style={{ flex: 1, margin: 0 }}
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Daily Summary */}
            <div className="dashboard-card">
              <h3>Daily Summary</h3>
              <div style={{ marginBottom: 20 }}>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    fontSize: 14,
                    marginBottom: 8,
                    color: "var(--text-primary)",
                  }}
                >
                  <span>Progress to {calorieGoal} cal goal</span>
                  <span style={{ fontWeight: 700, color: "var(--accent)" }}>
                    {progressPct.toFixed(0)}%
                  </span>
                </div>
                <div
                  style={{
                    height: 10,
                    background: "var(--bg-card)",
                    borderRadius: 99,
                    overflow: "hidden",
                  }}
                >
                  <div
                    style={{
                      width: `${progressPct}%`,
                      height: "100%",
                      background:
                        "linear-gradient(90deg,var(--accent),#22c55e)",
                      transition: "width 0.5s ease",
                      borderRadius: 99,
                    }}
                  />
                </div>
              </div>
              <div style={{ fontSize: 14, marginBottom: 20 }}>
                {[
                  { l: "Goal:", v: `${calorieGoal} cal`, c: undefined },
                  {
                    l: "Consumed:",
                    v: `${totalCalories} cal`,
                    c: "var(--accent)",
                  },
                  {
                    l: "Remaining:",
                    v: `${Math.max(0, calorieGoal - totalCalories)} cal`,
                    c:
                      totalCalories > calorieGoal ? "#ef4444" : "var(--accent)",
                  },
                ].map(({ l, v, c }) => (
                  <div
                    key={l}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      marginBottom: 8,
                      color: "var(--text-secondary)",
                    }}
                  >
                    <span>{l}</span>
                    <span style={c ? { color: c, fontWeight: 600 } : {}}>
                      {v}
                    </span>
                  </div>
                ))}
              </div>
              <div
                style={{
                  padding: 16,
                  background: "var(--bg-card)",
                  borderRadius: 12,
                  border: "1px solid var(--border)",
                }}
              >
                <p
                  style={{
                    fontSize: 12,
                    color: "var(--text-muted)",
                    marginBottom: 12,
                  }}
                >
                  Macros Today:
                </p>
                <MacroDonut
                  protein={totalProtein}
                  carbs={totalCarbs}
                  fats={totalFats}
                />
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(3,1fr)",
                    gap: 10,
                    marginTop: 16,
                  }}
                >
                  {[
                    { v: `${totalProtein}g`, l: "Protein", c: "#818cf8" },
                    { v: `${totalCarbs}g`, l: "Carbs", c: "#f59e0b" },
                    { v: `${totalFats}g`, l: "Fats", c: "#ef4444" },
                  ].map(({ v, l, c }) => (
                    <div key={l} style={{ textAlign: "center" }}>
                      <div
                        style={{
                          fontSize: 20,
                          fontWeight: 800,
                          fontFamily: "var(--font-display)",
                          color: c,
                        }}
                      >
                        {v}
                      </div>
                      <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                        {l}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Food logs */}
          {todayLogs.length > 0 ? (
            <div className="dashboard-card" style={{ marginTop: 20 }}>
              <h3 style={{ marginBottom: 16 }}>
                Today's Foods ({todayLogs.length})
              </h3>
              <div
                style={{
                  maxHeight: 400,
                  overflowY: "auto",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                }}
              >
                {todayLogs.map((log) => (
                  <div
                    key={log.id}
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      padding: "14px 16px",
                      border: "1px solid var(--border)",
                      borderRadius: 12,
                      background: "var(--bg-card)",
                    }}
                  >
                    <div>
                      <div
                        style={{
                          fontWeight: 600,
                          marginBottom: 4,
                          color: "var(--text-primary)",
                        }}
                      >
                        {log.foodName}
                      </div>
                      <div
                        style={{ fontSize: 13, color: "var(--text-secondary)" }}
                      >
                        {log.calories} cal · {log.protein}g P · {log.carbs}g C ·{" "}
                        {log.fats}g F
                      </div>
                    </div>
                    <button
                      onClick={() => deleteLog(log.id as number)}
                      style={{
                        padding: "6px 14px",
                        border: "1px solid #ef4444",
                        color: "#ef4444",
                        background: "transparent",
                        borderRadius: 8,
                        cursor: "pointer",
                        fontSize: 13,
                        fontFamily: "var(--font-body)",
                      }}
                    >
                      Delete
                    </button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div
              className="dashboard-card"
              style={{
                marginTop: 20,
                textAlign: "center",
                padding: "60px 20px",
                color: "var(--text-muted)",
              }}
            >
              <div style={{ fontSize: 48, marginBottom: 12 }}>🍽️</div>
              <p style={{ fontSize: 16, marginBottom: 8 }}>
                No food logged{" "}
                {selectedDate === today ? "today" : "on this date"}
              </p>
              <p style={{ fontSize: 13 }}>
                Add your first food entry above to start tracking
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}

// ── Wellness Tab (Water + Sleep + TDEE) ───────────────────
interface SleepEntry {
  date: string;
  hours: number;
  quality: number;
}
interface WaterEntry {
  date: string;
  glasses: number;
}
function calcTDEE(
  w: number,
  h: number,
  age: number,
  male: boolean,
  act: string,
): number {
  if (!w || !h || !age) return 2000;
  const bmr = male
    ? 10 * w + 6.25 * h - 5 * age + 5
    : 10 * w + 6.25 * h - 5 * age - 161;
  const m: Record<string, number> = {
    Sedentary: 1.2,
    "Lightly Active": 1.375,
    "Moderately Active": 1.55,
    "Very Active": 1.725,
    Athlete: 1.9,
  };
  return Math.round(bmr * (m[act] || 1.55));
}

function WellnessTab() {
  const { user } = useAuth() as any;
  const today = new Date().toISOString().split("T")[0];
  const [waterLog, setWaterLog] = useLocalStorage<WaterEntry[]>(
    `ft_water_${user?._id}`,
    [],
  );
  const [sleepLog, setSleepLog] = useLocalStorage<SleepEntry[]>(
    `ft_sleep_${user?._id}`,
    [],
  );
  const [waterGoal] = useLocalStorage(`ft_watergoal_${user?._id}`, 8);
  const [sleepHours, setSleepHours] = useState("7.5");
  const [sleepQuality, setSleepQuality] = useState(3);
  const [tdeeW, setTdeeW] = useState("");
  const [tdeeH, setTdeeH] = useState("");
  const [tdeeAge, setTdeeAge] = useState("");
  const [tdeeSex, setTdeeSex] = useState<"male" | "female">("male");
  const [tdeeAct, setTdeeAct] = useState("Moderately Active");
  const [tdeeResult, setTdeeResult] = useState<number | null>(null);

  const todayWater = waterLog.find((w) => w.date === today)?.glasses || 0;
  const waterPct = Math.min((todayWater / waterGoal) * 100, 100);
  const last7Sleep = sleepLog.slice(-7);
  const avgSleep = last7Sleep.length
    ? +(
        last7Sleep.reduce((s, e) => s + e.hours, 0) / last7Sleep.length
      ).toFixed(1)
    : 0;

  const addGlass = () =>
    setWaterLog((prev) => {
      const e = prev.find((w) => w.date === today);
      return e
        ? prev.map((w) =>
            w.date === today ? { ...w, glasses: w.glasses + 1 } : w,
          )
        : [...prev, { date: today, glasses: 1 }];
    });
  const removeGlass = () =>
    setWaterLog((prev) =>
      prev.map((w) =>
        w.date === today ? { ...w, glasses: Math.max(0, w.glasses - 1) } : w,
      ),
    );
  const logSleep = () => {
    const h = parseFloat(sleepHours);
    if (isNaN(h)) return;
    setSleepLog((prev) => [
      ...prev.filter((e) => e.date !== today),
      { date: today, hours: h, quality: sleepQuality },
    ]);
  };

  useEffect(() => {
    try {
      const ks = Object.keys(localStorage).filter((k) =>
        k.startsWith("ft_profile_"),
      );
      if (ks.length) {
        const p = JSON.parse(localStorage.getItem(ks[0]) || "{}");
        if (p.weight) setTdeeW(p.weight);
        if (p.height) setTdeeH(p.height);
        if (p.age) setTdeeAge(p.age);
        if (p.activityLevel) setTdeeAct(p.activityLevel);
      }
    } catch {}
  }, []);

  const sleepColor =
    avgSleep >= 7 ? "#3ddc84" : avgSleep >= 6 ? "#f59e0b" : "#ef4444";
  const inputSt = {
    padding: "10px 12px",
    background: "var(--bg-card-2)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    color: "var(--text-primary)",
    fontFamily: "var(--font-body)",
    fontSize: 14,
    outline: "none",
    width: "100%",
    marginTop: 0,
  } as React.CSSProperties;

  return (
    <div>
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "1fr 1fr",
          gap: 16,
          marginBottom: 16,
        }}
      >
        {/* Water */}
        <div className="dashboard-card">
          <h3 style={{ marginBottom: 4 }}>💧 Water Intake</h3>
          <p
            style={{
              fontSize: 12,
              color: "var(--text-secondary)",
              marginBottom: 16,
            }}
          >
            Goal: {waterGoal} glasses/day
          </p>
          <div
            style={{
              display: "flex",
              justifyContent: "center",
              marginBottom: 14,
            }}
          >
            <svg width="130" height="130" viewBox="0 0 140 140">
              <circle
                cx="70"
                cy="70"
                r="58"
                fill="none"
                stroke="rgba(255,255,255,0.06)"
                strokeWidth="12"
              />
              <circle
                cx="70"
                cy="70"
                r="58"
                fill="none"
                stroke="#00d4c8"
                strokeWidth="12"
                strokeDasharray={`${(waterPct / 100) * 365} 365`}
                strokeDashoffset="91"
                strokeLinecap="round"
                style={{ transition: "stroke-dasharray 0.6s ease" }}
              />
              <text
                x="70"
                y="66"
                textAnchor="middle"
                fill="var(--text-primary)"
                fontSize="26"
                fontWeight="800"
                fontFamily="var(--font-display)"
              >
                {todayWater}
              </text>
              <text
                x="70"
                y="82"
                textAnchor="middle"
                fill="var(--text-muted)"
                fontSize="10"
              >
                of {waterGoal}
              </text>
            </svg>
          </div>
          <div
            style={{
              display: "flex",
              gap: 8,
              marginBottom: 12,
              justifyContent: "center",
              flexWrap: "wrap",
            }}
          >
            {Array.from({ length: waterGoal }).map((_, i) => (
              <span
                key={i}
                onClick={addGlass}
                style={{
                  fontSize: 20,
                  cursor: "pointer",
                  opacity: i < todayWater ? 1 : 0.2,
                  transition: "all 0.2s",
                }}
              >
                💧
              </span>
            ))}
          </div>
          <div style={{ display: "flex", gap: 8 }}>
            <button
              onClick={addGlass}
              className="primary-btn"
              style={{ margin: 0, flex: 1, padding: "9px 0" }}
            >
              + Glass
            </button>
            <button
              onClick={removeGlass}
              className="secondary-btn"
              style={{ margin: 0, flex: 1, padding: "9px 0" }}
            >
              − Remove
            </button>
          </div>
        </div>
        {/* Sleep */}
        <div className="dashboard-card">
          <h3 style={{ marginBottom: 4 }}>😴 Sleep Tracker</h3>
          <p
            style={{
              fontSize: 12,
              color: "var(--text-secondary)",
              marginBottom: 14,
            }}
          >
            Log last night's sleep
          </p>
          <div style={{ display: "flex", gap: 12, marginBottom: 12 }}>
            <div style={{ flex: 1 }}>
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
                Hours
              </div>
              <input
                type="number"
                min="0"
                max="24"
                step="0.5"
                value={sleepHours}
                onChange={(e) => setSleepHours(e.target.value)}
                style={inputSt}
              />
            </div>
            <div style={{ flex: 1 }}>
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
                Quality
              </div>
              <div style={{ display: "flex", gap: 4 }}>
                {[1, 2, 3, 4, 5].map((q) => (
                  <button
                    key={q}
                    onClick={() => setSleepQuality(q)}
                    style={{
                      flex: 1,
                      padding: "8px 0",
                      border: `1px solid ${q <= sleepQuality ? "#f59e0b" : "var(--border)"}`,
                      borderRadius: 8,
                      background:
                        q <= sleepQuality
                          ? "rgba(245,158,11,0.15)"
                          : "transparent",
                      color:
                        q <= sleepQuality ? "#f59e0b" : "var(--text-muted)",
                      cursor: "pointer",
                      fontSize: 13,
                    }}
                  >
                    ★
                  </button>
                ))}
              </div>
            </div>
          </div>
          <button
            onClick={logSleep}
            className="primary-btn"
            style={{ margin: "0 0 14px", width: "100%" }}
          >
            Log Sleep
          </button>
          <div style={{ display: "flex", gap: 16 }}>
            {[
              { l: "Avg Sleep", v: `${avgSleep}h`, c: sleepColor },
              { l: "Streak", v: `${last7Sleep.length}/7`, c: "#00d4c8" },
            ].map((s) => (
              <div key={s.l} style={{ flex: 1, textAlign: "center" }}>
                <div
                  style={{
                    fontSize: 20,
                    fontWeight: 800,
                    fontFamily: "var(--font-display)",
                    color: s.c,
                  }}
                >
                  {s.v}
                </div>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>
                  {s.l}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* TDEE */}
      <div className="dashboard-card">
        <h3 style={{ marginBottom: 4 }}>⚡ Calorie Goal Calculator (TDEE)</h3>
        <p
          style={{
            fontSize: 13,
            color: "var(--text-secondary)",
            marginBottom: 16,
          }}
        >
          Mifflin-St Jeor equation — updates your calorie goal automatically.
        </p>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill,minmax(150px,1fr))",
            gap: 12,
            marginBottom: 14,
          }}
        >
          {[
            { l: "Weight (kg)", v: tdeeW, s: setTdeeW, ph: "72" },
            { l: "Height (cm)", v: tdeeH, s: setTdeeH, ph: "175" },
            { l: "Age", v: tdeeAge, s: setTdeeAge, ph: "25" },
          ].map((f) => (
            <div key={f.l}>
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
                {f.l}
              </div>
              <input
                type="number"
                value={f.v}
                placeholder={f.ph}
                onChange={(e) => f.s(e.target.value)}
                style={inputSt}
              />
            </div>
          ))}
          <div>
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
              Sex
            </div>
            <div style={{ display: "flex", gap: 6 }}>
              {(["male", "female"] as const).map((s) => (
                <button
                  key={s}
                  onClick={() => setTdeeSex(s)}
                  style={{
                    flex: 1,
                    padding: "10px 0",
                    border: `1px solid ${tdeeSex === s ? "var(--accent)" : "var(--border)"}`,
                    borderRadius: 10,
                    background:
                      tdeeSex === s ? "var(--accent-dim)" : "transparent",
                    color:
                      tdeeSex === s ? "var(--accent)" : "var(--text-secondary)",
                    cursor: "pointer",
                    fontFamily: "var(--font-body)",
                    fontSize: 13,
                    textTransform: "capitalize",
                  }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
          <div>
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
              Activity
            </div>
            <select
              value={tdeeAct}
              onChange={(e) => setTdeeAct(e.target.value)}
              style={{ ...inputSt, width: "100%" }}
            >
              {[
                "Sedentary",
                "Lightly Active",
                "Moderately Active",
                "Very Active",
                "Athlete",
              ].map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
          </div>
        </div>
        <button
          onClick={() => {
            const r = calcTDEE(
              +tdeeW,
              +tdeeH,
              +tdeeAge,
              tdeeSex === "male",
              tdeeAct,
            );
            setTdeeResult(r);
            localStorage.setItem("ft_calorie_goal", r.toString());
          }}
          className="primary-btn"
          style={{ maxWidth: 240, margin: 0 }}
        >
          Calculate & Set as Goal
        </button>
        {tdeeResult && (
          <div
            style={{
              marginTop: 14,
              padding: "12px 16px",
              background: "rgba(61,220,132,0.08)",
              border: "1px solid rgba(61,220,132,0.2)",
              borderRadius: 12,
              display: "flex",
              alignItems: "center",
              gap: 14,
            }}
          >
            <div
              style={{
                fontSize: 28,
                fontWeight: 800,
                fontFamily: "var(--font-display)",
                color: "var(--accent)",
              }}
            >
              {tdeeResult} kcal
            </div>
            <div style={{ fontSize: 13, color: "var(--text-secondary)" }}>
              Saved as your daily calorie goal ✓
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ── Nutrition page wrapper with tabs ─────────────────────
const NTABS = ["📋 Log Food", "💧 Wellness"] as const;
type NTab = (typeof NTABS)[number];

export default function Nutrition() {
  const [activeTab, setActiveTab] = React.useState<NTab>("📋 Log Food");
  return (
    <div className="layout">
      <div className="page-header">
        <h1>🥗 Nutrition</h1>
        <p>Log meals, track macros and monitor your wellness.</p>
      </div>
      <div
        style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}
      >
        {NTABS.map((t) => (
          <button
            key={t}
            onClick={() => setActiveTab(t)}
            style={{
              padding: "9px 22px",
              borderRadius: 99,
              border: "none",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "var(--font-body)",
              transition: "var(--transition)",
              background: activeTab === t ? "var(--accent)" : "var(--bg-card)",
              color: activeTab === t ? "#080c10" : "var(--text-secondary)",
            }}
          >
            {t}
          </button>
        ))}
      </div>
      {activeTab === "📋 Log Food" && <NutritionLogTab />}
      {activeTab === "💧 Wellness" && <WellnessTab />}
    </div>
  );
}
