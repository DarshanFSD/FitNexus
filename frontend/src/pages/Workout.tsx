import { useState, useEffect, useCallback, type MouseEvent } from "react";
import type { GoalType, MuscleGroup, ExerciseDatabase } from "../types";
import { useDebounce } from "../hooks/useDebounce";

// ── Exercise Database (local, goal-based) ─────────────────────────────────
const exerciseDatabase: ExerciseDatabase = {
  gain: {
    tag: "Strength & Hypertrophy Plan",
    shoulders: {
      warm_up: "Arm Circles & Band Pull-Aparts (2 sets, 15 reps)",
      main: [
        "Overhead Press - 4 sets x 6-8 reps",
        "Lateral Raises - 3 sets x 12-15 reps",
        "Face Pulls - 3 sets x 15-20 reps",
        "Arnold Press - 3 sets x 10-12 reps",
      ],
      cooldown: "Shoulder Stretches (5 minutes)",
    },
    chest: {
      warm_up: "Push-ups & Chest Openers (2 sets, 10 reps)",
      main: [
        "Barbell Bench Press - 4 sets x 6-8 reps",
        "Incline Dumbbell Press - 4 sets x 8-10 reps",
        "Cable Flyes - 3 sets x 12-15 reps",
        "Dips - 3 sets x 8-12 reps",
      ],
      cooldown: "Doorway Chest Stretch (3 minutes)",
    },
    back: {
      warm_up: "Band Rows & Cat-Cow Stretch (2 sets, 12 reps)",
      main: [
        "Deadlifts - 4 sets x 5-6 reps",
        "Barbell Rows - 4 sets x 8-10 reps",
        "Weighted Pull-ups - 3 sets x 6-10 reps",
        "Seated Cable Rows - 3 sets x 12 reps",
      ],
      cooldown: "Lat Stretch & Child's Pose (5 minutes)",
    },
    arms: {
      warm_up: "Wrist Circles & Light Curls (2 sets, 15 reps)",
      main: [
        "Barbell Curls - 4 sets x 8-10 reps",
        "Close Grip Bench - 4 sets x 8-10 reps",
        "Hammer Curls - 3 sets x 12 reps",
        "Skull Crushers - 3 sets x 12 reps",
        "Cable Curls - 2 sets x 15 reps",
        "Tricep Pushdowns - 2 sets x 15 reps",
      ],
      cooldown: "Arm & Forearm Stretches (4 minutes)",
    },
    core: {
      warm_up: "Dead Bug & Bird Dog (2 sets, 10 reps each side)",
      main: [
        "Weighted Cable Crunches - 4 sets x 12-15 reps",
        "Hanging Leg Raises - 4 sets x 10-15 reps",
        "Pallof Press - 3 sets x 12 reps each side",
        "Ab Wheel Rollouts - 3 sets x 8-12 reps",
        "Weighted Planks - 3 sets x 45-60 seconds",
      ],
      cooldown: "Cobra Pose & Cat Stretch (3 minutes)",
    },
    legs: {
      warm_up: "Bodyweight Squats & Leg Swings (2 sets, 15 reps)",
      main: [
        "Back Squat - 4 sets x 6-8 reps",
        "Romanian Deadlifts - 4 sets x 8-10 reps",
        "Bulgarian Split Squats - 3 sets x 10 reps each leg",
        "Leg Press - 3 sets x 12-15 reps",
        "Hamstring Curls - 3 sets x 12-15 reps",
        "Calf Raises - 4 sets x 15-20 reps",
      ],
      cooldown: "Quad & Hamstring Stretches (5 minutes)",
    },
  },
  loss: {
    tag: "Fat Loss & Conditioning Plan",
    shoulders: {
      warm_up: "Jumping Jacks & Arm Swings (2 minutes)",
      main: [
        "Dumbbell Thrusters - 4 sets x 15 reps",
        "Battle Ropes - 4 sets x 30 seconds",
        "Pike Push-ups - 3 sets x 12-15 reps",
        "Lateral Raise Burnout - 3 sets x 20 reps (light weight)",
      ],
      cooldown: "Dynamic Shoulder Stretches (3 minutes)",
    },
    chest: {
      warm_up: "High Knees & Arm Circles (2 minutes)",
      main: [
        "Burpees - 4 sets x 12 reps",
        "Plyometric Push-ups - 4 sets x 10 reps",
        "Incline Push-ups (fast tempo) - 3 sets x 20 reps",
        "Mountain Climbers - 3 sets x 30 seconds",
      ],
      cooldown: "Chest Openers & Deep Breathing (3 minutes)",
    },
    back: {
      warm_up: "Jumping Rope & Back Extensions (2 minutes)",
      main: [
        "Kettlebell Swings - 4 sets x 20 reps",
        "Renegade Rows - 4 sets x 12 reps each arm",
        "Pull-up Burnout - 3 sets x max reps",
        "Medicine Ball Slams - 3 sets x 15 reps",
      ],
      cooldown: "Cat-Cow & Spinal Twists (4 minutes)",
    },
    arms: {
      warm_up: "Jump Rope & Shadow Boxing (2 minutes)",
      main: [
        "Burpee to Curl - 4 sets x 12 reps",
        "Diamond Push-ups - 4 sets x 15 reps",
        "Rope Climbs (or simulation) - 3 sets x 30 seconds",
        "Tricep Dips (fast tempo) - 3 sets x 20 reps",
        "Resistance Band Curls - 3 sets x 25 reps",
      ],
      cooldown: "Arm Circles & Wrist Stretches (3 minutes)",
    },
    core: {
      warm_up: "High Knees & Butt Kicks (2 minutes)",
      main: [
        "Mountain Climbers - 4 sets x 45 seconds",
        "Bicycle Crunches - 4 sets x 30 reps",
        "Plank Jacks - 4 sets x 30 seconds",
        "Russian Twists - 3 sets x 40 reps",
        "V-Sits - 3 sets x 15 reps",
        "Flutter Kicks - 3 sets x 45 seconds",
      ],
      cooldown: "Child's Pose & Spinal Twist (4 minutes)",
    },
    legs: {
      warm_up: "Jump Rope & Dynamic Leg Swings (2 minutes)",
      main: [
        "Jump Squats - 4 sets x 20 reps",
        "Walking Lunges - 4 sets x 20 steps each leg",
        "Box Jumps - 4 sets x 12 reps",
        "Sprints - 6 sets x 30 seconds (rest 1 min)",
        "Burpees - 3 sets x 15 reps",
        "Jump Rope Finisher - 3 minutes",
      ],
      cooldown: "Static Leg Stretches & Foam Rolling (5 minutes)",
    },
  },
  main: {
    tag: "Balanced Maintenance Plan",
    shoulders: {
      warm_up: "Band Pull-Aparts & Scapular Pulls (2 sets, 12 reps)",
      main: [
        "Military Press - 3 sets x 10 reps",
        "Dumbbell Lateral Raises - 3 sets x 12 reps",
        "Rear Delt Flyes - 3 sets x 15 reps",
        "Front Raises - 2 sets x 12 reps",
      ],
      cooldown: "Shoulder Mobility Work (4 minutes)",
    },
    chest: {
      warm_up: "Push-ups & Dynamic Stretches (2 sets, 10 reps)",
      main: [
        "Flat Dumbbell Press - 3 sets x 10 reps",
        "Incline Barbell Press - 3 sets x 10 reps",
        "Cable Flyes - 3 sets x 12 reps",
        "Dips - 2 sets x 10-12 reps",
      ],
      cooldown: "Doorway Stretch & Deep Breathing (3 minutes)",
    },
    back: {
      warm_up: "Rows & Lat Activations (2 sets, 12 reps)",
      main: [
        "Pull-ups - 3 sets x 8-10 reps",
        "Barbell Rows - 3 sets x 10 reps",
        "Lat Pulldowns - 3 sets x 12 reps",
        "Face Pulls - 3 sets x 15 reps",
      ],
      cooldown: "Cat-Cow & Dead Hangs (4 minutes)",
    },
    arms: {
      warm_up: "Light Curls & Extensions (2 sets, 15 reps)",
      main: [
        "Barbell Curls - 3 sets x 10 reps",
        "Overhead Tricep Extension - 3 sets x 10 reps",
        "Hammer Curls - 3 sets x 12 reps",
        "Tricep Dips - 3 sets x 12 reps",
        "Concentration Curls - 2 sets x 12 reps",
      ],
      cooldown: "Arm Stretches & Wrist Mobility (4 minutes)",
    },
    core: {
      warm_up: "Planks & Dead Bugs (2 sets, 30 seconds)",
      main: [
        "Cable Crunches - 3 sets x 15 reps",
        "Hanging Knee Raises - 3 sets x 12 reps",
        "Side Planks - 3 sets x 45 seconds each side",
        "Ab Wheel - 3 sets x 10 reps",
        "Russian Twists - 3 sets x 30 reps",
      ],
      cooldown: "Spinal Twists & Stretches (4 minutes)",
    },
    legs: {
      warm_up: "Leg Swings & Bodyweight Squats (2 sets, 15 reps)",
      main: [
        "Front Squat - 3 sets x 10 reps",
        "Romanian Deadlifts - 3 sets x 10 reps",
        "Walking Lunges - 3 sets x 12 steps each leg",
        "Leg Press - 3 sets x 12 reps",
        "Leg Curls - 3 sets x 12 reps",
        "Calf Raises - 3 sets x 15 reps",
      ],
      cooldown: "Full Leg Stretching Routine (5 minutes)",
    },
  },
};

