import React, { useState, useEffect, useRef, useCallback } from "react";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../hooks/useSocket";

interface FeedItem {
  id: string;
  userId: string;
  userName: string;
  avatar: string;
  type: "workout" | "nutrition" | "milestone" | "challenge" | "streak";
  text: string;
  emoji: string;
  time: string;
  timestamp: number;
  reactions: Record<string, string[]>;
  comments: Array<{
    id: string;
    userId: string;
    userName: string;
    text: string;
    time: string;
  }>;
}
interface Friend {
  id: string;
  name: string;
  email: string;
  workouts: number;
  calories: number;
  streak: number;
  lastActive: string;
}
interface Challenge {
  id: string;
  title: string;
  desc: string;
  emoji: string;
  target: number;
  metric: string;
  endDate: string;
  participants: Record<string, number>;
  createdBy: string;
  targetFriends: string[];
}

const EMOJIS = ["💪", "🔥", "👏", "❤️", "🚀", "😮", "🏆", "⚡"];
const AVATAR_COLORS = [
  "#3ddc84",
  "#818cf8",
  "#f59e0b",
  "#ef4444",
  "#00d4c8",
  "#f97316",
];

// Normalise a raw feed item so reactions/comments are always defined
function normItem(raw: any): FeedItem {
  return {
    id: raw.id || String(Date.now()),
    userId: raw.userId || "unknown",
    userName: raw.userName || "Someone",
    avatar: raw.avatar || raw.userName || "U",
    type: raw.type || "workout",
    text: raw.text || "",
    emoji: raw.emoji || "💪",
    time: raw.time || "",
    timestamp: raw.timestamp || 0,
    reactions:
      raw.reactions && typeof raw.reactions === "object" ? raw.reactions : {},
    comments: Array.isArray(raw.comments) ? raw.comments : [],
  };
}

function Avatar({ name, size = 40 }: { name: string; size?: number }) {
  const safeName = name || "U";
  const color = AVATAR_COLORS[safeName.charCodeAt(0) % AVATAR_COLORS.length];
  return (
    <div
      style={{
        width: size,
        height: size,
        borderRadius: "50%",
        background: `linear-gradient(135deg,${color},${color}88)`,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        fontWeight: 800,
        fontSize: size * 0.4,
        color: "#080c10",
        flexShrink: 0,
      }}
    >
      {safeName[0].toUpperCase()}
    </div>
  );
}

