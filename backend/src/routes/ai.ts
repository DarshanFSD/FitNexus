import { Router, Request, Response } from "express";
import rateLimit from "express-rate-limit";

const router = Router();
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  message: "Too many AI requests.",
});
const chatLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 20,
  message: "Too many chat requests.",
});

// ══════════════════════════════════════════════════════════════
//  POLLINATIONS AI — free, no key needed
// ══════════════════════════════════════════════════════════════
async function callPollinations(
  prompt: string,
  timeoutMs = 14000,
): Promise<string | null> {
  try {
    const r = await fetch(
      `https://text.pollinations.ai/${encodeURIComponent(prompt.slice(0, 900))}`,
      {
        headers: { Accept: "text/plain" },
        signal: AbortSignal.timeout(timeoutMs),
      },
    );
    if (!r.ok) return null;
    const t = await r.text();
    return t && t.length > 10 ? t.trim() : null;
  } catch (e) {
    console.warn("Pollinations:", (e as Error).message);
    return null;
  }
}

// ══════════════════════════════════════════════════════════════
//  SPOONACULAR API — used for ALL food/nutrition lookups
//  Free tier: 150 req/day. Get key at https://spoonacular.com/food-api
//  Add SPOONACULAR_API_KEY to backend .env
// ══════════════════════════════════════════════════════════════
async function spoonacularNutrition(query: string): Promise<{
  foodName: string;
  calories: number;
  protein: number;
  carbs: number;
  fats: number;
} | null> {
  const key = process.env.SPOONACULAR_API_KEY;
  if (!key || key === "your_spoonacular_api_key") return null;
  try {
    // Spoonacular natural language parse — handles "2 rotis and dal", "chicken biryani", etc.
    const r = await fetch(
      "https://api.spoonacular.com/recipes/parseIngredients",
      {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: `ingredientList=${encodeURIComponent(query)}&servings=1&includeNutrition=true&apiKey=${key}`,
        signal: AbortSignal.timeout(8000),
      },
    );
    if (!r.ok) {
      console.warn(
        "Spoonacular parse:",
        r.status,
        await r.text().then((t) => t.slice(0, 100)),
      );
      return null;
    }
    const items = (await r.json()) as any[];
    if (!Array.isArray(items) || !items.length) return null;

    let cal = 0,
      pro = 0,
      cb = 0,
      fat = 0;
    const names: string[] = [];
    for (const item of items) {
      const nutrients = item.nutrition?.nutrients || [];
      cal += nutrients.find((n: any) => n.name === "Calories")?.amount || 0;
      pro += nutrients.find((n: any) => n.name === "Protein")?.amount || 0;
      cb += nutrients.find((n: any) => n.name === "Carbohydrates")?.amount || 0;
      fat += nutrients.find((n: any) => n.name === "Fat")?.amount || 0;
      if (item.name) names.push(item.name);
    }
    if (!cal) return null;
    return {
      foodName: names.join(", ") || query,
      calories: Math.round(cal),
      protein: Math.round(pro),
      carbs: Math.round(cb),
      fats: Math.round(fat),
    };
  } catch (e) {
    console.warn("Spoonacular fetch:", (e as Error).message);
    return null;
  }
}

// ══════════════════════════════════════════════════════════════
//  POST /api/ai/nutrition — Spoonacular ONLY, no pre-stored data
// ══════════════════════════════════════════════════════════════
router.post(
  "/nutrition",
  aiLimiter,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { description } = req.body as { description: string };
      if (!description?.trim()) {
        res
          .status(400)
          .json({ success: false, error: "Food description required" });
        return;
      }

      const result = await spoonacularNutrition(description);
      if (result && result.calories > 0) {
        res.json({ success: true, ...result });
        return;
      }

      const hasKey =
        process.env.SPOONACULAR_API_KEY &&
        process.env.SPOONACULAR_API_KEY !== "your_spoonacular_api_key";
      if (!hasKey) {
        res.status(503).json({
          success: false,
          missingKeys: true,
          error:
            "Spoonacular API key not configured. Add SPOONACULAR_API_KEY to backend .env — get a free key at https://spoonacular.com/food-api (150 req/day free)",
        });
        return;
      }
      res.status(422).json({
        success: false,
        error:
          "Could not find nutrition data. Try being more specific (e.g. '2 rotis', '1 cup rice and dal').",
      });
    } catch {
      res
        .status(500)
        .json({ success: false, error: "Nutrition lookup failed" });
    }
  },
);

// ══════════════════════════════════════════════════════════════
//  POST /api/ai/chat — FitCoach (Groq → Gemini → Pollinations)
//  Personalized fitness + general chat
// ══════════════════════════════════════════════════════════════
async function callGroq(
  messages: Array<{ role: string; content: string }>,
  systemPrompt: string,
): Promise<string | null> {
  const key = process.env.GROQ_API_KEY;
  if (!key || key === "your_groq_api_key") return null;
  try {
    console.log("✅ Using Groq API");
    const r = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: "llama3-8b-8192",
        messages: [
          { role: "system", content: systemPrompt },
          ...messages.slice(-8),
        ],
        max_tokens: 300,
        temperature: 0.7,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!r.ok) {
      console.warn("Groq:", r.status);
      return null;
    }
    const d = (await r.json()) as any;
    return d.choices?.[0]?.message?.content?.trim() || null;
  } catch (e) {
    console.warn("Groq:", (e as Error).message);
    return null;
  }
}

