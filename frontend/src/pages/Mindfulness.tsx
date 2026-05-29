import { useState, useEffect, useRef, type MutableRefObject } from "react";
import type { MoodType, MoodData, SpotifyPlaylist } from "../types";

const API_URL = import.meta.env.VITE_API_URL;

function Mindfulness() {
  const [time, setTime] = useState<string>("00:00");
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const remainingTimeRef: MutableRefObject<number> = useRef(0);

  const [affirmation, setAffirmation] = useState<string>("");
  const [slideOut, setSlideOut] = useState<boolean>(false);

  const [mood, setMood] = useState<MoodType | "">("");
  const [moodData, setMoodData] = useState<MoodData>({ happy: 0, neutral: 0, stressed: 0 });
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const [spotifyPlaylists, setSpotifyPlaylists] = useState<SpotifyPlaylist[]>([]);
  const [currentMusicMood, setCurrentMusicMood] = useState<string>("");

  const affirmations: string[] = [
    "Every rep brings you closer to your best self. 💪",
    "Your body can do it. It's your mind you need to convince.",
    "The pain you feel today is the strength you'll feel tomorrow.",
    "Champions are made in moments no one sees.",
    "Push through the wall — your best set is always the next one.",
    "Discipline beats motivation every single time.",
    "You didn't come this far to only come this far.",
    "One more rep. One more step. One more reason to be proud.",
    "Your only competition is who you were yesterday.",
    "Rest if you must, but never quit.",
  ];

  // Derive dominant mood from moodData — defaults to neutral if no data
  const getDominantMood = (data: MoodData): MoodType => {
    if (data.happy === 0 && data.neutral === 0 && data.stressed === 0) return "neutral";
    if (data.happy >= data.neutral && data.happy >= data.stressed) return "happy";
    if (data.stressed > data.happy && data.stressed >= data.neutral) return "stressed";
    return "neutral";
  };

  useEffect(() => {
    setAffirmation(affirmations[Math.floor(Math.random() * affirmations.length)]);
    const saved = loadMoodData();
    setMoodData(saved);
    const dominant = getDominantMood(saved);
    // Always show music on load - use dominant mood or neutral as default
    fetchMoodPlaylists(dominant);
    setCurrentMusicMood(dominant);
  }, []);

  useEffect(() => {
    drawChart();
  }, [moodData]);

  // When mood is clicked, update music immediately
  useEffect(() => {
    if (mood) {
      fetchMoodPlaylists(mood as MoodType);
      setCurrentMusicMood(mood);
    }
  }, [mood]);

  const fetchMoodPlaylists = (m: MoodType): void => {
    // Use curated playlists directly — no Spotify API needed, no premium required
    setSpotifyPlaylists(getFallback(m));
  };

  const getFallback = (m: MoodType): SpotifyPlaylist[] => ({
    happy: [
      { id:"h1", name:"Happy Hits 😊", description:"Feel-good bangers to boost your energy", imageUrl:"😊", externalUrl:"https://open.spotify.com/search/happy%20upbeat%20workout", trackCount:50 },
      { id:"h2", name:"Good Vibes 🎉", description:"Dance-worthy workout anthems", imageUrl:"🎉", externalUrl:"https://open.spotify.com/search/good%20vibes%20upbeat%20fitness", trackCount:40 },
      { id:"h3", name:"Morning Energy ☀️", description:"Start your day crushing goals", imageUrl:"☀️", externalUrl:"https://open.spotify.com/search/morning%20energy%20happy", trackCount:35 },
      { id:"h4", name:"Feel Good Cardio 💃", description:"High-tempo tracks for max energy", imageUrl:"💃", externalUrl:"https://open.spotify.com/search/feel%20good%20cardio%20music", trackCount:45 },
    ],
    neutral: [
      { id:"n1", name:"Focus Flow 🎧", description:"Steady beats to keep you locked in", imageUrl:"🎧", externalUrl:"https://open.spotify.com/search/focus%20flow%20workout", trackCount:45 },
      { id:"n2", name:"Gym Classics 🏋️", description:"Timeless workout anthems", imageUrl:"🏋️", externalUrl:"https://open.spotify.com/search/gym%20classic%20workout%20music", trackCount:60 },
      { id:"n3", name:"Power Training 💥", description:"Build strength with these beats", imageUrl:"💥", externalUrl:"https://open.spotify.com/search/power%20training%20music", trackCount:55 },
      { id:"n4", name:"Steady Cardio 🏃", description:"Consistent tempo for endurance", imageUrl:"🏃", externalUrl:"https://open.spotify.com/search/steady%20cardio%20music", trackCount:38 },
    ],
    stressed: [
      { id:"s1", name:"Stress Crusher 😤", description:"Channel your rage into power", imageUrl:"😤", externalUrl:"https://open.spotify.com/search/stress%20relief%20intense%20workout", trackCount:40 },
      { id:"s2", name:"Release & Recover 🌊", description:"Let the music carry the weight", imageUrl:"🌊", externalUrl:"https://open.spotify.com/search/release%20tension%20workout", trackCount:30 },
      { id:"s3", name:"Rage Mode 🔥", description:"Turn stress into raw strength", imageUrl:"🔥", externalUrl:"https://open.spotify.com/search/intense%20rage%20workout%20metal", trackCount:48 },
      { id:"s4", name:"Calm & Grind 🧘", description:"Find your center, then dominate", imageUrl:"🧘", externalUrl:"https://open.spotify.com/search/calm%20focused%20workout", trackCount:35 },
    ],
  }[m] || []);

  const [timerComplete, setTimerComplete] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [totalSecs, setTotalSecs] = useState(0);
  const soundPlayedRef = useRef(false);

  // Bell sound using Web Audio API (no file needed, works in all browsers)
  const playBell = (): void => {
    if (soundPlayedRef.current) return;
    soundPlayedRef.current = true;
    try {
      const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
      const playNote = (freq: number, start: number, dur: number, gain: number) => {
        const osc  = ctx.createOscillator();
        const vol  = ctx.createGain();
        const now  = ctx.currentTime + start;
        osc.type   = "sine";
        osc.frequency.setValueAtTime(freq, now);
        osc.frequency.exponentialRampToValueAtTime(freq * 0.5, now + dur);
        vol.gain.setValueAtTime(gain, now);
        vol.gain.exponentialRampToValueAtTime(0.001, now + dur);
        osc.connect(vol); vol.connect(ctx.destination);
        osc.start(now); osc.stop(now + dur);
      };
      // Three soft gong strikes over 8 seconds
      const strikes = [[528,0,6,0.6],[396,2.5,5,0.4],[440,5.5,5,0.3]];
      strikes.forEach(([f,s,d,g]) => playNote(f,s,d,g));
    } catch(e) { console.warn("Audio:", e); }
  };

  const startTimer = (minutes: number): void => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    const secs = minutes * 60;
    remainingTimeRef.current = secs;
    setTotalSecs(secs);
    setIsRunning(true);
    setIsPaused(false);
    setTimerComplete(false);
    soundPlayedRef.current = false;
    updateDisplay();
    intervalRef.current = setInterval(() => {
      remainingTimeRef.current--;
      updateDisplay();
      if (remainingTimeRef.current <= 0) {
        clearInterval(intervalRef.current!);
        setIsRunning(false);
        setTimerComplete(true);
        playBell();
      }
    }, 1000);
  };

  const pauseResumeTimer = (): void => {
    if (!isRunning && !isPaused) return;
    if (isPaused) {
      // Resume
      setIsPaused(false); setIsRunning(true);
      intervalRef.current = setInterval(() => {
        remainingTimeRef.current--;
        updateDisplay();
        if (remainingTimeRef.current <= 0) {
          clearInterval(intervalRef.current!);
          setIsRunning(false);
          setTimerComplete(true);
          playBell();
        }
      }, 1000);
    } else {
      // Pause
      if (intervalRef.current) clearInterval(intervalRef.current);
      setIsRunning(false); setIsPaused(true);
    }
  };

  const resetTimer = (): void => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    remainingTimeRef.current = 0;
    setIsRunning(false); setIsPaused(false);
    setTimerComplete(false);
    soundPlayedRef.current = false;
    setTotalSecs(0);
    setTime("00:00");
  };

  const updateDisplay = (): void => {
    const mins = Math.floor(remainingTimeRef.current / 60);
    const secs = remainingTimeRef.current % 60;
    setTime(`${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`);
  };

  const progressPct = totalSecs > 0 ? Math.max(0, ((totalSecs - remainingTimeRef.current) / totalSecs) * 100) : 0;

  const shuffleAffirmation = (): void => {
    setSlideOut(true);
    setTimeout(() => {
      setAffirmation(affirmations[Math.floor(Math.random() * affirmations.length)]);
      setSlideOut(false);
    }, 250);
  };

  const loadMoodData = (): MoodData => {
    try {
      return JSON.parse(localStorage.getItem("ft_moodData") || '{"happy":0,"neutral":0,"stressed":0}') as MoodData;
    } catch {
      return { happy: 0, neutral: 0, stressed: 0 };
    }
  };

  const handleMoodClick = (type: MoodType): void => {
    const newData: MoodData = { ...moodData, [type]: moodData[type] + 1 };
    setMoodData(newData);
    setMood(type);
    localStorage.setItem("ft_moodData", JSON.stringify(newData));
  };

  const resetMoodData = (): void => {
    const reset: MoodData = { happy: 0, neutral: 0, stressed: 0 };
    setMoodData(reset);
    localStorage.setItem("ft_moodData", JSON.stringify(reset));
    setMood("");
    fetchMoodPlaylists("neutral");
    setCurrentMusicMood("neutral");
  };

  const drawChart = (): void => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const cx = canvas.width / 2, cy = canvas.height / 2, r = 90;
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    const total = moodData.happy + moodData.neutral + moodData.stressed;
    if (total === 0) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 2*Math.PI);
      ctx.fillStyle = "rgba(255,255,255,0.04)"; ctx.fill();
      ctx.beginPath(); ctx.arc(cx, cy, 50, 0, 2*Math.PI);
      ctx.fillStyle = "#111827"; ctx.fill();
      ctx.fillStyle = "var(--text-muted)";
      ctx.font = "13px Inter, sans-serif";
      ctx.textAlign = "center"; ctx.fillText("No Data", cx, cy+5);
      return;
    }

    let start = -Math.PI / 2;
    const slices = [
      { v: moodData.happy,   c: "#30d158" },
      { v: moodData.neutral, c: "#ffd60a" },
      { v: moodData.stressed,c: "#ff453a" },
    ];
    slices.forEach(({ v, c }) => {
      if (v === 0) return;
      const angle = (v / total) * 2 * Math.PI;
      ctx.beginPath(); ctx.moveTo(cx, cy);
      ctx.arc(cx, cy, r, start, start + angle);
      ctx.closePath(); ctx.fillStyle = c; ctx.fill();
      start += angle;
    });

    // Inner hole
    ctx.beginPath(); ctx.arc(cx, cy, 50, 0, 2*Math.PI);
    ctx.fillStyle = "#111827"; ctx.fill();

    // Center label
    const dominant = getDominantMood(moodData);
    const icons: Record<MoodType, string> = { happy:"😊", neutral:"😐", stressed:"😣" };
    ctx.font = "22px sans-serif"; ctx.textAlign = "center";
    ctx.fillText(icons[dominant], cx, cy+8);
  };

  const pct = (v: number) => {
    const t = moodData.happy + moodData.neutral + moodData.stressed;
    return t > 0 ? Math.round((v/t)*100) : 0;
  };

  const moodColors: Record<MoodType, string> = { happy:"#30d158", neutral:"#ffd60a", stressed:"#ff453a" };
  const moodLabels: Record<MoodType, string> = { happy:"😊 Happy", neutral:"😐 Neutral", stressed:"😣 Stressed" };
  const musicMoodLabel: Record<string, string> = { happy:"happy", neutral:"neutral/focused", stressed:"stressed" };

  return (
    <div className="layout">
      <div className="page-header">
        <h1>MINDFULNESS</h1>
        <p>Rest. Reflect. Recharge. Come back stronger.</p>
      </div>

      <div className="mind-grid">
        {/* Timer */}
        <div className="dashboard-card" style={{ textAlign:"center" }}>
          <h3>Meditation Timer</h3>
          <div style={{
            fontFamily:"var(--font-display)", fontSize:72, letterSpacing:4,
            color: isRunning ? "var(--blue)" : "var(--text-primary)",
            animation: isRunning ? "timerPop 2s ease-in-out infinite" : "none",
            lineHeight:1, margin:"12px 0"
          }}>{time}</div>
          <div style={{
            width:100, height:100, margin:"16px auto",
            borderRadius:"50%",
            background: isRunning
              ? "radial-gradient(circle, rgba(10,132,255,0.3), rgba(50,216,224,0.1))"
              : "rgba(255,255,255,0.04)",
            border: isRunning ? "2px solid rgba(10,132,255,0.4)" : "2px solid var(--border)",
            animation: isRunning ? "breathe 5s ease-in-out infinite" : "none",
            transition:"all 0.5s ease",
            display:"flex", alignItems:"center", justifyContent:"center",
            fontSize:36
          }}>{isRunning ? "🧘" : "⏱️"}</div>
          <div style={{ display:"flex", gap:8, justifyContent:"center", flexWrap:"wrap", marginBottom:12 }}>
            {([5,10,15] as const).map(min => (
              <button key={min} className="primary-btn" onClick={() => startTimer(min)}
                style={{ padding:"10px 18px", fontSize:13 }}>
                {min} Min
              </button>
            ))}
          </div>
          <button className="secondary-btn" onClick={resetTimer}>Reset</button>
        </div>

        {/* Daily Affirmation */}
        <div className="dashboard-card">
          <h3>Athlete's Mindset</h3>
          <div style={{
            opacity: slideOut ? 0 : 1,
            transform: slideOut ? "translateX(-20px)" : "translateX(0)",
            transition: "all 0.25s ease",
          }}>
            <div className="affirmation-box">"{affirmation}"</div>
          </div>
          <button className="primary-btn" onClick={shuffleAffirmation}>
            🎲 Next Quote
          </button>
          <p style={{ marginTop:12, fontSize:12, color:"var(--text-muted)", fontStyle:"italic" }}>
            Read it. Feel it. Believe it. Now go train.
          </p>
        </div>

        {/* Mood Analytics - Full Width */}
        <div className="dashboard-card" style={{ gridColumn:"1 / -1" }}>
          <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:24 }}>
            <div>
              <h3 style={{ margin:0 }}>😌 Mood Analytics</h3>
              <p style={{ fontSize:12, color:"var(--text-muted)", marginTop:4, fontStyle:"normal" }}>Track your emotional wellbeing over time</p>
            </div>
            <button onClick={resetMoodData} style={{ padding:"6px 14px", borderRadius:8, border:"1px solid var(--border)", background:"transparent", color:"var(--text-muted)", cursor:"pointer", fontSize:12, fontFamily:"var(--font-body)" }}>
              🔄 Reset
            </button>
          </div>

          {/* Big mood selector cards */}
          <div style={{ display:"grid", gridTemplateColumns:"repeat(3,1fr)", gap:14, marginBottom:28 }}>
            {(["happy","neutral","stressed"] as MoodType[]).map(m => {
              const mIcons: Record<MoodType,string> = {happy:"😊",neutral:"😐",stressed:"😣"};
              const mLabels: Record<MoodType,string> = {happy:"Happy",neutral:"Neutral",stressed:"Stressed"};
              const isActive = mood === m;
              return (
                <button key={m} onClick={() => handleMoodClick(m)} style={{
                  padding:"22px 16px", borderRadius:16, cursor:"pointer",
                  border:`2px solid ${isActive ? moodColors[m] : "var(--border)"}`,
                  background: isActive ? `${moodColors[m]}15` : "rgba(255,255,255,0.02)",
                  fontFamily:"var(--font-body)", display:"flex", flexDirection:"column",
                  alignItems:"center", gap:8, transition:"all 0.25s ease", position:"relative",
                  boxShadow: isActive ? `0 6px 24px ${moodColors[m]}25` : "none",
                }}>
                  <span style={{ fontSize:40 }}>{mIcons[m]}</span>
                  <span style={{ fontSize:15, fontWeight:700, color: isActive ? moodColors[m] : "var(--text-secondary)" }}>{mLabels[m]}</span>
                  <span style={{ fontSize:22, fontWeight:800, fontFamily:"var(--font-display)", color:moodColors[m] }}>{moodData[m]}</span>
                  <span style={{ fontSize:11, color:"var(--text-muted)" }}>entries</span>
                  {isActive && (
                    <div style={{ position:"absolute", top:10, right:12, fontSize:10, fontWeight:700, color:moodColors[m], background:`${moodColors[m]}20`, padding:"2px 8px", borderRadius:99 }}>
                      ✓ TODAY
                    </div>
                  )}
                </button>
              );
            })}
          </div>

          {/* Chart + breakdown bars */}
          <div style={{ display:"grid", gridTemplateColumns:"auto 1fr", gap:32, alignItems:"center" }}>
            <div style={{ display:"flex", flexDirection:"column", alignItems:"center" }}>
              <canvas ref={canvasRef} width={180} height={180} style={{ display:"block" }}/>
              <div style={{ fontSize:11, color:"var(--text-muted)", marginTop:8, textAlign:"center" }}>
                {moodData.happy+moodData.neutral+moodData.stressed === 0
                  ? "Log your mood to see chart"
                  : `${moodData.happy+moodData.neutral+moodData.stressed} total entries`}
              </div>
            </div>
            <div style={{ display:"flex", flexDirection:"column", gap:18 }}>
              <div style={{ fontSize:11, color:"var(--text-muted)", textTransform:"uppercase", letterSpacing:1, fontWeight:700 }}>Breakdown</div>
              {(["happy","neutral","stressed"] as MoodType[]).map(m => {
                const mIcons: Record<MoodType,string> = {happy:"😊",neutral:"😐",stressed:"😣"};
                return (
                  <div key={m}>
                    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:7 }}>
                      <span style={{ fontSize:13, color:"var(--text-secondary)", display:"flex", alignItems:"center", gap:8 }}>
                        <span>{mIcons[m]}</span>
                        <span style={{ fontWeight:600, textTransform:"capitalize" }}>{m}</span>
                        <span style={{ fontSize:11, color:"var(--text-muted)" }}>({moodData[m]})</span>
                      </span>
                      <span style={{ fontSize:16, fontWeight:800, fontFamily:"var(--font-display)", color:moodColors[m] }}>
                        {pct(moodData[m])}%
                      </span>
                    </div>
                    <div style={{ height:10, background:"rgba(255,255,255,0.05)", borderRadius:99, overflow:"hidden" }}>
                      <div style={{
                        height:"100%", borderRadius:99,
                        background:`linear-gradient(90deg,${moodColors[m]},${moodColors[m]}aa)`,
                        width:`${pct(moodData[m])}%`,
                        transition:"width 0.8s cubic-bezier(0.4,0,0.2,1)",
                        boxShadow:`0 0 8px ${moodColors[m]}50`,
                      }}/>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

                {/* Music Recommendations - Always Visible, Mood-Based */}
        <div className="dashboard-card" style={{ gridColumn:"1 / -1" }}>
          <div style={{ display:"flex", alignItems:"center", gap:14, marginBottom:20 }}>
            <div style={{
              width:44, height:44, background:"#1DB954",
              borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center",
              fontSize:22, boxShadow:"0 0 16px rgba(29,185,84,0.4)"
            }}>🎵</div>
            <div>
              <h3 style={{ margin:0, fontSize:16, fontWeight:700, color:"var(--text-primary)", textTransform:"none", letterSpacing:0 }}>
                Music for Your Mood
              </h3>
              <p style={{ margin:"3px 0 0", fontSize:12, color:"var(--text-secondary)" }}>
                {currentMusicMood
                  ? `🎯 Curated for your ${musicMoodLabel[currentMusicMood] || currentMusicMood} mood — click any to search on Spotify`
                  : "Showing recommended tracks — click a mood above to update"}
              </p>
            </div>
            <span className="tag tag-green" style={{ marginLeft:"auto" }}>
              🎧 No Premium Needed
            </span>
          </div>

          {spotifyPlaylists.length > 0 ? (
            <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill, minmax(200px, 1fr))", gap:14 }}>
              {spotifyPlaylists.map(p => (
                <a
                  key={p.id}
                  href={p.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="spotify-card"
                >
                  <div style={{ fontSize:40, textAlign:"center", marginBottom:12 }}>
                    {typeof p.imageUrl === "string" && p.imageUrl.length <= 4 ? p.imageUrl : "🎵"}
                  </div>
                  <div style={{ fontWeight:700, fontSize:14, color:"var(--text-primary)", marginBottom:4 }}>{p.name}</div>
                  <div style={{ fontSize:12, color:"var(--text-secondary)", marginBottom:10, lineHeight:1.5 }}>{p.description}</div>
                  <div style={{ fontSize:11, color:"#1DB954", fontWeight:700, display:"flex", alignItems:"center", gap:4 }}>
                    <span>▶</span> Open in Spotify
                  </div>
                </a>
              ))}
            </div>
          ) : (
            <div className="empty-state">
              <span className="emoji">🎵</span>
              <p>Loading music recommendations...</p>
            </div>
          )}
        </div>
      </div>

      <style>{`
        @keyframes breathe { 0%,100%{transform:scale(1)} 50%{transform:scale(1.15)} }
        @keyframes timerPop { 0%,100%{opacity:1} 50%{opacity:0.7} }
      `}</style>
    </div>
  );
}

export default Mindfulness;
