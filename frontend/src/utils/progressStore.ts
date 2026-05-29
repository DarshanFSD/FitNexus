/* =========================================================
   progressStore.ts  —  MongoDB-backed data layer
   Strategy: write to localStorage immediately (instant UI),
   then sync to backend in background.
   On load, try backend first, fall back to localStorage.
   This means the app works 100% offline and syncs when online.
========================================================= */
import type { WorkoutEntry, WeightEntry, ComputedStats, LiveStats, WeeklyProgressData } from "../types";
import { api } from "./api";

export const CAL_PER_MIN: Record<string, number> = {
  Running: 10, Cycling: 8, Swimming: 9, Yoga: 4,
  Weightlifting: 6, HIIT: 12, Walking: 4, Other: 6,
};

// ── localStorage helpers (immediate, offline-safe) ──────
function localWorkouts(): WorkoutEntry[] {
  try { return JSON.parse(localStorage.getItem("ft_workouts") || "[]"); } catch { return []; }
}
function saveLocal(arr: WorkoutEntry[]) {
  localStorage.setItem("ft_workouts", JSON.stringify(arr));
}

// ── Fetch workouts — backend first, fallback to local ───
export async function fetchWorkouts(date?: string): Promise<WorkoutEntry[]> {
  try {
    const path = date ? `/workouts?date=${date}` : "/workouts";
    const data = await api.get<{ workouts: Array<WorkoutEntry & { _id: string }> }>(path);
    // Normalise MongoDB _id to numeric id for compatibility with existing UI
    const normalised = data.workouts.map(w => ({
      ...w, id: w.id ?? parseInt(w._id.toString().slice(-8), 16),
    }));
    saveLocal(normalised);
    return normalised;
  } catch {
    return localWorkouts();
  }
}

export function getWorkouts(): WorkoutEntry[] { return localWorkouts(); }
export function saveWorkouts(arr: WorkoutEntry[]) { saveLocal(arr); }

// ── Add workout — local immediately + backend async ─────
export async function addWorkoutAsync(entry: Omit<WorkoutEntry, "id">): Promise<WorkoutEntry[]> {
  const tempId = Date.now();
  const arr = [{ ...entry, id: tempId }, ...localWorkouts()];
  saveLocal(arr);

  try {
    const data = await api.post<{ workout: WorkoutEntry & { _id: string } }>("/workouts", entry);
    // Replace temp entry with server one
    const merged = localWorkouts().map(w =>
      w.id === tempId ? { ...data.workout, id: parseInt(data.workout._id.toString().slice(-8), 16) } : w
    );
    saveLocal(merged);
    return merged;
  } catch { return arr; }
}

// Keep sync signature for Progress.tsx which calls addWorkout()
export function addWorkout(entry: Omit<WorkoutEntry, "id">): WorkoutEntry[] {
  const arr = [{ ...entry, id: Date.now() }, ...localWorkouts()];
  saveLocal(arr);
  // Fire-and-forget backend sync
  api.post("/workouts", entry).catch(() => {});
  return arr;
}

// ── Delete workout ───────────────────────────────────────
export async function deleteWorkoutAsync(id: number): Promise<WorkoutEntry[]> {
  const arr = localWorkouts().filter(w => w.id !== id);
  saveLocal(arr);
  try { await api.delete(`/workouts/${id}`); } catch {}
  return arr;
}
export function deleteWorkout(id: number): WorkoutEntry[] {
  const arr = localWorkouts().filter(w => w.id !== id);
  saveLocal(arr);
  api.delete(`/workouts/${id}`).catch(() => {});
  return arr;
}

// ── Weight log (stays in localStorage only for now) ──────
export function getWeightLog(): WeightEntry[] {
  try { return JSON.parse(localStorage.getItem("ft_weightLog") || "[]"); } catch { return []; }
}
export function saveWeightLog(arr: WeightEntry[]) {
  localStorage.setItem("ft_weightLog", JSON.stringify(arr));
}
export function addWeightEntry(kg: number, date: string): WeightEntry[] {
  const arr = getWeightLog();
  arr.push({ kg, date, id: Date.now() });
  arr.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
  saveWeightLog(arr);
  return arr;
}

// ── computeStats (unchanged logic) ──────────────────────
export function computeStats(workouts: WorkoutEntry[]): ComputedStats {
  const totalWorkouts = workouts.length;
  const totalCalories = workouts.reduce((s, w) => s + (w.calories || 0), 0);
  const totalMinutes  = workouts.reduce((s, w) => s + (w.duration || 0), 0);
  const today = new Date(); today.setHours(0, 0, 0, 0);
  const days = new Set(workouts.map(w => w.date));
  let streak = 0;
  const cur = new Date(today);
  while (days.has(cur.toISOString().slice(0, 10))) { streak++; cur.setDate(cur.getDate() - 1); }
  const daysActive = days.size;
  const weeklyData: WeeklyProgressData[] = [];
  for (let w = 7; w >= 0; w--) {
    const start = new Date(today); start.setDate(start.getDate() - start.getDay() - w * 7);
    const end = new Date(start); end.setDate(end.getDate() + 6);
    const label = start.toLocaleDateString("en-US", { month: "short", day: "numeric" });
    const ws = workouts.filter(e => { const d = new Date(e.date); return d >= start && d <= end; });
    weeklyData.push({ label, workouts: ws.length, calories: ws.reduce((s,e)=>s+(e.calories||0),0), minutes: ws.reduce((s,e)=>s+(e.duration||0),0) });
  }
  const weekStart = new Date(today); weekStart.setDate(weekStart.getDate() - weekStart.getDay());
  const thisWeekDays = new Set(workouts.filter(w => new Date(w.date) >= weekStart).map(w => w.date)).size;
  const consistency = Math.round((thisWeekDays / 7) * 100);
  return { totalWorkouts, totalCalories, totalMinutes, streak, daysActive, weeklyData, consistency };
}

export function getLiveStats(): LiveStats {
  try {
    const workouts = localWorkouts();
    const total    = workouts.length;
    const calories = workouts.reduce((s, w) => s + (w.calories || 0), 0);
    const days     = new Set(workouts.map(w => w.date));
    const today    = new Date(); today.setHours(0, 0, 0, 0);
    let streak = 0;
    const cur = new Date(today);
    while (days.has(cur.toISOString().slice(0, 10))) { streak++; cur.setDate(cur.getDate() - 1); }
    return { totalWorkouts: total, caloriesBurnt: calories, streak, daysActive: days.size };
  } catch { return { totalWorkouts: 0, caloriesBurnt: 0, streak: 0, daysActive: 0 }; }
}