const muscleNames: Record<MuscleGroup, string> = {
  shoulders: "SHOULDERS",
  chest: "CHEST",
  back: "BACK",
  arms: "ARMS",
  core: "CORE",
  legs: "LEGS",
};

// ── Goal metadata ─────────────────────────────────────────────────────────
const goalMeta: Record<
  GoalType,
  {
    label: string;
    icon: string;
    color: string;
    description: string;
    intensity: string;
  }
> = {
  gain: {
    label: "Muscle Gain",
    icon: "💪",
    color: "#3ddc84",
    description:
      "Heavy compound lifts with progressive overload for maximum hypertrophy",
    intensity: "High Volume · 6-12 reps",
  },
  loss: {
    label: "Weight Loss",
    icon: "🔥",
    color: "#f97316",
    description:
      "HIIT-style conditioning with metabolic circuits to maximize calorie burn",
    intensity: "High Intensity · AMRAP",
  },
  main: {
    label: "Maintenance",
    icon: "⚖️",
    color: "#60a5fa",
    description:
      "Balanced strength and conditioning to sustain current fitness levels",
    intensity: "Moderate · 10-15 reps",
  },
};

// ── ExerciseDB types ──────────────────────────────────────────────────────
interface ApiExercise {
  id: string;
  name: string;
  bodyPart: string;
  equipment: string;
  gifUrl: string;
  target: string;
  secondaryMuscles: string[];
  instructions: string[];
}

const EQUIPMENT_OPTIONS = [
  { value: "", label: "All Equipment" },
  { value: "body weight", label: "Body Weight" },
  { value: "assisted", label: "Assisted" },
  { value: "medicine ball", label: "Medicine Ball" },
  { value: "barbell", label: "Barbell" },
  { value: "dumbbell", label: "Dumbbell" },
  { value: "cable", label: "Cable" },
  { value: "kettlebell", label: "Kettlebell" },
  { value: "resistance band", label: "Band" },
  { value: "ez barbell", label: "EZ Bar" },
];

const DIFFICULTY_MAP: Record<string, { label: string; color: string }> = {
  "body weight": { label: "BEGINNER", color: "#3ddc84" },
  assisted: { label: "BEGINNER", color: "#3ddc84" },
  "resistance band": { label: "BEGINNER", color: "#3ddc84" },
  dumbbell: { label: "INTERMEDIATE", color: "#fbbf24" },
  kettlebell: { label: "INTERMEDIATE", color: "#fbbf24" },
  cable: { label: "INTERMEDIATE", color: "#fbbf24" },
  "medicine ball": { label: "INTERMEDIATE", color: "#fbbf24" },
  barbell: { label: "ADVANCED", color: "#f97316" },
  "ez barbell": { label: "ADVANCED", color: "#f97316" },
};

function getDifficulty(equipment: string) {
  return (
    DIFFICULTY_MAP[equipment.toLowerCase()] ?? {
      label: "INTERMEDIATE",
      color: "#fbbf24",
    }
  );
}

// ── Mock fallback data ────────────────────────────────────────────────────
function getMockExercises(search: string, equipment: string): ApiExercise[] {
  const all: ApiExercise[] = [
    {
      id: "0001",
      name: "3/4 Sit-Up",
      bodyPart: "waist",
      equipment: "body weight",
      gifUrl: "",
      target: "abs",
      secondaryMuscles: ["hip flexors", "lower back"],
      instructions: [
        "Lie flat on your back with knees bent.",
        "Place hands on chest.",
        "Curl up 3/4 of the way, then lower.",
        "Repeat for reps.",
      ],
    },
    {
      id: "0002",
      name: "45° Side Bend",
      bodyPart: "waist",
      equipment: "body weight",
      gifUrl: "",
      target: "abs",
      secondaryMuscles: ["obliques"],
      instructions: [
        "Stand upright with feet shoulder-width apart.",
        "Place one hand behind head.",
        "Bend laterally, hold, and return.",
        "Alternate sides.",
      ],
    },
    {
      id: "0003",
      name: "Air Bike",
      bodyPart: "waist",
      equipment: "body weight",
      gifUrl: "",
      target: "abs",
      secondaryMuscles: ["hip flexors"],
      instructions: [
        "Lie on back, hands behind head.",
        "Lift shoulders and cycle legs.",
        "Touch elbow to opposite knee.",
        "Continue alternating.",
      ],
    },
    {
      id: "0004",
      name: "Barbell Curl",
      bodyPart: "upper arms",
      equipment: "barbell",
      gifUrl: "",
      target: "biceps",
      secondaryMuscles: ["forearms"],
      instructions: [
        "Stand with barbell at thigh level.",
        "Curl bar to shoulder level.",
        "Squeeze biceps at top.",
        "Lower slowly.",
      ],
    },
    {
      id: "0005",
      name: "Dumbbell Lateral Raise",
      bodyPart: "shoulders",
      equipment: "dumbbell",
      gifUrl: "",
      target: "delts",
      secondaryMuscles: ["trapezius"],
      instructions: [
        "Stand with dumbbells at sides.",
        "Raise arms laterally to shoulder height.",
        "Hold briefly at top.",
        "Lower under control.",
      ],
    },
    {
      id: "0006",
      name: "Kettlebell Swing",
      bodyPart: "upper legs",
      equipment: "kettlebell",
      gifUrl: "",
      target: "glutes",
      secondaryMuscles: ["hamstrings", "lower back"],
      instructions: [
        "Stand with feet wider than shoulders.",
        "Hinge at hips and swing kettlebell back.",
        "Drive hips forward explosively.",
        "Let kettlebell swing to chest height.",
      ],
    },
    {
      id: "0007",
      name: "Pull Up",
      bodyPart: "back",
      equipment: "body weight",
      gifUrl: "",
      target: "lats",
      secondaryMuscles: ["biceps", "upper back"],
      instructions: [
        "Hang from bar with overhand grip.",
        "Pull body up until chin clears bar.",
        "Hold briefly at top.",
        "Lower fully with control.",
      ],
    },
    {
      id: "0008",
      name: "Seated Cable Row",
      bodyPart: "back",
      equipment: "cable",
      gifUrl: "",
      target: "upper back",
      secondaryMuscles: ["biceps", "lats"],
      instructions: [
        "Sit at cable row machine.",
        "Grab handle with both hands.",
        "Pull towards lower chest, squeezing shoulder blades.",
        "Return to start slowly.",
      ],
    },
    {
      id: "0009",
      name: "Romanian Deadlift",
      bodyPart: "upper legs",
      equipment: "barbell",
      gifUrl: "",
      target: "hamstrings",
      secondaryMuscles: ["glutes", "lower back"],
      instructions: [
        "Stand with barbell at hips.",
        "Hinge at hips, lowering bar down legs.",
        "Keep back flat throughout.",
        "Drive hips forward to return.",
      ],
    },
  ];
  return all.filter((e) => {
    const matchSearch =
      !search ||
      e.name.toLowerCase().includes(search.toLowerCase()) ||
      e.target.toLowerCase().includes(search.toLowerCase());
    const matchEquip = !equipment || e.equipment === equipment;
    return matchSearch && matchEquip;
  });
}