export default function Social() {
  const { user } = useAuth() as any;
  const { socket, connected } = useSocket();

  // Raw storage — we normalise on read
  const [rawFeed, setRawFeed] = useLocalStorage<any[]>(
    `ft_feed_${user?._id}`,
    [],
  );
  const [friends, setFriends] = useLocalStorage<Friend[]>(
    `ft_friends_${user?._id}`,
    [],
  );
  const [challenges, setChallenges] = useLocalStorage<Challenge[]>(
    `ft_challenges_${user?._id}`,
    [],
  );

  // Always normalised feed derived from raw
  const feed: FeedItem[] = rawFeed.map(normItem);

  const [activeTab, setActiveTab] = useState<"friends" | "challenges" | "feed">(
    "friends",
  );
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteMsg, setInviteMsg] = useState<{
    text: string;
    ok: boolean;
  } | null>(null);
  const [commentInputs, setCommentInputs] = useState<Record<string, string>>(
    {},
  );
  const [expandedComments, setExpandedComments] = useState<Set<string>>(
    new Set(),
  );
  const [typing, setTyping] = useState<string[]>([]);
  const [newChallenge, setNewChallenge] = useState({
    title: "",
    desc: "",
    emoji: "🏆",
    target: 10,
    metric: "workouts",
    days: 7,
    targetFriends: [] as string[],
  });
  const [celebration, setCelebration] = useState<{
    name: string;
    emoji: string;
  } | null>(null);
  const [showNewChallenge, setShowNewChallenge] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const friendsRef = useRef(friends);
  useEffect(() => {
    friendsRef.current = friends;
  }, [friends]);
  const challengesRef = useRef(challenges);
  useEffect(() => {
    challengesRef.current = challenges;
  }, [challenges]);

  // Helper that writes back normalised items
  const setFeed = useCallback(
    (updater: FeedItem[] | ((prev: FeedItem[]) => FeedItem[])) => {
      setRawFeed((prev) => {
        const normed = prev.map(normItem);
        return typeof updater === "function" ? updater(normed) : updater;
      });
    },
    [setRawFeed],
  );

  // Real-time socket events — re-registers on every socket reconnect
  useEffect(() => {
    if (!socket) return;

    const onWorkout = (data: { userId: string; workout: any }) => {
      const friend = friendsRef.current.find((f) => f.id === data.userId);
      if (!friend) return;
      const item: FeedItem = {
        id: Date.now().toString(),
        userId: data.userId,
        userName: friend.name,
        avatar: friend.name,
        type: "workout",
        text: `${friend.name} crushed a ${data.workout?.duration || 30}-min ${data.workout?.type || "workout"} session! 🔥`,
        emoji: "💪",
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
        }),
        timestamp: Date.now(),
        reactions: {},
        comments: [],
      };
      setFeed((prev) => [item, ...prev.slice(0, 99)]);
      setFriends((prev) =>
        prev.map((f) =>
          f.id === data.userId
            ? { ...f, workouts: (f.workouts || 0) + 1, lastActive: "Just now" }
            : f,
        ),
      );
    };

    // Friend pushed a new challenge — add it and auto-join its room
    const onChallengeReceived = (data: { from: string; challenge: any }) => {
      const ch = data.challenge as Challenge;
      if (!ch?.id) return;
      setChallenges((prev) => {
        if (prev.find((c) => c.id === ch.id)) return prev;
        // Auto-join the socket room so we get future progress events
        socket.emit("challenge:join", ch.id);
        return [ch, ...prev];
      });
    };

    // Another participant logged progress
    // FIX: also check if THEIR new value crosses the target → trigger celebration for US
    const onChallengeUpdate = (data: {
      userId: string;
      challengeId: string;
      value: number;
      metric: string;
    }) => {
      setChallenges((prev) => {
        const updated = prev.map((c) => {
          if (c.id !== data.challengeId) return c;
          const prevVal = c.participants[data.userId] ?? 0;
          const newParticipants = {
            ...c.participants,
            [data.userId]: data.value,
          };
          // If the OTHER person just completed the challenge, show celebration for us too
          if (data.value >= c.target && prevVal < c.target) {
            const nm =
              friendsRef.current.find((f) => f.id === data.userId)?.name ||
              "A friend";
            // Small delay so state updates first
            setTimeout(
              () => setCelebration({ name: c.title, emoji: c.emoji }),
              200,
            );
            setTimeout(() => setCelebration(null), 6000);
          }
          return { ...c, participants: newParticipants };
        });
        return updated;
      });
    };

    // Mutual friend sync — when someone adds us, we auto-add them back
    const onFriendNew = (data: { from: string; profile: any }) => {
      const p = data.profile;
      if (!p?.id) return;
      setFriends((prev) => {
        if (prev.find((f) => f.id === p.id || f.email === p.email)) return prev;
        return [
          ...prev,
          {
            id: p.id,
            name: p.name || p.email?.split("@")[0] || "Friend",
            email: p.email || "",
            workouts: 0,
            calories: 0,
            streak: 0,
            lastActive: "Just now",
          },
        ];
      });
    };

    const onTyping = (data: { userId: string; userName: string }) => {
      setTyping((prev) => [
        ...prev.filter((n) => n !== data.userName),
        data.userName,
      ]);
      setTimeout(
        () => setTyping((prev) => prev.filter((n) => n !== data.userName)),
        3000,
      );
    };

    socket.on("friend:workout", onWorkout);
    socket.on("challenge:received", onChallengeReceived);
    socket.on("challenge:update", onChallengeUpdate);
    socket.on("friend:new", onFriendNew);
    socket.on("friend:typing", onTyping);

    // FIX: Re-join ALL existing challenge rooms whenever socket (re)connects
    // This ensures after a disconnect/reconnect the user is back in all rooms
    challengesRef.current.forEach((ch) => {
      socket.emit("challenge:join", ch.id);
    });

    return () => {
      socket.off("friend:workout", onWorkout);
      socket.off("challenge:received", onChallengeReceived);
      socket.off("challenge:update", onChallengeUpdate);
      socket.off("friend:new", onFriendNew);
      socket.off("friend:typing", onTyping);
    };
    // FIX: Add 'connected' so this re-runs on reconnect, re-registering handlers + re-joining rooms
  }, [socket, connected]);

  // Seed own activity  // Seed own activity into feed once
  useEffect(() => {
    const ws = JSON.parse(localStorage.getItem("ft_workouts") || "[]") as any[];
    if (!ws.length) return;
    const exists = rawFeed.find(
      (f) => f.userId === user?._id && f.type === "workout",
    );
    if (!exists && ws[0]) {
      const w = ws[0];
      setFeed((prev) => [
        {
          id: `own_${Date.now()}`,
          userId: user?._id || "me",
          userName: user?.name || "You",
          avatar: user?.name || "Y",
          type: "workout" as const,
          text: `You completed a ${w.duration}-min ${w.type} session 🏋️`,
          emoji: "🏋️",
          time: "Today",
          timestamp: Date.now() - 1000,
          reactions: {},
          comments: [],
        },
        ...prev.slice(0, 99),
      ]);
    }
  }, []);

  const addFriend = async () => {
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !email.includes("@")) {
      setInviteMsg({ text: "Enter a valid email address", ok: false });
      return;
    }
    if (friends.find((f) => f.email === email)) {
      setInviteMsg({ text: "Already in your friends list", ok: false });
      return;
    }

    const VITE_API =
      import.meta.env.VITE_API_URL;
    let realId = `friend_${Date.now()}`;
    let realName = email.split("@")[0];
    let lookupOk = false;

    try {
      const r = await fetch(
        `${VITE_API}/auth/lookup?email=${encodeURIComponent(email)}`,
        {
          headers: {
            Authorization: `Bearer ${localStorage.getItem("ft_token") || ""}`,
          },
        },
      );
      const data = await r.json();
      if (data.success && data.user?._id) {
        realId = data.user._id;
        realName = data.user.name || realName;
        lookupOk = true;
      }
    } catch {
      /* network error — proceed with temp id */
    }

    const newFriend: Friend = {
      id: realId,
      name: realName,
      email,
      workouts: 0,
      calories: 0,
      streak: 0,
      lastActive: "Never",
    };
    setFriends((prev) => [...prev, newFriend]);
    setInviteEmail("");
    setInviteMsg({
      text: `✓ ${realName} added! They'll see you in their list too.`,
      ok: true,
    });
    setTimeout(() => setInviteMsg(null), 4000);

    // FIX: Only emit mutual-add socket event when we have a real DB user ID
    // (temp IDs like "friend_123" can't be routed to a socket room)
    if (lookupOk && socket) {
      const myProfile = (() => {
        try {
          const k = Object.keys(localStorage).find((k) =>
            k.startsWith("ft_profile_"),
          );
          return k ? JSON.parse(localStorage.getItem(k) || "{}") : {};
        } catch {
          return {};
        }
      })();
      socket.emit("friend:added", {
        friendId: realId,
        myProfile: {
          id: user?._id || "me",
          name: user?.name || "You",
          email: user?.email || "",
          ...myProfile,
        },
      });
    }
  };

  const react = (feedId: string, emoji: string) => {
    setFeed((prev) =>
      prev.map((item) => {
        if (item.id !== feedId) return item;
        const r = { ...item.reactions };
        const uid = user?._id || "me";
        if (!r[emoji]) r[emoji] = [];
        const idx = r[emoji].indexOf(uid);
        if (idx >= 0) r[emoji].splice(idx, 1);
        else r[emoji].push(uid);
        if (!r[emoji].length) delete r[emoji];
        return { ...item, reactions: r };
      }),
    );
  };

  const addComment = (feedId: string) => {
    const text = (commentInputs[feedId] || "").trim();
    if (!text) return;
    const comment = {
      id: Date.now().toString(),
      userId: user?._id || "me",
      userName: user?.name || "You",
      text,
      time: new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      }),
    };
    setFeed((prev) =>
      prev.map((item) =>
        item.id === feedId
          ? { ...item, comments: [...item.comments, comment] }
          : item,
      ),
    );
    setCommentInputs((prev) => ({ ...prev, [feedId]: "" }));
  };

  const [challengeCreated, setChallengeCreated] = React.useState(false);

  const createChallenge = () => {
    if (!newChallenge.title.trim()) return;
    const end = new Date();
    end.setDate(end.getDate() + newChallenge.days);
    const targeted =
      newChallenge.targetFriends.length > 0 ? newChallenge.targetFriends : [];
    const initParticipants: Record<string, number> = { [user?._id || "me"]: 0 };
    targeted.forEach((fid) => {
      initParticipants[fid] = 0;
    });
    const ch: Challenge = {
      id: `ch_${Date.now()}`,
      title: newChallenge.title,
      desc: newChallenge.desc,
      emoji: newChallenge.emoji,
      target: newChallenge.target,
      metric: newChallenge.metric,
      endDate: end.toISOString().split("T")[0],
      participants: initParticipants,
      createdBy: user?.name || "You",
      targetFriends: targeted,
    };
    setChallenges((prev) => [ch, ...prev]);
    // Join own challenge room
    socket?.emit("challenge:join", ch.id);
    // Push challenge to targeted friends' personal rooms (works even if they are offline)
    if (targeted.length > 0) {
      socket?.emit("challenge:created", { challenge: ch, friendIds: targeted });
    }
    // Also push to ALL friends (not just targeted) so anyone can join
    // Non-targeted friends won't be pre-added as participants but can join
    const allFriendIds = friendsRef.current
      .map((f) => f.id)
      .filter((id) => !targeted.includes(id));
    if (allFriendIds.length > 0) {
      socket?.emit("challenge:created", {
        challenge: { ...ch, participants: {} },
        friendIds: allFriendIds,
      });
    }
    setShowNewChallenge(false);
    setChallengeCreated(true);
    setTimeout(() => setChallengeCreated(false), 3000);
    setNewChallenge({
      title: "",
      desc: "",
      emoji: "🏆",
      target: 10,
      metric: "workouts",
      days: 7,
      targetFriends: [],
    });
  };

  const joinChallenge = (ch: Challenge) => {
    if (ch.participants[user?._id || "me"] !== undefined) return;
    setChallenges((prev) =>
      prev.map((c) =>
        c.id === ch.id
          ? {
              ...c,
              participants: { ...c.participants, [user?._id || "me"]: 0 },
            }
          : c,
      ),
    );
    socket?.emit("challenge:join", ch.id);
  };

  const updateProgress = (ch: Challenge, val: number) => {
    const myId = user?._id || "me";
    const prevVal = ch.participants[myId] ?? 0;
    setChallenges((prev) =>
      prev.map((c) =>
        c.id === ch.id
          ? { ...c, participants: { ...c.participants, [myId]: val } }
          : c,
      ),
    );
    // FIX: send participantIds so server can also push to their personal rooms
    // (handles the case where a friend is not currently in the challenge socket room)
    const participantIds = Object.keys(ch.participants).filter(
      (id) => id !== myId,
    );
    socket?.emit("challenge:progress", {
      challengeId: ch.id,
      value: val,
      metric: ch.metric,
      participantIds, // ← NEW: server uses these as fallback
    });
    // Check my own completion
    if (val >= ch.target && prevVal < ch.target) {
      setCelebration({ name: ch.title, emoji: ch.emoji });
      playFirecracker();
      setTimeout(() => setCelebration(null), 6000);
    }
  };

  const TABS = [
    { key: "friends", label: "🤝 Friends" },
    { key: "challenges", label: "🏆 Challenges" },
  ] as const;

  // Confetti particle helper
  const CONFETTI = [
    "🎉",
    "🏆",
    "🥇",
    "⭐",
    "💪",
    "🔥",
    "🎊",
    "🏅",
    "✨",
    "🌟",
    "🎖️",
    "👑",
  ];
  // Soft firecracker sound via Web Audio API (no file needed)
  const playFirecracker = () => {
    try {
      const ctx = new (
        window.AudioContext || (window as any).webkitAudioContext
      )();
      // 3 short, quiet crackle bursts
      const burst = (startTime: number) => {
        for (let i = 0; i < 6; i++) {
          const buf = ctx.createBuffer(
            1,
            ctx.sampleRate * 0.06,
            ctx.sampleRate,
          );
          const data = buf.getChannelData(0);
          for (let j = 0; j < data.length; j++) {
            data[j] =
              (Math.random() * 2 - 1) * Math.pow(1 - j / data.length, 3);
          }
          const src = ctx.createBufferSource();
          const gain = ctx.createGain();
          src.buffer = buf;
          gain.gain.setValueAtTime(
            0.06,
            ctx.currentTime + startTime + i * 0.07,
          );
          gain.gain.exponentialRampToValueAtTime(
            0.001,
            ctx.currentTime + startTime + i * 0.07 + 0.06,
          );
          src.connect(gain);
          gain.connect(ctx.destination);
          src.start(ctx.currentTime + startTime + i * 0.07);
        }
      };
      burst(0);
      burst(0.5);
      burst(1.0);
    } catch (e) {
      console.warn("Audio:", e);
    }
  };

  const myWorkouts = JSON.parse(
    localStorage.getItem("ft_workouts") || "[]",
  ) as any[];
  const myCals = myWorkouts.reduce(
    (s: number, w: any) => s + (w.calories || 0),
    0,
  );
  const today2 = new Date();
  const weekStart = new Date(today2);
  weekStart.setDate(today2.getDate() - today2.getDay());
  const weekW = myWorkouts.filter(
    (w: any) => new Date(w.date) >= weekStart,
  ).length;
  const days2 = new Set(myWorkouts.map((w: any) => w.date));
  let myStreak = 0;
  const cur = new Date(today2);
  cur.setHours(0, 0, 0, 0);
  while (days2.has(cur.toISOString().split("T")[0])) {
    myStreak++;
    cur.setDate(cur.getDate() - 1);
  }

  const inSt = {
    padding: "10px 14px",
    background: "var(--bg-card-2)",
    border: "1px solid var(--border)",
    borderRadius: 10,
    color: "var(--text-primary)",
    fontFamily: "var(--font-body)",
    fontSize: 14,
    outline: "none",
    marginTop: 0,
    width: "100%",
  } as React.CSSProperties;

  return (
    <div className="layout">
      {/* ── Celebration Popup ── */}
      {celebration && (
        <div
          onClick={() => setCelebration(null)}
          style={{
            position: "fixed",
            inset: 0,
            zIndex: 9999,
            background: "rgba(0,0,0,0.85)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            flexDirection: "column",
            animation: "celebFadeIn 0.35s ease both",
          }}
        >
          {/* ── Firework particles ── */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              overflow: "hidden",
              pointerEvents: "none",
            }}
          >
            {Array.from({ length: 60 }).map((_, i) => {
              const angle = (i / 60) * 360;
              const dist = 120 + Math.random() * 200;
              const delay = Math.random() * 1.2;
              const size = 4 + Math.random() * 8;
              const colors = [
                "#3ddc84",
                "#fbbf24",
                "#818cf8",
                "#f97316",
                "#ef4444",
                "#00d4c8",
                "#e879f9",
                "#fff",
              ];
              const col = colors[i % colors.length];
              const tx = Math.cos((angle * Math.PI) / 180) * dist;
              const ty = Math.sin((angle * Math.PI) / 180) * dist;
              return (
                <div
                  key={i}
                  style={
                    {
                      position: "absolute",
                      top: "50%",
                      left: "50%",
                      width: size,
                      height: size,
                      borderRadius: "50%",
                      background: col,
                      boxShadow: `0 0 ${size * 2}px ${col}`,
                      animation: `fw${i % 4} ${0.8 + Math.random() * 0.8}s cubic-bezier(0.2,0.8,0.4,1) ${delay}s both`,
                      transform: `translate(-50%,-50%)`,
                      "--tx": `${tx}px`,
                      "--ty": `${ty}px`,
                    } as any
                  }
                />
              );
            })}
            {/* Sparkle stars */}
            {Array.from({ length: 20 }).map((_, i) => (
              <div
                key={`star${i}`}
                style={{
                  position: "absolute",
                  left: `${5 + Math.random() * 90}%`,
                  top: `${5 + Math.random() * 90}%`,
                  fontSize: `${12 + Math.floor(Math.random() * 18)}px`,
                  animation: `starTwinkle ${0.5 + Math.random()}s ease-in-out ${Math.random() * 2}s infinite alternate`,
                  opacity: 0,
                }}
              >
                {"✨🌟⭐💫"[i % 4]}
              </div>
            ))}
          </div>

          {/* ── Main card ── */}
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              position: "relative",
              zIndex: 2,
              background:
                "linear-gradient(145deg,#0a1628 0%,#0d2040 50%,#0a1628 100%)",
              border: "2px solid rgba(61,220,132,0.5)",
              borderRadius: 28,
              padding: "44px 52px",
              textAlign: "center",
              maxWidth: 460,
              width: "90%",
              boxShadow:
                "0 0 60px rgba(61,220,132,0.3),0 0 120px rgba(129,140,248,0.15),0 32px 80px rgba(0,0,0,0.8)",
              animation:
                "cardPop 0.5s cubic-bezier(0.34,1.56,0.64,1) 0.1s both",
            }}
          >
            {/* Glow ring */}
            <div
              style={{
                position: "absolute",
                inset: -3,
                borderRadius: 30,
                background:
                  "conic-gradient(from 0deg,#3ddc84,#818cf8,#fbbf24,#f97316,#3ddc84)",
                animation: "ringRotate 3s linear infinite",
                zIndex: -1,
                filter: "blur(2px)",
                opacity: 0.6,
              }}
            />
            <div
              style={{
                position: "absolute",
                inset: 2,
                borderRadius: 26,
                background: "linear-gradient(145deg,#0a1628,#0d2040)",
                zIndex: -1,
              }}
            />

            {/* Trophy bounce */}
            <div
              style={{
                fontSize: 80,
                animation:
                  "trophyBounce 0.7s cubic-bezier(0.34,1.7,0.64,1) 0.3s both",
                display: "inline-block",
              }}
            >
              {celebration.emoji}
            </div>

            {/* Score reveal — sports scorecard style */}
            <div
              style={{
                margin: "16px 0 8px",
                fontFamily: "var(--font-display)",
                fontSize: 13,
                fontWeight: 700,
                color: "rgba(61,220,132,0.7)",
                letterSpacing: 4,
                textTransform: "uppercase",
                animation: "revealSlide 0.5s ease 0.6s both",
              }}
            >
              🏆 Challenge Complete
            </div>
            <div
              style={{
                fontFamily: "var(--font-display)",
                fontSize: 30,
                fontWeight: 900,
                color: "#ffffff",
                letterSpacing: -1,
                marginBottom: 8,
                animation: "revealSlide 0.5s ease 0.75s both",
                textShadow: "0 0 30px rgba(61,220,132,0.5)",
              }}
            >
              {celebration.name}
            </div>

            {/* Animated score bar */}
            <div
              style={{
                width: "100%",
                height: 6,
                background: "rgba(255,255,255,0.08)",
                borderRadius: 99,
                margin: "16px 0 20px",
                overflow: "hidden",
              }}
            >
              <div
                style={{
                  height: "100%",
                  borderRadius: 99,
                  background: "linear-gradient(90deg,#3ddc84,#818cf8,#fbbf24)",
                  animation:
                    "scoreBar 1.5s cubic-bezier(0.4,0,0.2,1) 0.8s both",
                  width: "100%",
                }}
              />
            </div>

            {/* Emoji burst row — animated */}
            <div
              style={{
                display: "flex",
                gap: 6,
                justifyContent: "center",
                marginBottom: 20,
                animation: "revealSlide 0.4s ease 1.2s both",
                flexWrap: "wrap",
              }}
            >
              {["🎊", "🥇", "💪", "🔥", "⭐", "🎉", "🏆", "✨"].map((em, i) => (
                <span
                  key={i}
                  style={{
                    fontSize: 24,
                    display: "inline-block",
                    animation: `trophyBounce 0.5s cubic-bezier(0.34,1.7,0.64,1) ${1.1 + i * 0.07}s both`,
                  }}
                >
                  {em}
                </span>
              ))}
            </div>

            {/* Firecracker burst visual — pure CSS, no GIF */}
            <div
              style={{
                position: "relative",
                height: 48,
                marginBottom: 16,
                animation: "revealSlide 0.4s ease 1.25s both",
              }}
            >
              {Array.from({ length: 16 }).map((_, i) => {
                const angle = (i / 16) * 360;
                const r = 40;
                const x = 50 + Math.cos((angle * Math.PI) / 180) * r;
                const y = 50 + Math.sin((angle * Math.PI) / 180) * r;
                const cols = [
                  "#fbbf24",
                  "#3ddc84",
                  "#818cf8",
                  "#f97316",
                  "#ef4444",
                  "#00d4c8",
                  "#e879f9",
                  "#fff",
                ];
                return (
                  <div
                    key={i}
                    style={{
                      position: "absolute",
                      left: `${x}%`,
                      top: `${y}%`,
                      width: 6,
                      height: 6,
                      borderRadius: "50%",
                      background: cols[i % cols.length],
                      boxShadow: `0 0 8px ${cols[i % cols.length]}`,
                      animation: `sparkle${i % 2 === 0 ? "Out" : "In"} 0.6s ease ${1.3 + i * 0.04}s both`,
                      transform: "translate(-50%,-50%)",
                    }}
                  />
                );
              })}
              <div
                style={{
                  position: "absolute",
                  left: "50%",
                  top: "50%",
                  transform: "translate(-50%,-50%)",
                  fontSize: 22,
                  animation: "trophyBounce 0.5s ease 1.4s both",
                }}
              >
                💥
              </div>
            </div>

            <div
              style={{
                fontSize: 14,
                color: "rgba(255,255,255,0.6)",
                marginBottom: 28,
                animation: "revealSlide 0.4s ease 1.5s both",
              }}
            >
              You smashed it! 🔊 Tap anywhere to close.
            </div>

            <button
              onClick={() => setCelebration(null)}
              style={{
                padding: "13px 40px",
                borderRadius: 99,
                border: "none",
                background: "linear-gradient(135deg,#3ddc84,#00d4c8)",
                color: "#080c10",
                fontWeight: 800,
                fontSize: 15,
                cursor: "pointer",
                fontFamily: "var(--font-body)",
                boxShadow: "0 8px 24px rgba(61,220,132,0.4)",
                animation: "revealSlide 0.4s ease 1.4s both",
              }}
            >
              🎯 Keep Going!
            </button>
          </div>

          <style>{`
            @keyframes celebFadeIn  { from{opacity:0} to{opacity:1} }
            @keyframes cardPop      { from{opacity:0;transform:scale(0.6) translateY(40px)} to{opacity:1;transform:scale(1) translateY(0)} }
            @keyframes trophyBounce { from{opacity:0;transform:scale(0) rotate(-20deg)} to{opacity:1;transform:scale(1) rotate(0)} }
            @keyframes ringRotate   { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
            @keyframes revealSlide  { from{opacity:0;transform:translateY(20px)} to{opacity:1;transform:translateY(0)} }
            @keyframes scoreBar     { from{transform:scaleX(0);transform-origin:left} to{transform:scaleX(1);transform-origin:left} }
            @keyframes starTwinkle  { from{opacity:0;transform:scale(0.5)} to{opacity:1;transform:scale(1.2)} }
            @keyframes fw0          { 0%{opacity:1;transform:translate(-50%,-50%)} 100%{opacity:0;transform:translate(calc(-50% + var(--tx)),calc(-50% + var(--ty)))} }
            @keyframes fw1          { 0%{opacity:1;transform:translate(-50%,-50%) scale(1)} 100%{opacity:0;transform:translate(calc(-50% + var(--tx)),calc(-50% + var(--ty))) scale(0)} }
            @keyframes fw2          { 0%{opacity:1;transform:translate(-50%,-50%)} 60%{opacity:1} 100%{opacity:0;transform:translate(calc(-50% + var(--tx)),calc(-50% + var(--ty)))} }
            @keyframes fw3          { 0%{opacity:1;transform:translate(-50%,-50%) rotate(0deg)} 100%{opacity:0;transform:translate(calc(-50% + var(--tx)),calc(-50% + var(--ty))) rotate(360deg)} }
            @keyframes sparkleOut   { 0%{opacity:0;transform:translate(-50%,-50%) scale(0)} 60%{opacity:1} 100%{opacity:0;transform:translate(-50%,-50%) scale(2.5)} }
            @keyframes sparkleIn    { 0%{opacity:0;transform:translate(-50%,-50%) scale(2)} 100%{opacity:1;transform:translate(-50%,-50%) scale(1)} }
          `}</style>
        </div>
      )}
      <div className="page-header">
        <h1>👥 Social</h1>
        <p>
          Your fitness community — share wins, challenge friends, and stay
          motivated together.
        </p>
      </div>

      {/* Live indicator */}
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 20,
        }}
      >
        <div
          style={{
            width: 8,
            height: 8,
            borderRadius: "50%",
            background: connected ? "#3ddc84" : "#ef4444",
            boxShadow: connected ? "0 0 6px #3ddc84" : undefined,
          }}
        />
        <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
          {connected ? "Live — real-time updates active" : "Offline mode"}
        </span>
        {typing.length > 0 && (
          <span
            style={{
              fontSize: 12,
              color: "var(--text-muted)",
              fontStyle: "italic",
            }}
          >
            · {typing.join(", ")} typing…
          </span>
        )}
      </div>

      {/* Tabs */}
      <div
        style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}
      >
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setActiveTab(t.key)}
            style={{
              padding: "9px 20px",
              borderRadius: 99,
              border: "none",
              cursor: "pointer",
              fontSize: 13,
              fontWeight: 600,
              fontFamily: "var(--font-body)",
              transition: "var(--transition)",
              background:
                activeTab === t.key ? "var(--accent)" : "var(--bg-card)",
              color: activeTab === t.key ? "#080c10" : "var(--text-secondary)",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      
      {/* ── FRIENDS ── */}
      {activeTab === "friends" && (
        <div>
          <div className="dashboard-card" style={{ marginBottom: 20 }}>
            <h3 style={{ marginBottom: 6, color: "var(--text-primary)" }}>
              Add a Friend
            </h3>
            <p
              style={{
                fontSize: 13,
                color: "var(--text-secondary)",
                marginBottom: 16,
              }}
            >
              Enter their email to connect and see their workouts in your feed.
            </p>
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              <input
                ref={inputRef}
                value={inviteEmail}
                onChange={(e) => setInviteEmail(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addFriend()}
                placeholder="friend@email.com"
                autoComplete="email"
                style={{
                  ...inSt,
                  padding: "16px 20px",
                  fontSize: 16,
                  borderRadius: 14,
                  border: "2px solid var(--border)",
                  background: "#0f1720",
                  color: "#e6edf3",
                  caretColor: "#3ddc84",
                }}
                onFocus={(e) => {
                  e.target.style.borderColor = "#3ddc84";
                  e.target.style.background = "#111827";
                }}
                onBlur={(e) => {
                  e.target.style.borderColor = "var(--border)";
                  e.target.style.background = "#0f1720";
                }}
              />
              <button
                onClick={addFriend}
                className="primary-btn"
                style={{
                  margin: 0,
                  padding: 14,
                  fontSize: 15,
                  borderRadius: 12,
                }}
              >
                🤝 Add Friend
              </button>
            </div>
            {inviteMsg && (
              <div
                style={{
                  marginTop: 12,
                  padding: "10px 14px",
                  borderRadius: 10,
                  fontSize: 13,
                  fontWeight: 600,
                  background: inviteMsg.ok
                    ? "rgba(61,220,132,0.1)"
                    : "rgba(239,68,68,0.1)",
                  color: inviteMsg.ok ? "var(--accent)" : "#ef4444",
                  border: `1px solid ${inviteMsg.ok ? "rgba(61,220,132,0.25)" : "rgba(239,68,68,0.25)"}`,
                }}
              >
                {inviteMsg.text}
              </div>
            )}
          </div>
          {friends.length === 0 ? (
            <div
              className="dashboard-card"
              style={{ textAlign: "center", padding: "40px 20px" }}
            >
              <div style={{ fontSize: 40, marginBottom: 10 }}>🤝</div>
              <div style={{ fontSize: 15, color: "var(--text-secondary)" }}>
                No friends yet. Add someone by their email!
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {friends.map((f) => (
                <div
                  key={f.id}
                  className="dashboard-card"
                  style={{ display: "flex", alignItems: "center", gap: 14 }}
                >
                  <Avatar name={f.name || "U"} />
                  <div style={{ flex: 1 }}>
                    <div
                      style={{
                        fontWeight: 700,
                        fontSize: 15,
                        color: "var(--text-primary)",
                      }}
                    >
                      {f.name}
                    </div>
                    <div
                      style={{
                        fontSize: 12,
                        color: "var(--text-muted)",
                        marginTop: 2,
                      }}
                    >
                      {f.email}
                    </div>
                  </div>
                  <div style={{ display: "flex", gap: 16, fontSize: 12 }}>
                    <div style={{ textAlign: "center" }}>
                      <div
                        style={{
                          fontWeight: 700,
                          color: "#3ddc84",
                          fontSize: 16,
                        }}
                      >
                        {f.workouts}
                      </div>
                      <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                        Workouts
                      </div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div
                        style={{
                          fontWeight: 700,
                          color: "#f59e0b",
                          fontSize: 16,
                        }}
                      >
                        {f.streak}d
                      </div>
                      <div style={{ fontSize: 10, color: "var(--text-muted)" }}>
                        Streak
                      </div>
                    </div>
                  </div>
                  <div
                    style={{
                      fontSize: 11,
                      padding: "4px 12px",
                      borderRadius: 99,
                      background: "rgba(61,220,132,0.1)",
                      color: "var(--accent)",
                      border: "1px solid rgba(61,220,132,0.2)",
                      fontWeight: 600,
                    }}
                  >
                    Connected
                  </div>
                  <button
                    onClick={() =>
                      setFriends((prev) => prev.filter((x) => x.id !== f.id))
                    }
                    style={{
                      background: "rgba(239,68,68,0.08)",
                      border: "1px solid rgba(239,68,68,0.2)",
                      borderRadius: 8,
                      color: "#ef4444",
                      cursor: "pointer",
                      fontSize: 12,
                      padding: "6px 12px",
                      fontFamily: "var(--font-body)",
                    }}
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── CHALLENGES ── */}
      {activeTab === "challenges" && (
        <div style={{ position: "relative" }}>
          {/* Animated background - floating particles */}
          <div
            style={{
              position: "absolute",
              inset: 0,
              overflow: "hidden",
              borderRadius: 16,
              pointerEvents: "none",
              zIndex: 0,
            }}
          >
            {Array.from({ length: 12 }).map((_, i) => (
              <div
                key={i}
                style={{
                  position: "absolute",
                  width: 6 + (Math.floor(i * 1.3) % 8),
                  height: 6 + (Math.floor(i * 1.3) % 8),
                  borderRadius: "50%",
                  background: `hsl(${(i * 30) % 360},70%,60%)`,
                  opacity: 0.12,
                  left: `${(i * 17 + 7) % 95}%`,
                  top: `${(i * 13 + 5) % 90}%`,
                  animation: `floatPart ${4 + (i % 4)}s ease-in-out ${i * 0.4}s infinite alternate`,
                  filter: "blur(1px)",
                }}
              />
            ))}
          </div>
          <style>{`
            @keyframes floatPart { from{transform:translateY(0) scale(1)} to{transform:translateY(-20px) scale(1.3)} }
            @keyframes progressFill { from{width:0%} to{width:var(--target-width)} }
          `}</style>

          {/* Success toast when challenge created */}
          {challengeCreated && (
            <div
              style={{
                position: "relative",
                zIndex: 1,
                marginBottom: 12,
                padding: "12px 18px",
                borderRadius: 12,
                background: "rgba(61,220,132,0.12)",
                border: "1px solid rgba(61,220,132,0.35)",
                display: "flex",
                alignItems: "center",
                gap: 10,
                animation: "fadeSlideUp 0.3s ease",
              }}
            >
              <span style={{ fontSize: 20 }}>🎉</span>
              <span
                style={{
                  fontSize: 14,
                  fontWeight: 700,
                  color: "var(--accent)",
                }}
              >
                Challenge created! Targeted friends have been notified.
              </span>
            </div>
          )}

          <div style={{ position: "relative", zIndex: 1, marginBottom: 20 }}>
            <div style={{ marginBottom: 12 }}>
              <div
                style={{
                  fontSize: 22,
                  fontWeight: 800,
                  fontFamily: "var(--font-display)",
                  color: "var(--text-primary)",
                }}
              >
                🏆 Challenges
              </div>
              <div
                style={{
                  fontSize: 13,
                  color: "var(--text-secondary)",
                  marginTop: 2,
                }}
              >
                Compete with friends in real-time
              </div>
            </div>
            <button
              onClick={() => setShowNewChallenge(!showNewChallenge)}
              className="primary-btn"
              style={{
                margin: 0,
                padding: "10px 22px",
                fontSize: 13,
                width: "fit-content",
              }}
            >
              {showNewChallenge ? "✕ Cancel" : "⚡ New Challenge"}
            </button>
          </div>
          {showNewChallenge && (
            <div
              className="dashboard-card"
              style={{
                marginBottom: 20,
                border: "1px solid rgba(61,220,132,0.3)",
              }}
            >
              <h3 style={{ marginBottom: 16, color: "var(--text-primary)" }}>
                🏆 Create a Challenge
              </h3>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1fr 1fr",
                  gap: 14,
                  marginBottom: 14,
                }}
              >
                {[
                  {
                    l: "Title",
                    v: newChallenge.title,
                    k: "title",
                    ph: "e.g. 10 Workouts This Week",
                  },
                  {
                    l: "Description",
                    v: newChallenge.desc,
                    k: "desc",
                    ph: "Optional details",
                  },
                ].map((f) => (
                  <div key={f.k}>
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
                      value={f.v}
                      onChange={(e) =>
                        setNewChallenge((prev) => ({
                          ...prev,
                          [f.k]: e.target.value,
                        }))
                      }
                      placeholder={f.ph}
                      style={inSt}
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
                    Target
                  </div>
                  <div style={{ display: "flex", gap: 8 }}>
                    <input
                      type="number"
                      min={1}
                      value={newChallenge.target}
                      onChange={(e) =>
                        setNewChallenge((prev) => ({
                          ...prev,
                          target: +e.target.value,
                        }))
                      }
                      style={{ ...inSt, flex: 1 }}
                    />
                    <select
                      value={newChallenge.metric}
                      onChange={(e) =>
                        setNewChallenge((prev) => ({
                          ...prev,
                          metric: e.target.value,
                        }))
                      }
                      style={{ ...inSt, flex: 1 }}
                    >
                      <option value="workouts">Workouts</option>
                      <option value="calories">Calories</option>
                      <option value="minutes">Minutes</option>
                      <option value="streak">Streak days</option>
                    </select>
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
                    Duration (days)
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={30}
                    value={newChallenge.days}
                    onChange={(e) =>
                      setNewChallenge((prev) => ({
                        ...prev,
                        days: +e.target.value,
                      }))
                    }
                    style={inSt}
                  />
                </div>
              </div>

              {/* ── Friend Targeting ── */}
              <div style={{ marginBottom: 18 }}>
                <div
                  style={{
                    fontSize: 11,
                    fontWeight: 700,
                    color: "var(--text-muted)",
                    textTransform: "uppercase",
                    letterSpacing: 1,
                    marginBottom: 10,
                  }}
                >
                  Challenge — Who? 👥
                </div>
                {friends.length === 0 ? (
                  <div
                    style={{
                      fontSize: 13,
                      color: "var(--text-muted)",
                      padding: "10px 14px",
                      background: "var(--bg-card)",
                      borderRadius: 10,
                      border: "1px solid var(--border)",
                    }}
                  >
                    No friends yet — add friends first to challenge them.
                  </div>
                ) : (
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    
                    <button
                      onClick={() =>
                        setNewChallenge((prev) => ({
                          ...prev,
                          targetFriends:
                            prev.targetFriends.length === friends.length
                              ? []
                              : friends.map((f) => f.id),
                        }))
                      }
                      style={{
                        padding: "7px 16px",
                        borderRadius: 99,
                        cursor: "pointer",
                        fontSize: 12,
                        fontWeight: 700,
                        fontFamily: "var(--font-body)",
                        background:
                          newChallenge.targetFriends.length === friends.length
                            ? "linear-gradient(135deg,var(--accent),#00d4c8)"
                            : "var(--bg-card-2)",
                        color:
                          newChallenge.targetFriends.length === friends.length
                            ? "#080c10"
                            : "var(--text-secondary)",
                        border: `1px solid ${newChallenge.targetFriends.length === friends.length ? "var(--accent)" : "var(--border)"}`,
                        transition: "all 0.2s",
                      }}
                    >
                      🌐 All Friends ({friends.length})
                    </button>
                    {friends.map((f) => {
                      const sel = newChallenge.targetFriends.includes(f.id);
                      return (
                        <button
                          key={f.id}
                          onClick={() =>
                            setNewChallenge((prev) => ({
                              ...prev,
                              targetFriends: sel
                                ? prev.targetFriends.filter((id) => id !== f.id)
                                : [...prev.targetFriends, f.id],
                            }))
                          }
                          style={{
                            padding: "7px 14px",
                            borderRadius: 99,
                            cursor: "pointer",
                            fontSize: 12,
                            fontWeight: sel ? 700 : 500,
                            fontFamily: "var(--font-body)",
                            background: sel
                              ? "var(--accent-dim)"
                              : "transparent",
                            color: sel
                              ? "var(--accent)"
                              : "var(--text-secondary)",
                            border: `1px solid ${sel ? "rgba(61,220,132,0.4)" : "var(--border)"}`,
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            transition: "all 0.2s",
                          }}
                        >
                          <span
                            style={{
                              width: 22,
                              height: 22,
                              borderRadius: "50%",
                              background:
                                "linear-gradient(135deg,#818cf8,#00d4c8)",
                              display: "inline-flex",
                              alignItems: "center",
                              justifyContent: "center",
                              fontSize: 11,
                              color: "#fff",
                              fontWeight: 800,
                            }}
                          >
                            {(f.name || "F")[0].toUpperCase()}
                          </span>
                          {f.name}
                          {sel && <span style={{ fontSize: 11 }}>✓</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
                <div
                  style={{
                    marginTop: 8,
                    fontSize: 11,
                    color: "var(--text-muted)",
                  }}
                >
                  {newChallenge.targetFriends.length === 0
                    ? "No friends selected — this will be a solo challenge (others can join later)"
                    : `Challenging: ${newChallenge.targetFriends.length === friends.length ? "All friends" : newChallenge.targetFriends.map((id) => friends.find((f) => f.id === id)?.name || "?").join(", ")}`}
                </div>
              </div>

              <button
                onClick={createChallenge}
                className="primary-btn"
                style={{ margin: 0, padding: "12px 28px", fontSize: 14 }}
              >
                🚀 Launch Challenge
              </button>
            </div>
          )}
          {challenges.length === 0 ? (
            <div
              style={{
                position: "relative",
                zIndex: 1,
                textAlign: "center",
                padding: "60px 20px",
                background: "rgba(255,255,255,0.02)",
                borderRadius: 20,
                border: "1px dashed rgba(129,140,248,0.2)",
              }}
            >
              <div style={{ fontSize: 64, marginBottom: 16 }}>🏆</div>
              <div
                style={{
                  fontSize: 18,
                  fontWeight: 800,
                  fontFamily: "var(--font-display)",
                  color: "var(--text-primary)",
                  marginBottom: 8,
                }}
              >
                No Challenges Yet
              </div>
              <div style={{ fontSize: 14, color: "var(--text-secondary)" }}>
                Create your first challenge and invite friends to compete!
              </div>
            </div>
          ) : (
            <div
              style={{
                position: "relative",
                zIndex: 1,
                display: "flex",
                flexDirection: "column",
                gap: 16,
              }}
            >
              {challenges.map((ch) => {
                const myVal = ch.participants[user?._id || "me"] ?? -1;
                const joined = myVal >= 0;
                const pct2 = Math.min(
                  myVal >= 0 ? (myVal / ch.target) * 100 : 0,
                  100,
                );
                const isComplete = joined && myVal >= ch.target;
                const daysLeft = Math.max(
                  0,
                  Math.ceil(
                    (new Date(ch.endDate).getTime() - Date.now()) / 86400000,
                  ),
                );
                const entries = Object.entries(ch.participants).sort(
                  (a, b) => b[1] - a[1],
                );
                const totalP = Object.keys(ch.participants).length;
                const winner = entries[0];
                const isWinner =
                  winner?.[0] === user?._id || winner?.[0] === "me";
                return (
                  <div
                    key={ch.id}
                    style={{
                      borderRadius: 20,
                      overflow: "hidden",
                      border: `1px solid ${isComplete ? "rgba(61,220,132,0.4)" : "rgba(129,140,248,0.2)"}`,
                      background: isComplete
                        ? "linear-gradient(135deg,rgba(61,220,132,0.08),rgba(0,212,200,0.05))"
                        : "linear-gradient(135deg,rgba(129,140,248,0.06),rgba(0,212,200,0.03))",
                      boxShadow: isComplete
                        ? "0 8px 32px rgba(61,220,132,0.1)"
                        : "0 4px 20px rgba(0,0,0,0.3)",
                      transition: "all 0.3s ease",
                    }}
                  >
                    {/* Card header gradient bar */}
                    <div
                      style={{
                        height: 4,
                        background: isComplete
                          ? "linear-gradient(90deg,#3ddc84,#00d4c8)"
                          : "linear-gradient(90deg,#818cf8,#00d4c8,#f97316)",
                      }}
                    />

                    <div style={{ padding: "20px 22px" }}>
                      {/* Top row */}
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          alignItems: "flex-start",
                          marginBottom: 14,
                        }}
                      >
                        <div style={{ flex: 1 }}>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "center",
                              gap: 10,
                              marginBottom: 6,
                            }}
                          >
                            <span style={{ fontSize: 28 }}>{ch.emoji}</span>
                            <div>
                              <div
                                style={{
                                  fontFamily: "var(--font-display)",
                                  fontSize: 20,
                                  fontWeight: 800,
                                  color: "var(--text-primary)",
                                  lineHeight: 1.2,
                                }}
                              >
                                {ch.title}
                              </div>
                              {ch.desc && (
                                <div
                                  style={{
                                    fontSize: 13,
                                    color: "var(--text-secondary)",
                                    marginTop: 2,
                                  }}
                                >
                                  {ch.desc}
                                </div>
                              )}
                            </div>
                          </div>
                          <div
                            style={{
                              display: "flex",
                              gap: 10,
                              flexWrap: "wrap",
                            }}
                          >
                            <span
                              style={{
                                fontSize: 11,
                                padding: "3px 10px",
                                borderRadius: 99,
                                background: isComplete
                                  ? "rgba(61,220,132,0.15)"
                                  : "rgba(129,140,248,0.1)",
                                color: isComplete ? "var(--accent)" : "#818cf8",
                                border: `1px solid ${isComplete ? "rgba(61,220,132,0.3)" : "rgba(129,140,248,0.2)"}`,
                                fontWeight: 700,
                              }}
                            >
                              {isComplete ? "✅ COMPLETED" : "⚡ ACTIVE"}
                            </span>
                            <span
                              style={{
                                fontSize: 11,
                                padding: "3px 10px",
                                borderRadius: 99,
                                background: "rgba(255,255,255,0.05)",
                                color: "var(--text-muted)",
                                border: "1px solid var(--border)",
                              }}
                            >
                              🎯 {ch.target} {ch.metric}
                            </span>
                            <span
                              style={{
                                fontSize: 11,
                                padding: "3px 10px",
                                borderRadius: 99,
                                background: "rgba(255,255,255,0.05)",
                                color: "var(--text-muted)",
                                border: "1px solid var(--border)",
                              }}
                            >
                              ⏳ {daysLeft}d left
                            </span>
                            <span
                              style={{
                                fontSize: 11,
                                padding: "3px 10px",
                                borderRadius: 99,
                                background: "rgba(255,255,255,0.05)",
                                color: "var(--text-muted)",
                                border: "1px solid var(--border)",
                              }}
                            >
                              👥 {totalP} joined
                            </span>
                          </div>
                        </div>
                        {!joined && (
                          <button
                            onClick={() => joinChallenge(ch)}
                            style={{
                              padding: "9px 20px",
                              border: "none",
                              borderRadius: 12,
                              cursor: "pointer",
                              background:
                                "linear-gradient(135deg,#818cf8,#00d4c8)",
                              color: "#fff",
                              fontWeight: 700,
                              fontSize: 13,
                              fontFamily: "var(--font-body)",
                              boxShadow: "0 4px 16px rgba(129,140,248,0.35)",
                              flexShrink: 0,
                              marginLeft: 12,
                            }}
                          >
                            Join ⚡
                          </button>
                        )}
                      </div>

                      {/* My progress */}
                      {joined && (
                        <div
                          style={{
                            padding: "14px 16px",
                            marginBottom: 14,
                            background: "rgba(255,255,255,0.03)",
                            borderRadius: 14,
                            border: "1px solid rgba(255,255,255,0.07)",
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              alignItems: "center",
                              marginBottom: 10,
                            }}
                          >
                            <span
                              style={{
                                fontSize: 13,
                                fontWeight: 600,
                                color: "var(--text-secondary)",
                              }}
                            >
                              My Progress
                            </span>
                            <span
                              style={{
                                fontSize: 15,
                                fontWeight: 800,
                                fontFamily: "var(--font-display)",
                                color: isComplete ? "var(--accent)" : "#818cf8",
                              }}
                            >
                              {myVal} / {ch.target} {ch.metric}
                            </span>
                          </div>
                          {/* Animated progress bar */}
                          <div
                            style={{
                              height: 10,
                              background: "rgba(255,255,255,0.06)",
                              borderRadius: 99,
                              overflow: "hidden",
                              position: "relative",
                            }}
                          >
                            <div
                              style={{
                                position: "absolute",
                                inset: 0,
                                background: isComplete
                                  ? "linear-gradient(90deg,#3ddc84,#00d4c8)"
                                  : "linear-gradient(90deg,#818cf8,#00d4c8)",
                                borderRadius: 99,
                                width: `${pct2}%`,
                                transition:
                                  "width 1s cubic-bezier(0.4,0,0.2,1)",
                                boxShadow: isComplete
                                  ? "0 0 12px rgba(61,220,132,0.5)"
                                  : "0 0 12px rgba(129,140,248,0.4)",
                              }}
                            />
                          </div>
                          {isComplete && isWinner && (
                            <div
                              style={{
                                marginTop: 8,
                                fontSize: 13,
                                fontWeight: 700,
                                color: "var(--accent)",
                                display: "flex",
                                alignItems: "center",
                                gap: 6,
                              }}
                            >
                              🥇 You're leading!
                            </div>
                          )}
                          {/* Log buttons */}
                          {!isComplete && (
                            <div
                              style={{ display: "flex", gap: 8, marginTop: 12 }}
                            >
                              <button
                                onClick={() =>
                                  updateProgress(ch, (myVal || 0) + 1)
                                }
                                style={{
                                  flex: 1,
                                  padding: "8px 0",
                                  background:
                                    "linear-gradient(135deg,rgba(129,140,248,0.2),rgba(0,212,200,0.1))",
                                  border: "1px solid rgba(129,140,248,0.3)",
                                  borderRadius: 10,
                                  color: "#818cf8",
                                  cursor: "pointer",
                                  fontFamily: "var(--font-body)",
                                  fontSize: 13,
                                  fontWeight: 700,
                                }}
                              >
                                + Log Progress
                              </button>
                              <button
                                onClick={() =>
                                  updateProgress(
                                    ch,
                                    Math.max(0, (myVal || 0) - 1),
                                  )
                                }
                                style={{
                                  padding: "8px 16px",
                                  background: "transparent",
                                  border: "1px solid var(--border)",
                                  borderRadius: 10,
                                  color: "var(--text-muted)",
                                  cursor: "pointer",
                                  fontFamily: "var(--font-body)",
                                  fontSize: 13,
                                }}
                              >
                                −
                              </button>
                            </div>
                          )}
                        </div>
                      )}

                      {/* ── Leaderboard — Sports Scorecard Style ── */}
                      {entries.length > 0 && (
                        <div style={{ marginTop: 4 }}>
                          <div
                            style={{
                              fontSize: 11,
                              fontWeight: 700,
                              color: "var(--text-muted)",
                              textTransform: "uppercase",
                              letterSpacing: 1.5,
                              marginBottom: 12,
                            }}
                          >
                            🏅 Leaderboard
                          </div>

                          {/* Top-3 podium (if ≥3 participants) */}
                          {entries.length >= 3 && (
                            <div
                              style={{
                                display: "flex",
                                gap: 8,
                                marginBottom: 14,
                                alignItems: "flex-end",
                                justifyContent: "center",
                              }}
                            >
                              {[entries[1], entries[0], entries[2]].map(
                                (entry, podiumIdx) => {
                                  if (!entry) return null;
                                  const [uid, val] = entry;
                                  const isMe =
                                    uid === user?._id || uid === "me";
                                  const nm = isMe
                                    ? user?.name || "You"
                                    : friends.find((f) => f.id === uid)?.name ||
                                      "Friend";
                                  const podiumH = [64, 80, 56][podiumIdx];
                                  const podiumRank = [2, 1, 3][podiumIdx];
                                  const medals = ["", "🥇", "🥈", "🥉"];
                                  const podiumColors = [
                                    "#818cf8",
                                    "#fbbf24",
                                    "#f97316",
                                  ];
                                  return (
                                    <div
                                      key={uid}
                                      style={{
                                        flex: 1,
                                        display: "flex",
                                        flexDirection: "column",
                                        alignItems: "center",
                                        gap: 6,
                                      }}
                                    >
                                      <Avatar
                                        name={nm || "U"}
                                        size={podiumRank === 1 ? 40 : 32}
                                      />
                                      <div
                                        style={{
                                          fontSize: podiumRank === 1 ? 22 : 18,
                                        }}
                                      >
                                        {medals[podiumRank]}
                                      </div>
                                      <div
                                        style={{
                                          fontSize: 11,
                                          fontWeight: 700,
                                          color: isMe
                                            ? "var(--accent)"
                                            : "var(--text-primary)",
                                          maxWidth: 70,
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          whiteSpace: "nowrap",
                                          textAlign: "center",
                                        }}
                                      >
                                        {nm.split(" ")[0]}
                                      </div>
                                      <div
                                        style={{
                                          width: "100%",
                                          height: podiumH,
                                          borderRadius: "10px 10px 0 0",
                                          background: `linear-gradient(180deg,${podiumColors[podiumIdx]}44,${podiumColors[podiumIdx]}22)`,
                                          border: `1px solid ${podiumColors[podiumIdx]}44`,
                                          display: "flex",
                                          flexDirection: "column",
                                          alignItems: "center",
                                          justifyContent: "flex-end",
                                          padding: "0 0 8px",
                                        }}
                                      >
                                        <div
                                          style={{
                                            fontSize: 13,
                                            fontWeight: 800,
                                            color: podiumColors[podiumIdx],
                                          }}
                                        >
                                          {val}
                                        </div>
                                        <div
                                          style={{
                                            fontSize: 9,
                                            color: "var(--text-muted)",
                                          }}
                                        >
                                          {ch.metric}
                                        </div>
                                      </div>
                                    </div>
                                  );
                                },
                              )}
                            </div>
                          )}

                          {/* Full ranked list */}
                          <div
                            style={{
                              display: "flex",
                              flexDirection: "column",
                              gap: 5,
                            }}
                          >
                            {entries.slice(0, 8).map(([uid, val], ri) => {
                              const isMe = uid === user?._id || uid === "me";
                              const nm = isMe
                                ? user?.name || "You"
                                : friends.find((f) => f.id === uid)?.name ||
                                  "Friend";
                              const rowPct = Math.min(
                                (Number(val) / ch.target) * 100,
                                100,
                              );
                              const rankColors = [
                                "#fbbf24",
                                "#9ca3af",
                                "#f97316",
                              ];
                              const medals = ["🥇", "🥈", "🥉"];
                              return (
                                <div
                                  key={uid}
                                  style={{
                                    display: "flex",
                                    alignItems: "center",
                                    gap: 10,
                                    padding: "10px 14px",
                                    borderRadius: 12,
                                    background: isMe
                                      ? "rgba(61,220,132,0.07)"
                                      : "rgba(255,255,255,0.025)",
                                    border: `1px solid ${isMe ? "rgba(61,220,132,0.25)" : ri === 0 ? "rgba(251,191,36,0.15)" : "transparent"}`,
                                    transition: "all 0.3s ease",
                                    boxShadow: isMe
                                      ? "0 2px 12px rgba(61,220,132,0.1)"
                                      : ri === 0
                                        ? "0 2px 12px rgba(251,191,36,0.08)"
                                        : "none",
                                  }}
                                >
                                  {/* Rank */}
                                  <div
                                    style={{
                                      width: 28,
                                      flexShrink: 0,
                                      textAlign: "center",
                                    }}
                                  >
                                    {ri < 3 ? (
                                      <span style={{ fontSize: 18 }}>
                                        {medals[ri]}
                                      </span>
                                    ) : (
                                      <span
                                        style={{
                                          fontSize: 12,
                                          fontWeight: 800,
                                          color: "var(--text-muted)",
                                        }}
                                      >
                                        {ri + 1}
                                      </span>
                                    )}
                                  </div>
                                  {/* Avatar */}
                                  <Avatar name={nm || "U"} size={30} />
                                  {/* Name + bar */}
                                  <div style={{ flex: 1, minWidth: 0 }}>
                                    <div
                                      style={{
                                        display: "flex",
                                        justifyContent: "space-between",
                                        alignItems: "center",
                                        marginBottom: 5,
                                      }}
                                    >
                                      <span
                                        style={{
                                          fontSize: 13,
                                          fontWeight: isMe ? 700 : 500,
                                          color: isMe
                                            ? "var(--accent)"
                                            : ri === 0
                                              ? "#fbbf24"
                                              : "var(--text-primary)",
                                          overflow: "hidden",
                                          textOverflow: "ellipsis",
                                          whiteSpace: "nowrap",
                                          maxWidth: 120,
                                        }}
                                      >
                                        {nm}
                                        {isMe ? " 👈" : ""}
                                      </span>
                                      <span
                                        style={{
                                          fontSize: 13,
                                          fontWeight: 800,
                                          color:
                                            ri < 3
                                              ? rankColors[ri]
                                              : "var(--text-secondary)",
                                          flexShrink: 0,
                                          marginLeft: 6,
                                        }}
                                      >
                                        {val}/{ch.target}
                                      </span>
                                    </div>
                                    {/* Animated progress bar */}
                                    <div
                                      style={{
                                        height: 5,
                                        background: "rgba(255,255,255,0.06)",
                                        borderRadius: 99,
                                        overflow: "hidden",
                                      }}
                                    >
                                      <div
                                        style={{
                                          height: "100%",
                                          borderRadius: 99,
                                          background:
                                            ri === 0
                                              ? "linear-gradient(90deg,#fbbf24,#f97316)"
                                              : isMe
                                                ? "linear-gradient(90deg,var(--accent),#00d4c8)"
                                                : "linear-gradient(90deg,#818cf8,#6366f1)",
                                          width: `${rowPct}%`,
                                          transition:
                                            "width 1.2s cubic-bezier(0.4,0,0.2,1)",
                                          boxShadow:
                                            ri === 0
                                              ? "0 0 8px rgba(251,191,36,0.4)"
                                              : isMe
                                                ? "0 0 8px rgba(61,220,132,0.3)"
                                                : "none",
                                        }}
                                      />
                                    </div>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      <button
                        onClick={() =>
                          setChallenges((prev) =>
                            prev.filter((c) => c.id !== ch.id),
                          )
                        }
                        style={{
                          marginTop: 14,
                          background: "none",
                          border: "none",
                          color: "var(--text-muted)",
                          cursor: "pointer",
                          fontSize: 11,
                          fontFamily: "var(--font-body)",
                        }}
                      >
                        🗑 Delete challenge
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
