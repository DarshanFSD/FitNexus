// ============================================================
// types/index.ts — All shared TypeScript interfaces & types
// ============================================================

// ── Auth ──────────────────────────────────────────────────
export interface User {
  _id: string;
  name: string;
  email: string;
  avatar?: string;
  googleId?: string;
  createdAt: string;
}

export interface AuthState {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface AuthResponse {
  token: string;
  user: User;
}

// ── Profile ───────────────────────────────────────────────
export interface ProfileForm {
  name: string;
  email: string;
  age: string;
  weight: string;
  height: string;
  goal: string;
  activityLevel: string;
  bio: string;
}

export interface Preferences {
  emailNotifications: boolean;
  pushNotifications: boolean;
  weeklyReport: boolean;
  publicProfile: boolean;
  darkMode: boolean;
  metricUnits: boolean;
}

export interface LiveStats {
  totalWorkouts: number;
  caloriesBurnt: number;
  streak: number;
  daysActive: number;
}

export interface Badge {
  icon: string;
  label: string;
  desc: string;
  color: string;
  earned: boolean;
}

// ── Workout ───────────────────────────────────────────────
export type GoalType = "gain" | "loss" | "main";
export type MuscleGroup = "shoulders" | "chest" | "back" | "arms" | "core" | "legs";

export interface ExercisePlan {
  warm_up: string;
  main: string[];
  cooldown: string;
}

export interface GoalPlan {
  tag: string;
  shoulders: ExercisePlan;
  chest: ExercisePlan;
  back: ExercisePlan;
  arms: ExercisePlan;
  core: ExercisePlan;
  legs: ExercisePlan;
}

export interface ExerciseDatabase {
  gain: GoalPlan;
  loss: GoalPlan;
  main: GoalPlan;
}

export interface WorkoutEntry {
  id: number;
  date: string;
  type: string;
  duration: number;
  calories: number;
  notes?: string;
}

export interface AIWorkoutRequest {
  goal: GoalType;
  muscle: MuscleGroup;
  constraints?: string;
}

export interface AIWorkoutResponse {
  plan: string;
  exercises: string[];
}

// ── Nutrition ─────────────────────────────────────────────
export interface NutritionLog {
  id: number;
  date: string;
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  timestamp: string;
}

export interface WeeklyNutritionDay {
  day: string;
  date: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
  meals: number;
}

export interface AINutritionRequest {
  description: string;
}

export interface AINutritionResponse {
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
}

// ── Progress ──────────────────────────────────────────────
export interface WeeklyProgressData {
  label: string;
  workouts: number;
  calories: number;
  minutes: number;
}

export interface ComputedStats {
  totalWorkouts: number;
  totalCalories: number;
  totalMinutes: number;
  streak: number;
  daysActive: number;
  weeklyData: WeeklyProgressData[];
  consistency: number;
}

export interface WeightEntry {
  id: number;
  kg: number;
  date: string;
}

// ── Mindfulness ───────────────────────────────────────────
export type MoodType = "happy" | "neutral" | "stressed";

export interface MoodData {
  happy: number;
  neutral: number;
  stressed: number;
}

export interface SpotifyTrack {
  id: string;
  name: string;
  artist: string;
  albumArt: string;
  previewUrl: string | null;
  externalUrl: string;
}

export interface SpotifyPlaylist {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  externalUrl: string;
  trackCount: number;
}

// ── Home / Dashboard ──────────────────────────────────────
export interface TodayStats {
  caloriesConsumed: number;
  caloriesBurned: number;
  workoutMinutes: number;
  workoutsCount: number;
}

export interface WeeklyDayData {
  day: string;
  date: string;
  caloriesBurned: number;
  caloriesConsumed: number;
  netCalories: number;
  minutes: number;
  workouts: number;
  meals: number;
  protein: number;
  isActive: boolean;
}

// ── API ───────────────────────────────────────────────────
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  message?: string;
  error?: string;
}
