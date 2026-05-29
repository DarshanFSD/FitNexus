import { Router, Request, Response } from "express";

const router = Router();

interface PlaylistItem {
  id: string;
  name: string;
  description: string;
  imageUrl: string;
  externalUrl: string;
  trackCount: number;
}

const moodPlaylists: Record<string, PlaylistItem[]> = {
  happy: [
    { id: "h1", name: "Happy Hits 😊", description: "Feel-good bangers to boost your energy", imageUrl: "😊", externalUrl: "https://open.spotify.com/search/happy%20upbeat%20workout", trackCount: 50 },
    { id: "h2", name: "Good Vibes Workout 🎉", description: "Upbeat tracks for a positive session", imageUrl: "🎉", externalUrl: "https://open.spotify.com/search/good%20vibes%20upbeat", trackCount: 40 },
    { id: "h3", name: "Morning Energy ☀️", description: "Start your day with positive energy", imageUrl: "☀️", externalUrl: "https://open.spotify.com/search/morning%20energy%20happy", trackCount: 35 },
    { id: "h4", name: "Feel Good Fitness 💃", description: "Dance-worthy workout tunes", imageUrl: "💃", externalUrl: "https://open.spotify.com/search/feel%20good%20fitness%20dance", trackCount: 45 },
  ],
  neutral: [
    { id: "n1", name: "Focus Flow 🎧", description: "Steady beats to keep you in the zone", imageUrl: "🎧", externalUrl: "https://open.spotify.com/search/focus%20flow%20workout", trackCount: 45 },
    { id: "n2", name: "Gym Classics 🏋️", description: "Timeless workout anthems", imageUrl: "🏋️", externalUrl: "https://open.spotify.com/search/gym%20classic%20workout", trackCount: 60 },
    { id: "n3", name: "Power Training 💥", description: "Build strength with these beats", imageUrl: "💥", externalUrl: "https://open.spotify.com/search/power%20training%20music", trackCount: 55 },
    { id: "n4", name: "Steady Cardio 🏃", description: "Consistent tempo for steady cardio", imageUrl: "🏃", externalUrl: "https://open.spotify.com/search/steady%20cardio%20music", trackCount: 38 },
  ],
  stressed: [
    { id: "s1", name: "Stress Crusher 😤", description: "Channel your stress into intensity", imageUrl: "😤", externalUrl: "https://open.spotify.com/search/stress%20relief%20workout%20intense", trackCount: 40 },
    { id: "s2", name: "Release & Recover 🌊", description: "Let the music carry the weight", imageUrl: "🌊", externalUrl: "https://open.spotify.com/search/release%20tension%20workout", trackCount: 30 },
    { id: "s3", name: "Rage Workout 🔥", description: "Turn stress into strength", imageUrl: "🔥", externalUrl: "https://open.spotify.com/search/rage%20intense%20workout%20metal", trackCount: 48 },
    { id: "s4", name: "Breathe & Grind 🧘", description: "Find calm through movement", imageUrl: "🧘", externalUrl: "https://open.spotify.com/search/calm%20focused%20workout", trackCount: 35 },
  ],
};

// GET /api/spotify/playlists?mood=happy|neutral|stressed
router.get("/playlists", (req: Request, res: Response): void => {
  const mood = (req.query.mood as string) || "neutral";
  const playlists = moodPlaylists[mood] || moodPlaylists["neutral"];
  res.json({ success: true, playlists, mood });
});

export default router;