// ── GIF Image with blob-fetched auth headers ──────────────────────────────
interface ExerciseGifProps {
  exerciseId: string;
  name: string;
}

function ExerciseGif({ exerciseId, name }: ExerciseGifProps) {
  const [gifSrc, setGifSrc] = useState<string | null>(null);
  const [gifState, setGifState] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  useEffect(() => {
    if (!exerciseId) {
      setGifState("error");
      return;
    }

    let objectUrl: string | null = null;
    let cancelled = false;

    const apiKey = (import.meta as any).env?.VITE_RAPID_API_KEY ?? "";

    // If no API key, fall straight to error/placeholder
    if (!apiKey) {
      setGifState("error");
      return;
    }

    fetch(
      `https://exercisedb.p.rapidapi.com/image?exerciseId=${encodeURIComponent(exerciseId)}&resolution=180`,
      {
        headers: {
          "x-rapidapi-host": "exercisedb.p.rapidapi.com",
          "x-rapidapi-key": apiKey,
        },
      },
    )
      .then((res) => {
        if (!res.ok) throw new Error(`${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setGifSrc(objectUrl);
        setGifState("ready");
      })
      .catch(() => {
        if (!cancelled) setGifState("error");
      });

    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [exerciseId]);

  if (gifState === "loading") {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 8,
          background: "#0a0e14",
        }}
      >
        <div
          style={{
            width: 32,
            height: 32,
            border: "3px solid rgba(61,220,132,0.2)",
            borderTopColor: "#3ddc84",
            borderRadius: "50%",
            animation: "gifSpin 0.8s linear infinite",
          }}
        />
        <span style={{ fontSize: 10, color: "var(--text-muted)" }}>
          Loading GIF…
        </span>
      </div>
    );
  }

  if (gifState === "error" || !gifSrc) {
    return (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 6,
          background: "#0a0e14",
        }}
      >
        <span style={{ fontSize: 36, opacity: 0.3 }}>🏋️</span>
        <span
          style={{
            fontSize: 10,
            color: "var(--text-muted)",
            textAlign: "center",
            padding: "0 12px",
          }}
        >
          {name}
        </span>
      </div>
    );
  }

  return (
    <img
      src={gifSrc}
      alt={name}
      style={{ width: "100%", height: "100%", objectFit: "cover" }}
    />
  );
}

// ── Exercise Library ──────────────────────────────────────────────────────
function ExerciseLibrary() {
  const [exercises, setExercises] = useState<ApiExercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [equipment, setEquipment] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const LIMIT = 9;

  const debouncedSearch = useDebounce(searchTerm, 500);

  const fetchExercises = useCallback(
    async (search: string, eq: string, offset: number) => {
      setLoading(true);
      try {
        const headers: HeadersInit = {
          "X-RapidAPI-Key": (import.meta as any).env?.VITE_RAPID_API_KEY ?? "",
          "X-RapidAPI-Host": "exercisedb.p.rapidapi.com",
        };
        let url = "";
        if (search.trim()) {
          url = `https://exercisedb.p.rapidapi.com/exercises/name/${encodeURIComponent(search.trim())}?limit=${LIMIT}&offset=${offset}`;
        } else if (eq) {
          url = `https://exercisedb.p.rapidapi.com/exercises/equipment/${encodeURIComponent(eq)}?limit=${LIMIT}&offset=${offset}`;
        } else {
          url = `https://exercisedb.p.rapidapi.com/exercises?limit=${LIMIT}&offset=${offset}`;
        }
        const res = await fetch(url, { headers });
        if (!res.ok) throw new Error("API error");
        const data: ApiExercise[] = await res.json();
        setExercises(data);
      } catch {
        // Fallback to mock data when no API key or network error
        setExercises(getMockExercises(search, eq));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    setPage(0);
    fetchExercises(debouncedSearch, equipment, 0);
  }, [debouncedSearch, equipment, fetchExercises]);

  const handlePage = (dir: number) => {
    const newPage = page + dir;
    if (newPage < 0) return;
    setPage(newPage);
    fetchExercises(debouncedSearch, equipment, newPage * LIMIT);
  };

  return (
    <div>
      {/* Search */}
      <div style={{ position: "relative", marginBottom: 16 }}>
        <span
          style={{
            position: "absolute",
            left: 14,
            top: "50%",
            transform: "translateY(-50%)",
            color: "var(--text-muted)",
            fontSize: 16,
            pointerEvents: "none",
          }}
        >
          🔍
        </span>
        <input
          type="text"
          placeholder="Search exercises..."
          value={searchTerm}
          onChange={(e) => setSearchTerm(e.target.value)}
          style={{
            width: "100%",
            padding: "12px 14px 12px 44px",
            borderRadius: 12,
            border: "1px solid var(--border)",
            background: "rgba(255,255,255,0.04)",
            color: "var(--text-primary)",
            fontSize: 14,
            outline: "none",
            boxSizing: "border-box",
            fontFamily: "var(--font-body)",
            transition: "border-color 0.2s",
          }}
          onFocus={(e) => (e.target.style.borderColor = "var(--accent)")}
          onBlur={(e) => (e.target.style.borderColor = "var(--border)")}
        />
        {loading && (
          <span
            style={{
              position: "absolute",
              right: 14,
              top: "50%",
              transform: "translateY(-50%)",
              fontSize: 12,
              color: "var(--text-muted)",
              animation: "gifSpin 1s linear infinite",
              display: "inline-block",
            }}
          >
            ⟳
          </span>
        )}
      </div>

      {/* Equipment filters */}
      <div
        style={{ display: "flex", gap: 8, marginBottom: 20, flexWrap: "wrap" }}
      >
        {EQUIPMENT_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            onClick={() => setEquipment(opt.value)}
            style={{
              padding: "6px 14px",
              borderRadius: 20,
              border: `1px solid ${equipment === opt.value ? "var(--accent)" : "var(--border)"}`,
              background:
                equipment === opt.value
                  ? "rgba(61,220,132,0.15)"
                  : "transparent",
              color:
                equipment === opt.value ? "var(--accent)" : "var(--text-muted)",
              fontSize: 12,
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.2s",
              fontFamily: "var(--font-body)",
              whiteSpace: "nowrap",
            }}
          >
            {opt.label}
          </button>
        ))}
      </div>

      {!loading && (
        <div
          style={{ fontSize: 12, color: "var(--text-muted)", marginBottom: 16 }}
        >
          Live data · {exercises.length} exercises found
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
            gap: 16,
          }}
        >
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              style={{
                height: 340,
                borderRadius: 16,
                background: "rgba(255,255,255,0.03)",
                border: "1px solid var(--border)",
                animation: "pulse 1.5s ease-in-out infinite",
                animationDelay: `${i * 0.1}s`,
              }}
            />
          ))}
        </div>
      ) : exercises.length === 0 ? (
        <div
          style={{
            textAlign: "center",
            padding: "60px 40px",
            color: "var(--text-muted)",
          }}
        >
          <div style={{ fontSize: 48, marginBottom: 12, opacity: 0.3 }}>🏋️</div>
          <p>No exercises found. Try a different search or filter.</p>
        </div>
      ) : (
        <>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))",
              gap: 16,
            }}
          >
            {exercises.map((ex) => {
              const diff = getDifficulty(ex.equipment);
              const isExpanded = expandedId === ex.id;
              return (
                <div
                  key={ex.id}
                  style={{
                    borderRadius: 16,
                    border: "1px solid var(--border)",
                    background: "var(--bg-card)",
                    overflow: "hidden",
                    transition: "all 0.25s ease",
                    display: "flex",
                    flexDirection: "column",
                    transform: isExpanded ? "translateY(-2px)" : "none",
                    boxShadow: isExpanded
                      ? "0 8px 32px rgba(0,0,0,0.4)"
                      : "none",
                  }}
                  onMouseEnter={(e) => {
                    if (!isExpanded) {
                      e.currentTarget.style.transform = "translateY(-4px)";
                      e.currentTarget.style.borderColor =
                        "rgba(61,220,132,0.3)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isExpanded) {
                      e.currentTarget.style.transform = "none";
                      e.currentTarget.style.borderColor = "var(--border)";
                    }
                  }}
                >
                  {/* GIF — blob-fetched with auth headers */}
                  <div
                    style={{
                      position: "relative",
                      background: "#0a0e14",
                      height: 220,
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      overflow: "hidden",
                    }}
                  >
                    <ExerciseGif exerciseId={ex.id} name={ex.name} />

                    <div
                      style={{
                        position: "absolute",
                        top: 10,
                        left: 10,
                        padding: "3px 9px",
                        borderRadius: 6,
                        background: `${diff.color}22`,
                        border: `1px solid ${diff.color}55`,
                        fontSize: 10,
                        fontWeight: 800,
                        color: diff.color,
                        letterSpacing: "0.8px",
                        pointerEvents: "none",
                      }}
                    >
                      {diff.label}
                    </div>
                    <div
                      style={{
                        position: "absolute",
                        top: 10,
                        right: 10,
                        padding: "3px 9px",
                        borderRadius: 6,
                        background: "rgba(0,0,0,0.75)",
                        backdropFilter: "blur(4px)",
                        fontSize: 10,
                        fontWeight: 600,
                        color: "var(--text-muted)",
                        textTransform: "capitalize",
                        pointerEvents: "none",
                      }}
                    >
                      {ex.equipment}
                    </div>
                  </div>

                  {/* Info */}
                  <div style={{ padding: "14px 16px", flex: 1 }}>
                    <h3
                      style={{
                        margin: "0 0 8px",
                        fontSize: 14,
                        fontWeight: 700,
                        color: "var(--text-primary)",
                        textTransform: "capitalize",
                        lineHeight: 1.3,
                      }}
                    >
                      {ex.name}
                    </h3>
                    <div
                      style={{
                        display: "flex",
                        gap: 6,
                        flexWrap: "wrap",
                        marginBottom: 10,
                      }}
                    >
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 4,
                          background: "rgba(61,220,132,0.12)",
                          border: "1px solid rgba(61,220,132,0.3)",
                          fontSize: 10,
                          fontWeight: 600,
                          color: "var(--accent)",
                          textTransform: "capitalize",
                        }}
                      >
                        {ex.target}
                      </span>
                      <span
                        style={{
                          padding: "2px 8px",
                          borderRadius: 4,
                          background: "rgba(255,255,255,0.05)",
                          fontSize: 10,
                          color: "var(--text-muted)",
                          textTransform: "capitalize",
                        }}
                      >
                        {ex.bodyPart}
                      </span>
                    </div>
                    {ex.secondaryMuscles?.length > 0 && (
                      <p
                        style={{
                          margin: "0 0 10px",
                          fontSize: 11,
                          color: "var(--text-muted)",
                        }}
                      >
                        Also works:{" "}
                        <span style={{ fontStyle: "italic" }}>
                          {ex.secondaryMuscles.slice(0, 3).join(", ")}
                        </span>
                      </p>
                    )}
                    <button
                      onClick={() => setExpandedId(isExpanded ? null : ex.id)}
                      style={{
                        width: "100%",
                        padding: "8px 12px",
                        borderRadius: 8,
                        border: `1px solid ${isExpanded ? "rgba(61,220,132,0.3)" : "var(--border)"}`,
                        background: isExpanded
                          ? "rgba(61,220,132,0.08)"
                          : "transparent",
                        color: isExpanded
                          ? "var(--accent)"
                          : "var(--text-muted)",
                        fontSize: 12,
                        fontWeight: 600,
                        cursor: "pointer",
                        display: "flex",
                        alignItems: "center",
                        gap: 6,
                        transition: "all 0.2s",
                        fontFamily: "var(--font-body)",
                      }}
                    >
                      <span>📋</span> Instructions
                      <span
                        style={{
                          marginLeft: "auto",
                          transition: "transform 0.2s",
                          transform: isExpanded ? "rotate(180deg)" : "none",
                        }}
                      >
                        ▾
                      </span>
                    </button>
                    {isExpanded && ex.instructions?.length > 0 && (
                      <ol
                        style={{
                          margin: "12px 0 0",
                          paddingLeft: 18,
                          display: "flex",
                          flexDirection: "column",
                          gap: 6,
                        }}
                      >
                        {ex.instructions.map((step, i) => (
                          <li
                            key={i}
                            style={{
                              fontSize: 12,
                              color: "var(--text-secondary)",
                              lineHeight: 1.5,
                            }}
                          >
                            {step}
                          </li>
                        ))}
                      </ol>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination */}
          <div
            style={{
              display: "flex",
              gap: 10,
              justifyContent: "center",
              marginTop: 24,
              alignItems: "center",
            }}
          >
            <button
              onClick={() => handlePage(-1)}
              disabled={page === 0}
              style={{
                padding: "8px 20px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background:
                  page === 0 ? "transparent" : "rgba(255,255,255,0.05)",
                color: page === 0 ? "var(--text-muted)" : "var(--text-primary)",
                cursor: page === 0 ? "not-allowed" : "pointer",
                fontSize: 13,
                fontFamily: "var(--font-body)",
              }}
            >
              ← Prev
            </button>
            <span
              style={{
                padding: "8px 16px",
                fontSize: 13,
                color: "var(--text-muted)",
              }}
            >
              Page {page + 1}
            </span>
            <button
              onClick={() => handlePage(1)}
              disabled={exercises.length < LIMIT}
              style={{
                padding: "8px 20px",
                borderRadius: 8,
                border: "1px solid var(--border)",
                background:
                  exercises.length < LIMIT
                    ? "transparent"
                    : "rgba(255,255,255,0.05)",
                color:
                  exercises.length < LIMIT
                    ? "var(--text-muted)"
                    : "var(--text-primary)",
                cursor: exercises.length < LIMIT ? "not-allowed" : "pointer",
                fontSize: 13,
                fontFamily: "var(--font-body)",
              }}
            >
              Next →
            </button>
          </div>
        </>
      )}

      <style>{`
        @keyframes pulse { 0%, 100% { opacity: 0.3; } 50% { opacity: 0.7; } }
        @keyframes gifSpin {
          from { transform: translateY(-50%) rotate(0deg); }
          to   { transform: translateY(-50%) rotate(360deg); }
        }
      `}</style>
    </div>
  );
}

