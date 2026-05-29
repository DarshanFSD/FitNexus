import React, { useState, useEffect, useRef, useCallback } from "react";
import { useAuth } from "../context/AuthContext";

interface Message {
  id: string;
  role: "user" | "assistant";
  content: string;
  time: string;
  editing?: boolean;
}

const QUICK_PROMPTS = [
  "Best exercises for weight loss?",
  "How much protein do I need daily?",
  "Beginner workout plan for home",
  "Fun fact about the human body",
  "Tips for better sleep & recovery",
  "What should I eat before a workout?",
];

const API = import.meta.env.VITE_API_URL || "http://localhost:5000/api";

function CopyIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="9" y="9" width="13" height="13" rx="2" ry="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>
    </svg>
  );
}
function EditIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  );
}

export default function FitCoach() {
  const { isAuthenticated, user } = useAuth() as any;
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: "welcome", role: "assistant",
      content: `Hey${user?.name ? ` ${user.name.split(" ")[0]}` : ""}! 👋 I'm **FitCoach AI** — your personal fitness & health assistant.\n\nAsk me anything about workouts, nutrition, weight loss, or just have a chat! 💪`,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    },
  ]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [unread, setUnread] = useState(0);
  const [copiedId, setCopiedId] = useState<string|null>(null);
  const [editingId, setEditingId] = useState<string|null>(null);
  const [editText, setEditText] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const inputRef   = useRef<HTMLInputElement>(null);
  const editRef    = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    if (open) bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, open]);

  useEffect(() => {
    if (open) { setTimeout(() => inputRef.current?.focus(), 100); setUnread(0); }
  }, [open]);

  useEffect(() => {
    if (editingId && editRef.current) { editRef.current.focus(); editRef.current.select(); }
  }, [editingId]);

  const sendMessages = useCallback(async (msgs: Message[]) => {
    setLoading(true);
    try {
      const history = msgs
        .filter(m => m.id !== "welcome")
        .slice(-10)
        .map(m => ({ role: m.role, content: m.content }));

      // Get user profile for personalization
      const profileKey = Object.keys(localStorage).find(k => k.startsWith("ft_profile_"));
      const userProfile = profileKey ? JSON.parse(localStorage.getItem(profileKey)||"{}") : {};

      const res = await fetch(`${API}/ai/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": `Bearer ${localStorage.getItem("ft_token")||""}` },
        body: JSON.stringify({ messages: history, userProfile }),
        signal: AbortSignal.timeout(20000),
      });
      const data = await res.json();
      const reply = data.reply || "Sorry, I couldn't get a response right now! 🔄";
      const botMsg: Message = {
        id: (Date.now()+1).toString(), role: "assistant", content: reply,
        time: new Date().toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" }),
      };
      setMessages(prev => [...prev, botMsg]);
      if (!open) setUnread(u => u+1);
    } catch {
      setMessages(prev => [...prev, {
        id: (Date.now()+1).toString(), role: "assistant",
        content: "I'm having connectivity issues. Check your internet and try again! 🔄",
        time: new Date().toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" }),
      }]);
    } finally { setLoading(false); }
  }, [open]);

  const send = (text: string) => {
    if (!text.trim() || loading) return;
    setInput("");
    const userMsg: Message = {
      id: Date.now().toString(), role: "user", content: text.trim(),
      time: new Date().toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" }),
    };
    const newMsgs = [...messages, userMsg];
    setMessages(newMsgs);
    sendMessages(newMsgs);
  };

  // Copy message text to clipboard
  const copyMsg = async (msg: Message) => {
    try { await navigator.clipboard.writeText(msg.content); setCopiedId(msg.id); setTimeout(()=>setCopiedId(null),2000); }
    catch { /* fallback: create textarea */ const ta=document.createElement("textarea"); ta.value=msg.content; document.body.appendChild(ta); ta.select(); document.execCommand("copy"); document.body.removeChild(ta); setCopiedId(msg.id); setTimeout(()=>setCopiedId(null),2000); }
  };

  // Start editing a user message
  const startEdit = (msg: Message) => {
    if (msg.role !== "user") return;
    setEditingId(msg.id);
    setEditText(msg.content);
  };

  // Confirm edit — replace message, remove all subsequent, re-send
  const confirmEdit = () => {
    if (!editingId || !editText.trim()) { setEditingId(null); return; }
    const idx = messages.findIndex(m => m.id === editingId);
    if (idx < 0) { setEditingId(null); return; }
    const updated: Message = {
      ...messages[idx], content: editText.trim(),
      time: new Date().toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" }),
    };
    // Keep messages up to (not including) the edited one, plus the new version
    const newMsgs = [...messages.slice(0, idx), updated];
    setMessages(newMsgs);
    setEditingId(null);
    setEditText("");
    sendMessages(newMsgs);
  };

  const formatMsg = (text: string) =>
    text.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>").replace(/\n/g, "<br/>");

  if (!isAuthenticated) return null;

  const iconBtn = (onClick: ()=>void, title: string, active: boolean, children: React.ReactNode) => (
    <button onClick={onClick} title={title} style={{
      background:"none", border:"none", cursor:"pointer", padding:"4px 6px",
      borderRadius:6, color: active ? "var(--accent)" : "#4a5a6a",
      display:"flex", alignItems:"center", gap:3, fontSize:11, fontFamily:"var(--font-body)",
      transition:"all 0.15s", opacity: active ? 1 : 0,
    }}
      className="msg-action-btn">
      {children}
      {active && <span style={{fontSize:10}}>Copied!</span>}
    </button>
  );

  return (
    <>
      <style>{`
        .msg-wrapper:hover .msg-action-btn { opacity: 1 !important; }
        .msg-action-btn:hover { color: #e6edf3 !important; background: rgba(255,255,255,0.08) !important; }
      `}</style>

      {/* Floating button */}
      <button onClick={() => setOpen(o => !o)} aria-label="Open FitCoach AI"
        style={{
          position:"fixed", bottom:24, right:72, zIndex:1000,
          width:56, height:56, borderRadius:"50%",
          background: open ? "#ef4444" : "linear-gradient(135deg,#3ddc84,#00d4c8)",
          border:"none", cursor:"pointer",
          boxShadow: open ? "none" : "0 4px 20px rgba(61,220,132,0.4)",
          display:"flex", alignItems:"center", justifyContent:"center",
          fontSize:22, transition:"all 0.3s cubic-bezier(0.4,0,0.2,1)",
          transform: open ? "rotate(0deg)" : "rotate(0)",
        }}>
        {open ? "✕" : "⚡"}
      </button>

      {/* Unread badge */}
      {!open && unread > 0 && (
        <div style={{
          position:"fixed", bottom:68, right:68, zIndex:1001,
          width:20, height:20, borderRadius:"50%",
          background:"#ef4444", color:"#fff", fontSize:11, fontWeight:800,
          display:"flex", alignItems:"center", justifyContent:"center",
          border:"2px solid #080c10",
        }}>{unread}</div>
      )}

      {/* Chat panel */}
      {open && (
        <div style={{
          position:"fixed", bottom:90, right:24, zIndex:999,
          width:390, maxWidth:"calc(100vw - 32px)",
          height:540, maxHeight:"calc(100vh - 120px)",
          background:"#0d1520",
          border:"1px solid rgba(61,220,132,0.2)",
          borderRadius:20,
          boxShadow:"0 24px 80px rgba(0,0,0,0.8), 0 0 0 1px rgba(61,220,132,0.08)",
          display:"flex", flexDirection:"column",
          overflow:"hidden",
          animation:"fitCoachSlideUp 0.3s cubic-bezier(0.4,0,0.2,1) both",
        }}>
          {/* Header */}
          <div style={{
            padding:"14px 18px",
            background:"linear-gradient(135deg,rgba(61,220,132,0.12),rgba(0,212,200,0.06))",
            borderBottom:"1px solid rgba(61,220,132,0.12)",
            display:"flex", alignItems:"center", gap:12, flexShrink:0,
          }}>
            <div style={{
              width:38, height:38, borderRadius:"50%",
              background:"linear-gradient(135deg,#3ddc84,#00d4c8)",
              display:"flex", alignItems:"center", justifyContent:"center",
              fontSize:17, flexShrink:0, boxShadow:"0 0 12px rgba(61,220,132,0.3)",
            }}>⚡</div>
            <div style={{flex:1}}>
              <div style={{fontFamily:"var(--font-display)", fontSize:15, fontWeight:800, color:"#e6edf3", letterSpacing:"-0.3px"}}>FitCoach AI</div>
              <div style={{fontSize:11, color:"#3ddc84", display:"flex", alignItems:"center", gap:5}}>
                <span style={{width:6,height:6,borderRadius:"50%",background:"#3ddc84",display:"inline-block",boxShadow:"0 0 4px #3ddc84"}}/>
                <span>Always online · Gemini + Pollinations</span>
              </div>
            </div>
            <button onClick={() => setMessages([messages[0]])}
              style={{background:"rgba(255,255,255,0.06)",border:"1px solid rgba(255,255,255,0.08)",color:"#8b949e",cursor:"pointer",fontSize:11,fontFamily:"var(--font-body)",padding:"5px 10px",borderRadius:8,transition:"all 0.2s"}}
              title="Clear chat">Clear</button>
          </div>

          {/* Messages */}
          <div style={{
            flex:1, overflowY:"auto", padding:"14px 14px 8px",
            display:"flex", flexDirection:"column", gap:10,
            scrollbarWidth:"thin", scrollbarColor:"rgba(61,220,132,0.15) transparent",
          }}>
            {messages.map(msg => (
              <div key={msg.id} className="msg-wrapper" style={{
                display:"flex", gap:8,
                flexDirection: msg.role==="user" ? "row-reverse" : "row",
                alignItems:"flex-end", position:"relative",
              }}>
                {msg.role==="assistant" && (
                  <div style={{width:28,height:28,borderRadius:"50%",background:"linear-gradient(135deg,#3ddc84,#00d4c8)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,flexShrink:0}}>⚡</div>
                )}

                <div style={{maxWidth:"76%", display:"flex", flexDirection:"column", gap:3, alignItems: msg.role==="user"?"flex-end":"flex-start"}}>
                  {/* Edit mode for user messages */}
                  {editingId===msg.id ? (
                    <div style={{display:"flex",flexDirection:"column",gap:6,width:"100%"}}>
                      <textarea
                        ref={editRef}
                        value={editText}
                        onChange={e=>setEditText(e.target.value)}
                        onKeyDown={e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();confirmEdit();}if(e.key==="Escape"){setEditingId(null);}}}
                        rows={3}
                        style={{
                          padding:"10px 12px", borderRadius:12, resize:"vertical",
                          background:"#1a2540", border:"1px solid rgba(61,220,132,0.4)",
                          color:"#e6edf3", fontFamily:"var(--font-body)", fontSize:13.5, lineHeight:1.5,
                          outline:"none", width:"100%",
                        }}
                      />
                      <div style={{display:"flex",gap:6,justifyContent:"flex-end"}}>
                        <button onClick={()=>setEditingId(null)} style={{padding:"5px 12px",borderRadius:8,border:"1px solid rgba(255,255,255,0.1)",background:"transparent",color:"#8b949e",cursor:"pointer",fontSize:12,fontFamily:"var(--font-body)"}}>Cancel</button>
                        <button onClick={confirmEdit} style={{padding:"5px 12px",borderRadius:8,border:"none",background:"linear-gradient(135deg,#3ddc84,#00d4c8)",color:"#080c10",cursor:"pointer",fontSize:12,fontWeight:700,fontFamily:"var(--font-body)"}}>Save & Resend ↑</button>
                      </div>
                    </div>
                  ) : (
                    <div style={{
                      padding:"10px 14px",
                      borderRadius: msg.role==="user" ? "18px 18px 4px 18px" : "18px 18px 18px 4px",
                      background: msg.role==="user" ? "linear-gradient(135deg,#3ddc84,#00d4c8)" : "rgba(255,255,255,0.05)",
                      border: msg.role==="user" ? "none" : "1px solid rgba(255,255,255,0.07)",
                      fontSize:13.5, lineHeight:1.65,
                      color: msg.role==="user" ? "#080c10" : "#e0e8f0",
                      fontWeight: msg.role==="user" ? 600 : 400,
                      backdropFilter: msg.role==="assistant" ? "blur(8px)" : "none",
                    }}>
                      <span dangerouslySetInnerHTML={{ __html: formatMsg(msg.content) }}/>
                      <div style={{fontSize:10,opacity:0.5,marginTop:5,textAlign:msg.role==="user"?"right":"left"}}>{msg.time}</div>
                    </div>
                  )}

                  {/* Action buttons: copy + edit (edit only for user) */}
                  {editingId !== msg.id && (
                    <div style={{display:"flex",gap:2,alignItems:"center"}}>
                      {iconBtn(()=>copyMsg(msg), "Copy", copiedId===msg.id, <><CopyIcon/>{copiedId===msg.id&&""}</>)}
                      {msg.role==="user" && msg.id!=="welcome" && iconBtn(()=>startEdit(msg), "Edit message", false, <EditIcon/>)}
                    </div>
                  )}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {loading && (
              <div style={{display:"flex",gap:8,alignItems:"flex-end"}}>
                <div style={{width:28,height:28,borderRadius:"50%",background:"linear-gradient(135deg,#3ddc84,#00d4c8)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:12}}>⚡</div>
                <div style={{padding:"12px 16px",background:"rgba(255,255,255,0.05)",borderRadius:"18px 18px 18px 4px",border:"1px solid rgba(255,255,255,0.07)",display:"flex",gap:5,alignItems:"center"}}>
                  {[0,1,2].map(i=>(
                    <div key={i} style={{width:7,height:7,borderRadius:"50%",background:"#3ddc84",animation:"fitCoachDot 1.2s ease-in-out infinite",animationDelay:`${i*0.2}s`}}/>
                  ))}
                </div>
              </div>
            )}
            <div ref={bottomRef}/>
          </div>

          {/* Quick prompts (only when fresh) */}
          {messages.length===1 && (
            <div style={{padding:"0 12px 8px",display:"flex",gap:6,flexWrap:"wrap"}}>
              {QUICK_PROMPTS.map(p=>(
                <button key={p} onClick={()=>send(p)} style={{
                  padding:"5px 10px",borderRadius:99,fontSize:11,fontWeight:600,
                  background:"rgba(61,220,132,0.07)",border:"1px solid rgba(61,220,132,0.18)",
                  color:"#3ddc84",cursor:"pointer",fontFamily:"var(--font-body)",
                  transition:"all 0.2s",whiteSpace:"nowrap",
                }}>{p}</button>
              ))}
            </div>
          )}

          {/* Input bar */}
          <div style={{padding:"12px 14px",borderTop:"1px solid rgba(255,255,255,0.05)",background:"rgba(0,0,0,0.25)",flexShrink:0}}>
            <div style={{display:"flex",gap:8,alignItems:"center"}}>
              <input
                ref={inputRef}
                value={input}
                onChange={e=>setInput(e.target.value)}
                onKeyDown={e=>e.key==="Enter"&&!e.shiftKey&&send(input)}
                placeholder="Ask anything…"
                disabled={loading}
                style={{
                  flex:1, padding:"10px 14px",
                  background:"rgba(255,255,255,0.05)", border:"1px solid rgba(255,255,255,0.08)",
                  borderRadius:12, color:"#e6edf3",
                  fontFamily:"var(--font-body)", fontSize:14,
                  outline:"none", caretColor:"#3ddc84", transition:"border-color 0.2s",
                }}
                onFocus={e=>{e.target.style.borderColor="rgba(61,220,132,0.5)";}}
                onBlur={e=>{e.target.style.borderColor="rgba(255,255,255,0.08)";}}
              />
              <button onClick={()=>send(input)} disabled={loading||!input.trim()}
                style={{
                  width:40,height:40,borderRadius:"50%",border:"none",
                  background:input.trim()&&!loading?"linear-gradient(135deg,#3ddc84,#00d4c8)":"rgba(255,255,255,0.07)",
                  color:input.trim()&&!loading?"#080c10":"#4a5a6a",
                  cursor:input.trim()&&!loading?"pointer":"not-allowed",
                  display:"flex",alignItems:"center",justifyContent:"center",
                  fontSize:16,flexShrink:0,transition:"all 0.2s",
                }}>
                {loading?"⏳":"↑"}
              </button>
            </div>
            <div style={{fontSize:10,color:"#3a4a5a",marginTop:6,textAlign:"center"}}>
              FitCoach AI · Not medical advice
            </div>
          </div>
        </div>
      )}
    </>
  );
}