router.post(
  "/chat",
  chatLimiter,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { messages, userProfile } = req.body as {
        messages: Array<{ role: string; content: string }>;
        userProfile?: {
          goal?: string;
          age?: string;
          weight?: string;
          height?: string;
          activityLevel?: string;
        };
      };
      if (!messages?.length) {
        res.status(400).json({ success: false, error: "Messages required" });
        return;
      }

      const profileCtx =
        userProfile && userProfile.goal
          ? `User profile: Goal=${userProfile.goal}, Age=${userProfile.age || "?"}, Weight=${userProfile.weight || "?"}kg, Height=${userProfile.height || "?"}cm, Activity=${userProfile.activityLevel || "?"}.`
          : "No user profile provided — give general advice.";

      const systemPrompt = `You are FitCoach AI — a fitness and wellness assistant built into FitNexus.
${profileCtx}

Your responsibilities:
- Provide accurate advice on diet, workouts, calories, and healthy lifestyle
- Personalize answers based on the user profile above
- Keep responses short, clear, and structured

Response Rules:
- Use bullet points or small sections
- Maximum 120–150 words
- Give practical, actionable suggestions
- Include 1 helpful tip at the end
- If input is unclear, ask 1 short follow-up question

Safety Rules:
- Do NOT suggest steroids, extreme diets, or unsafe methods
- If unsure, say "I'm not sure, please consult a professional"

Tone: Friendly, motivating, and simple. Avoid technical jargon.`;

      // 1. Try Groq (fastest, free)
      const groqReply = await callGroq(messages, systemPrompt);
      if (groqReply) {
        res.json({ success: true, reply: groqReply });
        return;
      }

      // 2. Try Gemini
      const ctx = messages
        .slice(-8)
        .map((m) => `${m.role === "user" ? "User" : "FitCoach"}: ${m.content}`)
        .join("\n");
      const gemKey = process.env.GEMINI_API_KEY;
      if (gemKey && gemKey !== "your_gemini_api_key_here") {
        try {
          const r = await fetch(
            `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${gemKey}`,
            {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                contents: [
                  {
                    parts: [{ text: `${systemPrompt}\n\n${ctx}\n\nFitCoach:` }],
                  },
                ],
                generationConfig: { temperature: 0.7, maxOutputTokens: 300 },
              }),
              signal: AbortSignal.timeout(12000),
            },
          );
          if (r.ok) {
            const d = (await r.json()) as any;
            const t = d.candidates?.[0]?.content?.parts?.[0]?.text?.trim();
            if (t) {
              res.json({ success: true, reply: t });
              return;
            }
          }
        } catch (e) {
          console.warn("Gemini:", (e as Error).message);
        }
      }

      // 3. Pollinations fallback
      const polReply = await callPollinations(
        `${systemPrompt}\n\n${ctx}\n\nFitCoach:`,
        15000,
      );
      if (polReply) {
        res.json({
          success: true,
          reply: polReply.replace(/^FitCoach:\s*/i, "").trim(),
        });
        return;
      }

      res.json({
        success: true,
        reply: "I'm having connectivity issues. Please try again! 💪",
      });
    } catch {
      res.status(500).json({ success: false, error: "Chat failed" });
    }
  },
);
// POST /api/ai/workout (kept for compatibility - uses Pollinations)
router.post(
  "/workout",
  aiLimiter,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { goal, muscle, constraints, profile } = req.body as any;
      if (!goal || !muscle) {
        res
          .status(400)
          .json({ success: false, error: "goal and muscle required" });
        return;
      }
      const goalLabel =
        goal === "gain"
          ? "Muscle Gain"
          : goal === "loss"
            ? "Fat Loss"
            : "Maintenance";
      const profileCtx = profile?.goal
        ? `User goal: ${profile.goal}, weight: ${profile.weight}kg.`
        : "";
      const reply = await callPollinations(
        `Personal trainer. ${profileCtx} Create a workout plan for: Goal: ${goalLabel}, Muscle: ${muscle}, Constraints: "${constraints || "none"}". Include warm-up, 4-5 exercises with sets/reps, cooldown, pro tip.`,
      );
      if (reply && reply.length > 50) {
        res.json({ success: true, plan: reply });
        return;
      }
      res.json({
        success: true,
        plan: `💪 ${goalLabel} — ${muscle}\n\n🔥 Warm-Up: 5-10 min light cardio\n\n💥 Main: 4 exercises, 3 sets each\n\n🧘 Cooldown: 5 min stretching\n\n💡 Tip: Progressive overload is key!`,
      });
    } catch {
      res
        .status(500)
        .json({ success: false, error: "Workout generation failed" });
    }
  },
);

// POST /api/ai/coach (weekly summary via Pollinations)
router.post(
  "/coach",
  aiLimiter,
  async (req: Request, res: Response): Promise<void> => {
    try {
      const { workouts, nutritionDays, streak, calorieGoal, goal } =
        req.body as any;
      const summary = (workouts || [])
        .slice(0, 8)
        .map((w: any) => `${w.type} ${w.duration}min`)
        .join(", ");
      const text = await callPollinations(
        `Motivational fitness coach. Write 3-4 friendly sentences as a weekly summary.\nGoal: ${goal}, Workouts(${(workouts || []).length}): ${summary}, Nutrition: ${nutritionDays}/7 days, Streak: ${streak} days. Be specific and encouraging.`,
      );
      res.json({
        success: true,
        summary:
          text ||
          "Great work this week! Consistency is everything. Keep pushing! 💪",
      });
    } catch {
      res.status(500).json({ success: false, error: "Coach summary failed" });
    }
  },
);

export default router;