// ── Main Component ────────────────────────────────────────────────────────
export default function Workout() {
  const [currentGoal, setCurrentGoal] = useState<GoalType>("gain");
  const [activeMuscle, setActiveMuscle] = useState<MuscleGroup | null>(null);
  const [favorites, setFavorites] = useState<string[]>([]);
  const [hoveredMuscle, setHoveredMuscle] = useState<MuscleGroup | null>(null);
  const [activeTab, setActiveTab] = useState<"planner" | "library">("planner");
  const [activePhase, setActivePhase] = useState<
    "warm_up" | "main" | "cooldown"
  >("warm_up");

  useEffect(() => {
    try {
      setFavorites(
        JSON.parse(
          localStorage.getItem("ft_favoriteExercises") || "[]",
        ) as string[],
      );
    } catch {
      setFavorites([]);
    }
  }, []);

  const toggleFavorite = (exercise: string): void => {
    const n = favorites.includes(exercise)
      ? favorites.filter((e) => e !== exercise)
      : [...favorites, exercise];
    setFavorites(n);
    localStorage.setItem("ft_favoriteExercises", JSON.stringify(n));
  };

  const muscleProps = (muscle: MuscleGroup) => ({
    fill:
      activeMuscle === muscle
        ? "var(--accent)"
        : hoveredMuscle === muscle
          ? "#c8745a"
          : `url(#${muscle}Grad)`,
    stroke: activeMuscle === muscle ? "rgba(61,220,132,0.9)" : "#6b3d2a",
    strokeWidth: activeMuscle === muscle ? "1.5" : "0.8",
    onClick: () => setActiveMuscle(activeMuscle === muscle ? null : muscle),
    onMouseEnter: () => setHoveredMuscle(muscle),
    onMouseLeave: () => setHoveredMuscle(null),
    style: {
      cursor: "pointer" as const,
      transition: "all 0.25s ease",
      filter:
        activeMuscle === muscle
          ? "drop-shadow(0 0 8px rgba(61,220,132,0.7))"
          : hoveredMuscle === muscle
            ? "drop-shadow(0 2px 6px rgba(180,90,60,0.5))"
            : "drop-shadow(0 1px 3px rgba(0,0,0,0.4))",
    },
  });

  const renderWorkoutPlan = () => {
    if (!activeMuscle)
      return (
        <div
          style={{
            textAlign: "center",
            padding: "80px 40px",
            color: "var(--text-muted)",
          }}
        >
          <div style={{ fontSize: 56, marginBottom: 16, opacity: 0.25 }}>
            💪
          </div>
          <p style={{ fontSize: 15, lineHeight: 1.6 }}>
            Click on any muscle group
            <br />
            to view exercise recommendations
          </p>
        </div>
      );

    const data = exerciseDatabase[currentGoal][activeMuscle];
    const meta = goalMeta[currentGoal];

    const phases = [
      {
        key: "warm_up" as const,
        label: "WARM-UP",
        icon: "🔥",
        color: "#3ddc84",
      },
      {
        key: "main" as const,
        label: "MAIN WORKOUT",
        icon: "💪",
        color: "#fbbf24",
      },
      {
        key: "cooldown" as const,
        label: "COOLDOWN",
        icon: "🧘",
        color: "#a855f7",
      },
    ];

    return (
      <div style={{ animation: "fadeSlideUp 0.4s ease both" }}>
        <div style={{ marginBottom: 20 }}>
          <h2
            style={{
              fontFamily: "var(--font-display)",
              fontSize: 24,
              fontWeight: 800,
              letterSpacing: -1,
              color: "var(--accent)",
              margin: "0 0 4px",
            }}
          >
            {muscleNames[activeMuscle]}
          </h2>
          <span
            style={{
              fontSize: 11,
              color: "var(--text-muted)",
              textTransform: "uppercase",
              letterSpacing: "1.5px",
              fontWeight: 600,
              display: "block",
              marginBottom: 10,
            }}
          >
            {exerciseDatabase[currentGoal].tag}
          </span>
          <div
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 6,
              padding: "4px 12px",
              borderRadius: 20,
              background: `${meta.color}18`,
              border: `1px solid ${meta.color}44`,
              fontSize: 11,
              color: meta.color,
              fontWeight: 700,
            }}
          >
            {meta.icon} {meta.intensity}
          </div>
        </div>

        {/* Phase Tabs */}
        <div
          style={{
            display: "flex",
            gap: 0,
            marginBottom: 16,
            borderRadius: 10,
            overflow: "hidden",
            border: "1px solid var(--border)",
          }}
        >
          {phases.map((phase, idx) => (
            <button
              key={phase.key}
              onClick={() => setActivePhase(phase.key)}
              style={{
                flex: 1,
                padding: "10px 6px",
                border: "none",
                borderRight: idx < 2 ? "1px solid var(--border)" : "none",
                background:
                  activePhase === phase.key
                    ? `${phase.color}18`
                    : "transparent",
                color:
                  activePhase === phase.key ? phase.color : "var(--text-muted)",
                fontSize: 9,
                fontWeight: 800,
                cursor: "pointer",
                textTransform: "uppercase",
                letterSpacing: "0.6px",
                transition: "all 0.2s",
                fontFamily: "var(--font-body)",
                borderBottom:
                  activePhase === phase.key
                    ? `2px solid ${phase.color}`
                    : "2px solid transparent",
              }}
            >
              {phase.icon} {phase.label}
            </button>
          ))}
        </div>

        {/* Phase Content */}
        {activePhase === "warm_up" && (
          <div
            style={{
              padding: "16px 18px",
              borderRadius: 12,
              background: "rgba(61,220,132,0.05)",
              borderLeft: "4px solid #3ddc84",
              animation: "fadeSlideUp 0.3s ease both",
            }}
          >
            <div
              style={{
                fontSize: 10,
                color: "#3ddc84",
                textTransform: "uppercase",
                fontWeight: 800,
                marginBottom: 8,
                letterSpacing: 1,
              }}
            >
              Prepare your body
            </div>
            <div
              style={{
                fontSize: 13,
                color: "var(--text-primary)",
                lineHeight: 1.7,
              }}
            >
              {data.warm_up}
            </div>
          </div>
        )}

        {activePhase === "main" && (
          <div style={{ animation: "fadeSlideUp 0.3s ease both" }}>
            <div
              style={{
                fontSize: 10,
                color: "#fbbf24",
                textTransform: "uppercase",
                fontWeight: 800,
                marginBottom: 12,
                letterSpacing: 1,
              }}
            >
              Main exercises · {data.main.length} movements
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              {data.main.map((exercise, idx) => (
                <div
                  key={idx}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    padding: "10px 14px",
                    background: "rgba(255,255,255,0.04)",
                    borderRadius: 10,
                    borderLeft: "3px solid rgba(251,191,36,0.3)",
                    transition: "all 0.2s",
                  }}
                  onMouseEnter={(e: MouseEvent<HTMLDivElement>) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.08)";
                    e.currentTarget.style.transform = "translateX(4px)";
                  }}
                  onMouseLeave={(e: MouseEvent<HTMLDivElement>) => {
                    e.currentTarget.style.background = "rgba(255,255,255,0.04)";
                    e.currentTarget.style.transform = "translateX(0)";
                  }}
                >
                  <div
                    style={{ display: "flex", alignItems: "center", gap: 10 }}
                  >
                    <span
                      style={{
                        fontSize: 11,
                        color: "#fbbf24",
                        fontWeight: 800,
                        minWidth: 20,
                      }}
                    >
                      {String(idx + 1).padStart(2, "0")}
                    </span>
                    <span
                      style={{
                        fontSize: 13,
                        color: "var(--text-primary)",
                        fontWeight: 500,
                      }}
                    >
                      {exercise}
                    </span>
                  </div>
                  <button
                    onClick={() => toggleFavorite(exercise)}
                    style={{
                      background: "transparent",
                      border: "none",
                      fontSize: 15,
                      cursor: "pointer",
                      padding: 4,
                    }}
                  >
                    {favorites.includes(exercise) ? "⭐" : "☆"}
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {activePhase === "cooldown" && (
          <div
            style={{
              padding: "16px 18px",
              borderRadius: 12,
              background: "rgba(168,85,247,0.05)",
              borderLeft: "4px solid #a855f7",
              animation: "fadeSlideUp 0.3s ease both",
            }}
          >
            <div
              style={{
                fontSize: 10,
                color: "#a855f7",
                textTransform: "uppercase",
                fontWeight: 800,
                marginBottom: 8,
                letterSpacing: 1,
              }}
            >
              Recovery & flexibility
            </div>
            <div
              style={{
                fontSize: 13,
                color: "var(--text-primary)",
                lineHeight: 1.7,
              }}
            >
              {data.cooldown}
            </div>
          </div>
        )}

        {/* Phase flow indicator */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 4,
            marginTop: 20,
          }}
        >
          {phases.map((phase, idx) => (
            <div
              key={phase.key}
              style={{ display: "flex", alignItems: "center", gap: 4, flex: 1 }}
            >
              <div
                onClick={() => setActivePhase(phase.key)}
                style={{
                  flex: 1,
                  height: 4,
                  borderRadius: 4,
                  cursor: "pointer",
                  background:
                    activePhase === phase.key
                      ? phase.color
                      : "rgba(255,255,255,0.08)",
                  transition: "background 0.3s",
                }}
              />
              {idx < 2 && (
                <span style={{ fontSize: 9, color: "var(--text-muted)" }}>
                  →
                </span>
              )}
            </div>
          ))}
        </div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            marginTop: 4,
          }}
        >
          {phases.map((phase) => (
            <span
              key={phase.key}
              style={{
                fontSize: 9,
                color:
                  activePhase === phase.key ? phase.color : "var(--text-muted)",
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
              }}
            >
              {phase.label}
            </span>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="layout">
      <style>{`
        @keyframes fadeSlideUp { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
        @keyframes gifSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
        @keyframes pulse { 0%, 100% { opacity: 0.3; } 50% { opacity: 0.7; } }
      `}</style>

      <div className="page-header">
        <h1>Workout Library 💪</h1>
        <p>
          Select muscle groups and discover targeted exercises for your fitness
          goals.
        </p>
      </div>

      {/* Goal Selector */}
      <div style={{ marginBottom: 28, textAlign: "center" }}>
        <div
          style={{
            background: "var(--bg-card)",
            padding: "8px",
            borderRadius: 100,
            border: "1px solid var(--border)",
            display: "inline-flex",
            gap: 6,
            marginBottom: 12,
          }}
        >
          {(
            Object.entries(goalMeta) as [
              GoalType,
              (typeof goalMeta)[GoalType],
            ][]
          ).map(([id, meta]) => (
            <button
              key={id}
              onClick={() => setCurrentGoal(id)}
              style={{
                padding: "10px 22px",
                border: "none",
                borderRadius: 100,
                background:
                  currentGoal === id
                    ? `linear-gradient(135deg, ${meta.color}, ${meta.color}bb)`
                    : "transparent",
                color: currentGoal === id ? "#080c10" : "var(--text-secondary)",
                cursor: "pointer",
                fontWeight: 700,
                fontSize: 13,
                textTransform: "uppercase",
                letterSpacing: "0.5px",
                transition: "all 0.3s",
                fontFamily: "var(--font-body)",
              }}
            >
              {meta.icon} {meta.label}
            </button>
          ))}
        </div>
        <div
          style={{
            fontSize: 13,
            color: "var(--text-muted)",
            maxWidth: 480,
            margin: "0 auto",
            lineHeight: 1.5,
          }}
        >
          {goalMeta[currentGoal].description}
        </div>
      </div>

      {/* Tab Switcher */}
      <div
        style={{
          display: "flex",
          gap: 0,
          marginBottom: 28,
          borderRadius: 12,
          overflow: "hidden",
          border: "1px solid var(--border)",
          maxWidth: 420,
          margin: "0 auto 28px",
        }}
      >
        {[
          { key: "planner" as const, label: "💪 Workout Planner" },
          { key: "library" as const, label: "🏋️ Exercise Library" },
        ].map((tab, idx) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key)}
            style={{
              flex: 1,
              padding: "12px 16px",
              border: "none",
              borderRight: idx === 0 ? "1px solid var(--border)" : "none",
              background:
                activeTab === tab.key ? "rgba(61,220,132,0.12)" : "transparent",
              color:
                activeTab === tab.key ? "var(--accent)" : "var(--text-muted)",
              fontSize: 13,
              fontWeight: 600,
              cursor: "pointer",
              transition: "all 0.2s",
              fontFamily: "var(--font-body)",
            }}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Planner Tab */}
      {activeTab === "planner" && (
        <div
          style={{
            display: "flex",
            gap: 32,
            maxWidth: 1200,
            margin: "0 auto",
            alignItems: "flex-start",
          }}
        >
          {/* Body SVG */}
          <div
            className="dashboard-card"
            style={{
              padding: "32px 24px",
              flex: "0 0 auto",
              position: "relative",
              overflow: "hidden",
              minWidth: 260,
            }}
          >
            <div
              style={{
                fontSize: 11,
                color: "var(--text-muted)",
                textAlign: "center",
                marginBottom: 12,
                textTransform: "uppercase",
                letterSpacing: 1,
                fontWeight: 600,
              }}
            >
              Click a muscle
            </div>
            <svg
              width="240"
              height="500"
              viewBox="0 0 160 380"
              style={{
                display: "block",
                margin: "0 auto",
                position: "relative",
                zIndex: 1,
              }}
            >
              <defs>
                <radialGradient id="skinHead" cx="50%" cy="40%" r="55%">
                  <stop offset="0%" stopColor="#f0c9a0" />
                  <stop offset="60%" stopColor="#d4956a" />
                  <stop offset="100%" stopColor="#b87040" />
                </radialGradient>
                <radialGradient id="skinNeck" cx="50%" cy="30%" r="60%">
                  <stop offset="0%" stopColor="#e8b882" />
                  <stop offset="100%" stopColor="#c08050" />
                </radialGradient>
                <radialGradient id="shouldersGrad" cx="50%" cy="30%" r="65%">
                  <stop offset="0%" stopColor="#d4845a" />
                  <stop offset="50%" stopColor="#b86840" />
                  <stop offset="100%" stopColor="#8a4a28" />
                </radialGradient>
                <radialGradient id="chestGrad" cx="50%" cy="35%" r="70%">
                  <stop offset="0%" stopColor="#d07858" />
                  <stop offset="45%" stopColor="#b86040" />
                  <stop offset="100%" stopColor="#8a4228" />
                </radialGradient>
                <radialGradient id="backGrad" cx="50%" cy="40%" r="70%">
                  <stop offset="0%" stopColor="#c87250" />
                  <stop offset="100%" stopColor="#884030" />
                </radialGradient>
                <radialGradient id="armsGrad" cx="50%" cy="40%" r="65%">
                  <stop offset="0%" stopColor="#cc7c58" />
                  <stop offset="50%" stopColor="#b06840" />
                  <stop offset="100%" stopColor="#844428" />
                </radialGradient>
                <radialGradient id="coreGrad" cx="50%" cy="45%" r="70%">
                  <stop offset="0%" stopColor="#cc7850" />
                  <stop offset="50%" stopColor="#b06038" />
                  <stop offset="100%" stopColor="#864030" />
                </radialGradient>
                <radialGradient id="legsGrad" cx="50%" cy="35%" r="65%">
                  <stop offset="0%" stopColor="#c87050" />
                  <stop offset="50%" stopColor="#ac5c38" />
                  <stop offset="100%" stopColor="#824030" />
                </radialGradient>
                <linearGradient
                  id="shortsGrad"
                  x1="0%"
                  y1="0%"
                  x2="0%"
                  y2="100%"
                >
                  <stop offset="0%" stopColor="#2a3a5c" />
                  <stop offset="100%" stopColor="#1a2840" />
                </linearGradient>
              </defs>
              <ellipse cx="80" cy="16" rx="14" ry="10" fill="#1a0f0a" />
              <path d="M66,16 Q68,8 80,7 Q92,8 94,16" fill="#1a0f0a" />
              <ellipse
                cx="80"
                cy="22"
                rx="13"
                ry="15"
                fill="url(#skinHead)"
                stroke="#b07040"
                strokeWidth="0.5"
              />
              <ellipse
                cx="75"
                cy="20"
                rx="2"
                ry="2.5"
                fill="#7a4020"
                opacity="0.8"
              />
              <ellipse
                cx="85"
                cy="20"
                rx="2"
                ry="2.5"
                fill="#7a4020"
                opacity="0.8"
              />
              <path
                d="M75,26 Q80,29 85,26"
                fill="none"
                stroke="#7a4020"
                strokeWidth="0.8"
                strokeLinecap="round"
              />
              <path
                d="M73,16 Q75,14 77,16"
                fill="none"
                stroke="#5a3010"
                strokeWidth="0.8"
              />
              <path
                d="M83,16 Q85,14 87,16"
                fill="none"
                stroke="#5a3010"
                strokeWidth="0.8"
              />
              <path
                d="M73,35 L75,48 L85,48 L87,35 Q83,37 80,37 Q77,37 73,35Z"
                fill="url(#skinNeck)"
                stroke="#a06040"
                strokeWidth="0.4"
              />
              <path
                d="M75,36 L77,46"
                stroke="#8a5030"
                strokeWidth="0.6"
                opacity="0.4"
              />
              <path
                d="M85,36 L83,46"
                stroke="#8a5030"
                strokeWidth="0.6"
                opacity="0.4"
              />
              <path
                d="M73,35 Q65,38 58,46 Q54,52 52,58 L58,62 Q62,54 67,48 Q72,42 75,40Z"
                {...muscleProps("shoulders")}
              />
              <path
                d="M87,35 Q95,38 102,46 Q106,52 108,58 L102,62 Q98,54 93,48 Q88,42 85,40Z"
                {...muscleProps("shoulders")}
              />
              <path
                d="M52,58 Q48,64 49,74 L55,76 Q54,66 58,62Z"
                {...muscleProps("shoulders")}
              />
              <path
                d="M108,58 Q112,64 111,74 L105,76 Q106,66 102,62Z"
                {...muscleProps("shoulders")}
              />
              <path
                d="M75,48 L58,62 L55,76 Q60,88 70,92 L80,90 L80,52Z"
                {...muscleProps("chest")}
              />
              <path
                d="M85,48 L102,62 L105,76 Q100,88 90,92 L80,90 L80,52Z"
                {...muscleProps("chest")}
              />
              <path
                d="M80,52 L80,90"
                stroke="#5a2a10"
                strokeWidth="0.8"
                opacity="0.3"
              />
              <path
                d="M62,78 Q71,85 80,84"
                fill="none"
                stroke="#5a2a10"
                strokeWidth="0.6"
                opacity="0.25"
              />
              <path
                d="M98,78 Q89,85 80,84"
                fill="none"
                stroke="#5a2a10"
                strokeWidth="0.6"
                opacity="0.25"
              />
              <path
                d="M58,62 L52,58 L49,74 L48,110 L52,130 L58,128 L60,108 L60,76Z"
                {...muscleProps("back")}
              />
              <path
                d="M102,62 L108,58 L111,74 L112,110 L108,130 L102,128 L100,108 L100,76Z"
                {...muscleProps("back")}
              />
              <path
                d="M49,74 L38,76 L34,100 L35,120 L40,134 L48,135 L52,120 L52,100 L55,76Z"
                {...muscleProps("arms")}
              />
              <path
                d="M42,92 Q38,100 39,110"
                fill="none"
                stroke="#6a3018"
                strokeWidth="1.2"
                opacity="0.35"
              />
              <path
                d="M111,74 L122,76 L126,100 L125,120 L120,134 L112,135 L108,120 L108,100 L105,76Z"
                {...muscleProps("arms")}
              />
              <path
                d="M118,92 Q122,100 121,110"
                fill="none"
                stroke="#6a3018"
                strokeWidth="1.2"
                opacity="0.35"
              />
              <path
                d="M40,134 L35,136 L33,155 L38,168 L44,170 L48,158 L48,135Z"
                fill="url(#skinNeck)"
                stroke="#8a5030"
                strokeWidth="0.5"
              />
              <path
                d="M120,134 L125,136 L127,155 L122,168 L116,170 L112,158 L112,135Z"
                fill="url(#skinNeck)"
                stroke="#8a5030"
                strokeWidth="0.5"
              />
              <ellipse
                cx="38"
                cy="174"
                rx="6"
                ry="8"
                fill="url(#skinHead)"
                stroke="#8a5030"
                strokeWidth="0.4"
              />
              <ellipse
                cx="122"
                cy="174"
                rx="6"
                ry="8"
                fill="url(#skinHead)"
                stroke="#8a5030"
                strokeWidth="0.4"
              />
              <path
                d="M60,92 L70,94 L80,93 L90,94 L100,92 L100,130 L98,148 L90,152 L80,154 L70,152 L62,148 L60,130Z"
                {...muscleProps("core")}
              />
              <path
                d="M80,94 L80,154"
                stroke="#5a2810"
                strokeWidth="1"
                opacity="0.3"
              />
              <line
                x1="67"
                y1="104"
                x2="93"
                y2="104"
                stroke="#5a2810"
                strokeWidth="0.7"
                opacity="0.2"
              />
              <line
                x1="66"
                y1="116"
                x2="94"
                y2="116"
                stroke="#5a2810"
                strokeWidth="0.7"
                opacity="0.2"
              />
              <line
                x1="66"
                y1="128"
                x2="94"
                y2="128"
                stroke="#5a2810"
                strokeWidth="0.7"
                opacity="0.2"
              />
              <path
                d="M62,148 L70,152 L80,154 L90,152 L98,148 L100,158 L98,188 L80,190 L62,188 L60,158Z"
                fill="url(#shortsGrad)"
                stroke="#1a2840"
                strokeWidth="0.6"
              />
              <path
                d="M60,158 L100,158"
                stroke="#3a4a6c"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M80,158 L80,190"
                stroke="#1a2840"
                strokeWidth="0.8"
                opacity="0.5"
              />
              <path
                d="M62,188 L60,188 L55,210 L54,240 L58,268 L64,280 L70,278 L72,258 L72,230 L70,200Z"
                {...muscleProps("legs")}
              />
              <path
                d="M70,200 L72,230 L72,258 L68,278 L74,280 L78,258 L78,228 L76,200Z"
                {...muscleProps("legs")}
              />
              <path
                d="M98,188 L100,188 L105,210 L106,240 L102,268 L96,280 L90,278 L88,258 L88,230 L90,200Z"
                {...muscleProps("legs")}
              />
              <path
                d="M90,200 L88,230 L88,258 L92,278 L86,280 L82,258 L82,228 L84,200Z"
                {...muscleProps("legs")}
              />
              <path
                d="M64,220 Q62,240 58,260"
                fill="none"
                stroke="#5a2810"
                strokeWidth="0.8"
                opacity="0.2"
              />
              <path
                d="M96,220 Q98,240 102,260"
                fill="none"
                stroke="#5a2810"
                strokeWidth="0.8"
                opacity="0.2"
              />
              <ellipse
                cx="64"
                cy="285"
                rx="9"
                ry="7"
                fill="url(#skinNeck)"
                stroke="#8a5030"
                strokeWidth="0.5"
              />
              <ellipse
                cx="96"
                cy="285"
                rx="9"
                ry="7"
                fill="url(#skinNeck)"
                stroke="#8a5030"
                strokeWidth="0.5"
              />
              <path
                d="M58,290 L56,316 L58,340 L64,348 L70,346 L72,320 L72,292Z"
                fill="url(#skinNeck)"
                stroke="#8a5030"
                strokeWidth="0.5"
              />
              <path
                d="M60,300 Q57,315 59,332"
                fill="none"
                stroke="#7a4028"
                strokeWidth="1.2"
                opacity="0.3"
              />
              <path
                d="M102,290 L104,316 L102,340 L96,348 L90,346 L88,320 L88,292Z"
                fill="url(#skinNeck)"
                stroke="#8a5030"
                strokeWidth="0.5"
              />
              <path
                d="M100,300 Q103,315 101,332"
                fill="none"
                stroke="#7a4028"
                strokeWidth="1.2"
                opacity="0.3"
              />
              <path
                d="M56,344 L52,352 L50,360 L64,362 L70,356 L70,348Z"
                fill="url(#skinHead)"
                stroke="#8a5030"
                strokeWidth="0.4"
              />
              <path
                d="M104,344 L108,352 L110,360 L96,362 L90,356 L90,348Z"
                fill="url(#skinHead)"
                stroke="#8a5030"
                strokeWidth="0.4"
              />
            </svg>

            {hoveredMuscle && (
              <div
                style={{
                  position: "absolute",
                  bottom: 16,
                  left: "50%",
                  transform: "translateX(-50%)",
                  background: "rgba(0,0,0,0.9)",
                  padding: "6px 14px",
                  borderRadius: 8,
                  fontSize: 12,
                  fontWeight: 600,
                  color: "var(--accent)",
                  letterSpacing: "0.5px",
                  border: "1px solid var(--accent)",
                  pointerEvents: "none",
                  zIndex: 10,
                  whiteSpace: "nowrap",
                }}
              >
                {muscleNames[hoveredMuscle]}
              </div>
            )}

            <div
              style={{
                marginTop: 16,
                display: "flex",
                flexWrap: "wrap",
                gap: 6,
                justifyContent: "center",
              }}
            >
              {(Object.keys(muscleNames) as MuscleGroup[]).map((m) => (
                <button
                  key={m}
                  onClick={() => setActiveMuscle(activeMuscle === m ? null : m)}
                  style={{
                    padding: "4px 10px",
                    borderRadius: 20,
                    border: `1px solid ${activeMuscle === m ? "var(--accent)" : "var(--border)"}`,
                    background:
                      activeMuscle === m ? "var(--accent-dim)" : "transparent",
                    color:
                      activeMuscle === m
                        ? "var(--accent)"
                        : "var(--text-muted)",
                    fontSize: 10,
                    fontWeight: 600,
                    cursor: "pointer",
                    textTransform: "uppercase",
                    letterSpacing: "0.5px",
                    transition: "all 0.2s",
                    fontFamily: "var(--font-body)",
                  }}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          {/* Plan Panel */}
          <div
            className="dashboard-card"
            style={{ flex: 1, minHeight: 500, position: "sticky", top: 20 }}
          >
            {renderWorkoutPlan()}
          </div>
        </div>
      )}

      {/* Library Tab */}
      {activeTab === "library" && (
        <div
          className="dashboard-card"
          style={{ maxWidth: 1200, margin: "0 auto" }}
        >
          <ExerciseLibrary />
        </div>
      )}

      {/* Favorites */}
      {favorites.length > 0 && (
        <div
          className="dashboard-card"
          style={{ marginTop: 24, maxWidth: 1200, margin: "24px auto 0" }}
        >
          <h3
            style={{
              marginBottom: 16,
              display: "flex",
              alignItems: "center",
              gap: 10,
            }}
          >
            ⭐ Favorite Exercises{" "}
            <span
              style={{
                fontSize: 12,
                color: "var(--text-muted)",
                fontWeight: 400,
              }}
            >
              ({favorites.length})
            </span>
          </h3>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(240px, 1fr))",
              gap: 10,
            }}
          >
            {favorites.map((exercise, idx) => (
              <div
                key={idx}
                style={{
                  padding: "12px 16px",
                  background: "rgba(61,220,132,0.05)",
                  border: "1px solid rgba(61,220,132,0.2)",
                  borderRadius: 10,
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  transition: "all 0.2s",
                }}
                onMouseEnter={(e) =>
                  (e.currentTarget.style.background = "rgba(61,220,132,0.1)")
                }
                onMouseLeave={(e) =>
                  (e.currentTarget.style.background = "rgba(61,220,132,0.05)")
                }
              >
                <span
                  style={{
                    fontSize: 13,
                    color: "var(--text-primary)",
                    fontWeight: 500,
                  }}
                >
                  {exercise}
                </span>
                <button
                  onClick={() => toggleFavorite(exercise)}
                  style={{
                    background: "transparent",
                    border: "none",
                    fontSize: 16,
                    cursor: "pointer",
                  }}
                >
                  ⭐
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
