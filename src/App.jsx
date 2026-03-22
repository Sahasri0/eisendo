import React, { useState, useEffect } from "react";
import { useTasks } from "./hooks/useTasks"; 
import { useAuth } from "./contexts/AuthContext";
import { useBadges } from "./hooks/useBadges";
import { supabase } from "./lib/supabase";
import { LoginScreen, OnboardingScreen, SettingsScreen } from "./screens/AuthScreens";

class ErrorBoundary extends React.Component {
  constructor(props) { super(props); this.state = { hasError: false }; }
  static getDerivedStateFromError(error) { return { hasError: true }; }
  componentDidCatch(error, errorInfo) { console.error(errorInfo); }
  render() {
    if (this.state.hasError) {
      return (
        <div style={{ height:"100%", display:"flex", flexDirection:"column", alignItems:"center", justifyContent:"center", textAlign:"center", padding:20, background:"#F2EDE8" }}>
          <span style={{ fontSize:44, marginBottom:16 }}>⚠️</span>
          <div style={{ fontFamily:"'Lora', serif", fontSize:20, fontWeight:700, color:"#1A1A1A" }}>Oops, something went wrong</div>
          <div style={{ fontFamily:"'Lora', serif", fontSize:13, color:"#888", marginTop:8 }}>We encountered an unexpected error.</div>
          <button onClick={() => window.location.reload()} style={{ marginTop:24, padding:"12px 24px", background:"#1A1A1A", color:"#fff", borderRadius:12, border:"none", fontFamily:"'Lora', serif", fontWeight:600, cursor:"pointer" }}>Refresh App</button>
        </div>
      );
    }
    return this.props.children;
  }
}

function SkeletonLoader({ style }) {
  return (
    <div style={{ ...style, background:"#E5DDD5", borderRadius:style.borderRadius||12, position:"relative", overflow:"hidden" }}>
      <div style={{ position:"absolute", inset:0, background:"linear-gradient(90deg, transparent, rgba(255,255,255,0.4), transparent)", animation:"shimmer 1.5s infinite" }}/>
    </div>
  );
}

// ─── Data ─────────────────────────────────────────────────────────────────────

const QUADRANTS = [
  { id: "do",       label: "Do",       sub: "Urgent + Important",       color: "#E8705A", light: "#FDF2F0", mid: "#F5C4BB", dark: "#7A2510", textOnColor: "#fff",    description: "Do these first — they matter and they're pressing." },
  { id: "schedule", label: "Schedule", sub: "Important, Not Urgent",    color: "#E8D06A", light: "#FDFAEC", mid: "#F5E8A0", dark: "#5A4200", textOnColor: "#3A2800", description: "Plan these in — important but you have room to breathe." },
  { id: "delegate", label: "Delegate", sub: "Urgent, Not Important",    color: "#F0B8C0", light: "#FDF0F2", mid: "#F5D0D5", dark: "#7A2535", textOnColor: "#5A1825", description: "Pass these along — someone else can handle it." },
  { id: "eliminate",label: "Eliminate",sub: "Not Urgent, Not Important",color: "#2C2420", light: "#F5F0ED", mid: "#C8B8B0", dark: "#F0E8E0", textOnColor: "#F0E8E0", description: "Cut these loose — they're just noise." },
];

const Q = Object.fromEntries(QUADRANTS.map(q => [q.id, q]));

const SAMPLE_TASKS = {
  do: [
    { id: 1, title: "Fix production bug in checkout flow", due: "Today",    done: false, priority: "high" },
    { id: 2, title: "Call back the client about contract",  due: "Today",    done: false, priority: "high" },
    { id: 3, title: "Submit tax documents before deadline", due: "Tomorrow", done: true,  priority: "high" },
  ],
  schedule: [
    { id: 4, title: "Write Q4 strategy document", due: "Nov 15",    done: false, priority: "normal" },
    { id: 5, title: "Learn new design system",    due: "Nov 20",    done: false, priority: "normal" },
    { id: 6, title: "Set up gym routine",         due: "This week", done: true,  priority: "normal" },
  ],
  delegate: [
    { id: 7, title: "Schedule team lunch reservations", due: "This week", done: false, priority: "normal" },
    { id: 8, title: "Order office supplies",            due: "Nov 12",   done: false, priority: "normal" },
    { id: 9, title: "Book meeting room for Friday",     due: "Nov 14",   done: false, priority: "normal" },
  ],
  eliminate: [
    { id: 10, title: "Reorganize old photos folder", due: "Someday",  done: false, priority: "low" },
    { id: 11, title: "Watch 47 saved videos",        due: "Whenever", done: false, priority: "low" },
  ],
};

const VIBES  = ["Focused","Chill","On fire","Low energy","Inspired","Locked in","Restless","In flow"];
const BADGES = [
  { abbr: "SR", label: "Speed Runner", desc: "Cleared 5 Do tasks in one day" },
  { abbr: "PL", label: "Planner",      desc: "Scheduled 10 future tasks" },
  { abbr: "7D", label: "7-day Streak", desc: "Active 7 days in a row" },
  { abbr: "CD", label: "Clean Desk",   desc: "Eliminated 5 tasks" },
];

function uid() { return Date.now() + Math.random(); }

// ─── Fonts / shared styles ────────────────────────────────────────────────────
// All text uses Lora (serif) — body weight 400/500, headings 600/700

const F  = "'Lora', serif";   // all font family refs

// ─── SVG Icons ────────────────────────────────────────────────────────────────

const Check = ({ s=11, c="#fff" }) => <svg width={s} height={s} viewBox="0 0 12 12" fill="none"><path d="M2 6l3 3 5-5" stroke={c} strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const Plus  = ({ s=19, c="#fff" }) => <svg width={s} height={s} viewBox="0 0 20 20" fill="none"><path d="M10 4v12M4 10h12" stroke={c} strokeWidth="2.5" strokeLinecap="round"/></svg>;
const Back  = ({ s=15, c="#fff" }) => <svg width={s} height={s} viewBox="0 0 16 16" fill="none"><path d="M10 3L5 8l5 5" stroke={c} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/></svg>;
const Xicon = ({ s=11, c="#AAA" }) => <svg width={s} height={s} viewBox="0 0 12 12" fill="none"><path d="M2 2l8 8M10 2L2 10" stroke={c} strokeWidth="1.8" strokeLinecap="round"/></svg>;
const User  = ({ s=18, c="#fff" }) => <svg width={s} height={s} viewBox="0 0 18 18" fill="none"><circle cx="9" cy="6" r="3" stroke={c} strokeWidth="1.7"/><path d="M3 16c0-3.3 2.7-6 6-6s6 2.7 6 6" stroke={c} strokeWidth="1.7" strokeLinecap="round"/></svg>;
const HomeI = ({ s=18, c="#AAA" }) => <svg width={s} height={s} viewBox="0 0 18 18" fill="none"><path d="M2 8L9 2l7 6v8a1 1 0 01-1 1H12v-5H6v5H3a1 1 0 01-1-1V8z" stroke={c} strokeWidth="1.7" strokeLinejoin="round"/></svg>;
const Cal   = ({ s=10, c="#BBB" }) => <svg width={s} height={s} viewBox="0 0 10 10" fill="none"><rect x="1" y="2" width="8" height="7" rx="1.5" stroke={c} strokeWidth="1.1"/><path d="M1 4.5h8M3.5 1v2M6.5 1v2" stroke={c} strokeWidth="1.1" strokeLinecap="round"/></svg>;

// ─── Texture overlay (mimics linen/paper grain from reference) ────────────────

function Grain({ opacity = 0.045 }) {
  // SVG noise pattern for tactile texture
  return (
    <svg style={{ position:"absolute", inset:0, width:"100%", height:"100%", pointerEvents:"none", opacity }} xmlns="http://www.w3.org/2000/svg">
      <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency="0.72" numOctaves="4" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
      <rect width="100%" height="100%" filter="url(#grain)"/>
    </svg>
  );
}

// ─── Stacked Folder Stack (Home screen centerpiece) ───────────────────────────
// Mirrors the reference: folders stacked, each with a small rounded tab top-left,
// frontmost folder (bottom of stack) is large and dominant.

function FolderStack({ tasks, onOpenFolder }) {
  const [activeIdx, setActiveIdx] = useState(0);

  // Card dimensions
  const CARD_W      = "100%";
  const CARD_H      = 340;   // height of the active (front) card
  const BACK_H      = 80;    // height of each peeking back card
  const OVERLAP     = 18;    // how much each back card peeks below the active card
  const STACK_GAP   = 62;    // vertical distance between each stacked card top

  // Build display order: active card on top (last rendered), others behind
  const backCards = QUADRANTS.map((_, i) => i).filter(i => i !== activeIdx);

  // Total container height = active card + peek cards below it
  const containerH = CARD_H + backCards.length * STACK_GAP - STACK_GAP + BACK_H;

  return (
    <div style={{ position: "relative", width: "100%", height: containerH }}>

      {/* ── BACK CARDS (stacked behind, peeking below) ── */}
      {backCards.map((qi, slot) => {
        const q       = QUADRANTS[qi];
        const pending = tasks[q.id].filter(t => !t.done).length;
        // Each back card sits progressively lower
        const topPos  = CARD_H - OVERLAP + slot * STACK_GAP;
        // Cards further back are slightly smaller (depth effect)
        const scale   = 1 - slot * 0.025;

        return (
          <div
            key={q.id}
            onClick={() => setActiveIdx(qi)}
            style={{
              position: "absolute",
              left: 0, right: 0,
              top: topPos,
              height: BACK_H,
              borderRadius: 20,
              background: q.color,
              cursor: "pointer",
              zIndex: backCards.length - slot,
              transform: `scaleX(${scale})`,
              transformOrigin: "center top",
              boxShadow: "0 4px 16px rgba(0,0,0,0.10)",
              overflow: "hidden",
              transition: "transform 0.2s ease, box-shadow 0.2s ease",
            }}
            onMouseEnter={e => { e.currentTarget.style.boxShadow = "0 8px 24px rgba(0,0,0,0.16)"; e.currentTarget.style.transform = `scaleX(${scale}) translateY(-3px)`; }}
            onMouseLeave={e => { e.currentTarget.style.boxShadow = "0 4px 16px rgba(0,0,0,0.10)"; e.currentTarget.style.transform = `scaleX(${scale}) translateY(0)`; }}
          >
            <Grain opacity={0.045} />
            <div style={{
              position: "relative", zIndex: 1,
              height: "100%",
              display: "flex", alignItems: "center", justifyContent: "space-between",
              padding: "0 22px",
            }}>
              <div>
                <div style={{ fontFamily: F, fontSize: 18, fontWeight: 700, color: q.textOnColor, lineHeight: 1.1 }}>
                  {q.label}
                </div>
                <div style={{ fontFamily: F, fontSize: 11, fontStyle: "italic", color: q.textOnColor, opacity: 0.6, marginTop: 3 }}>
                  {q.sub}
                </div>
              </div>
              {pending > 0 && (
                <div style={{
                  background: "rgba(255,255,255,0.3)",
                  borderRadius: 20, padding: "3px 12px",
                  fontFamily: F, fontSize: 13, fontWeight: 700,
                  color: q.textOnColor,
                }}>
                  {pending}
                </div>
              )}
            </div>
          </div>
        );
      })}

      {/* ── ACTIVE FRONT CARD (full) ── */}
      {(() => {
        const q       = QUADRANTS[activeIdx];
        const pending = tasks[q.id].filter(t => !t.done).length;
        const total   = tasks[q.id].length;
        const done    = tasks[q.id].filter(t => t.done).length;

        return (
          <div
            key={q.id}
            onClick={() => onOpenFolder(q.id)}
            style={{
              position: "absolute",
              left: 0, right: 0,
              top: 0,
              height: CARD_H,
              borderRadius: 22,
              background: q.color,
              cursor: "pointer",
              zIndex: QUADRANTS.length + 1,
              overflow: "hidden",
              boxShadow: "0 16px 48px rgba(0,0,0,0.20), 0 2px 8px rgba(0,0,0,0.08)",
              transition: "box-shadow 0.2s ease",
            }}
          >
            <Grain opacity={0.055} />
            <div style={{
              position: "relative", zIndex: 1,
              padding: "26px 24px 22px",
              height: "100%", display: "flex", flexDirection: "column",
            }}>

              {/* Title */}
              <div style={{ fontFamily: F, fontSize: 44, fontWeight: 700, color: q.textOnColor, lineHeight: 0.92, marginBottom: 6 }}>
                {q.label}
              </div>
              <div style={{ fontFamily: F, fontSize: 12.5, fontStyle: "italic", color: q.textOnColor, opacity: 0.55, marginBottom: 18 }}>
                {q.sub}
              </div>

              {/* Stats */}
              <div style={{ display: "flex", gap: 8, marginBottom: 18 }}>
                {[["pending", pending], ["done", done]].map(([lbl, val]) => (
                  <div key={lbl} style={{
                    background: "rgba(255,255,255,0.22)", borderRadius: 12,
                    padding: "7px 16px", display: "flex", alignItems: "baseline", gap: 7,
                  }}>
                    <span style={{ fontFamily: F, fontSize: 24, fontWeight: 700, color: q.textOnColor, lineHeight: 1 }}>{val}</span>
                    <span style={{ fontFamily: F, fontSize: 11, color: q.textOnColor, opacity: 0.6 }}>{lbl}</span>
                  </div>
                ))}
              </div>

              {/* Task previews */}
              <div style={{ flex: 1, overflow: "hidden" }}>
                {tasks[q.id].filter(t => !t.done).slice(0, 3).map(t => (
                  <div key={t.id} style={{
                    background: "rgba(255,255,255,0.18)",
                    borderRadius: 11, padding: "10px 14px", marginBottom: 7,
                    display: "flex", justifyContent: "space-between", alignItems: "center",
                  }}>
                    <span style={{ fontFamily: F, fontSize: 14, fontWeight: 600, color: q.textOnColor, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", flex: 1, marginRight: 8 }}>
                      {t.title}
                    </span>
                    <span style={{ fontFamily: F, fontSize: 11, fontStyle: "italic", color: q.textOnColor, opacity: 0.48, flexShrink: 0 }}>
                      {t.due}
                    </span>
                  </div>
                ))}
                {pending === 0 && (
                  <div style={{ fontFamily: F, fontSize: 14, fontStyle: "italic", color: q.textOnColor, opacity: 0.38 }}>All clear</div>
                )}
              </div>

              {/* Progress */}
              <div style={{ marginTop: 10 }}>
                <div style={{ height: 3, background: "rgba(255,255,255,0.18)", borderRadius: 2, overflow: "hidden" }}>
                  <div style={{ height: "100%", width: total > 0 ? `${Math.round((done/total)*100)}%` : "0%", background: "rgba(255,255,255,0.6)", borderRadius: 2, transition: "width 0.5s" }} />
                </div>
                <div style={{ display: "flex", justifyContent: "space-between", marginTop: 5 }}>
                  <span style={{ fontFamily: F, fontSize: 11, fontStyle: "italic", color: q.textOnColor, opacity: 0.42 }}>{done}/{total} done</span>
                  <span style={{ fontFamily: F, fontSize: 11, fontStyle: "italic", color: q.textOnColor, opacity: 0.6 }}>Open →</span>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}

// ─── TaskCard ─────────────────────────────────────────────────────────────────

function TaskCard({ task, quadrant, onToggle, onDelete }) {
  const q = Q[quadrant];
  return (
    <div style={{
      background: "#fff", borderRadius: 14, padding: "11px 12px",
      marginBottom: 8, display: "flex", alignItems: "center", gap: 10,
      boxShadow: "0 1px 5px rgba(0,0,0,0.05)",
      borderLeft: `3px solid ${task.done ? "#E0D8D0" : q.color}`,
      opacity: task.done ? 0.50 : 1, transition: "opacity 0.2s",
      position: "relative", overflow: "hidden",
    }}>
      <Grain opacity={0.02} />
      <div onClick={() => onToggle(task.id)} style={{
        width: 20, height: 20, borderRadius: "50%",
        border: `2px solid ${task.done ? q.color : "#DDD"}`,
        background: task.done ? q.color : "transparent",
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0, cursor: "pointer", transition: "all 0.18s", zIndex: 1,
      }}>
        {task.done && <Check s={10} c="#fff"/>}
      </div>
      <div style={{ flex: 1, minWidth: 0, zIndex: 1 }}>
        <div style={{ fontFamily: F, fontSize: 13, fontWeight: 600, color: task.done ? "#BBB" : "#1A1A1A", textDecoration: task.done ? "line-through" : "none", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", marginBottom: 3 }}>{task.title}</div>
        <div style={{ display:"flex", alignItems:"center", gap:5 }}>
          <Cal />
          <span style={{ fontFamily: F, fontSize: 10.5, color: "#C0B0A8" }}>{task.due}</span>
          {task.priority === "high" && !task.done && (
            <span style={{ background:"#E8705A18", color:"#A02010", borderRadius:20, padding:"1px 7px", fontSize:10, fontFamily:F, fontWeight:600 }}>High</span>
          )}
        </div>
      </div>
      <button onClick={() => onDelete(task.id)} style={{ background:"none", border:"none", cursor:"pointer", padding:3, opacity:0.2, transition:"opacity 0.15s", flexShrink:0, display:"flex", alignItems:"center", zIndex:1 }}
        onMouseEnter={e=>e.currentTarget.style.opacity=0.9} onMouseLeave={e=>e.currentTarget.style.opacity=0.2}>
        <Xicon s={11} c="#666"/>
      </button>
    </div>
  );
}

// ─── AddTaskModal ─────────────────────────────────────────────────────────────

function AddTaskModal({ quadrant, onAdd, onClose }) {
  const q = Q[quadrant];
  const [title, setTitle]     = useState("");
  const [due, setDue]         = useState("");
  const [priority, setPri]    = useState("normal");
  const [targetQ, setTargetQ] = useState(quadrant);

  const inp = { width:"100%", padding:"12px 14px", border:"1.5px solid #E5DDD5", borderRadius:12, fontSize:13.5, fontFamily:F, fontWeight:500, outline:"none", background:"#FAFAF8", color:"#1A1A1A", boxSizing:"border-box", marginBottom:11 };

  const doAdd = () => {
    if (!title.trim()) return;
    onAdd({ id:uid(), title:title.trim(), due:due||"Someday", priority, done:false }, targetQ);
    onClose();
  };

  return (
    <div style={{ position:"fixed", inset:0, zIndex:1000, background:"rgba(0,0,0,0.45)", display:"flex", alignItems:"flex-end", justifyContent:"center", backdropFilter:"blur(6px)" }} onClick={onClose}>
      <div onClick={e=>e.stopPropagation()} style={{ background:"#FEFCF8", borderRadius:"24px 24px 0 0", padding:"22px 20px 34px", width:"100%", maxWidth:440, boxShadow:"0 -10px 40px rgba(0,0,0,0.16)", animation:"slideUp 0.28s cubic-bezier(0.34,1.4,0.64,1)" }}>
        <div style={{ width:34, height:4, borderRadius:2, background:"#DDD", margin:"0 auto 20px" }}/>
        <h3 style={{ fontFamily:F, fontSize:22, fontWeight:700, color:"#1A1A1A", marginBottom:16 }}>New Task</h3>

        <input autoFocus placeholder="What needs doing?" value={title} onChange={e=>setTitle(e.target.value)}
          onKeyDown={e=>e.key==="Enter"&&doAdd()}
          style={{ ...inp, borderColor:q.color, background:q.light }}/>
        <input placeholder="Due date  (e.g. Today, Nov 15)" value={due} onChange={e=>setDue(e.target.value)} style={inp}/>

        <div style={{ marginBottom:12 }}>
          <div style={{ fontFamily:F, fontSize:10.5, fontWeight:600, color:"#B0A898", letterSpacing:0.8, textTransform:"uppercase", marginBottom:7 }}>Folder</div>
          <div style={{ display:"flex", gap:6, flexWrap:"wrap" }}>
            {QUADRANTS.map(q2 => (
              <button key={q2.id} onClick={()=>setTargetQ(q2.id)} style={{ padding:"5px 12px", borderRadius:20, border:`1.5px solid ${targetQ===q2.id?q2.color:"#E5DDD5"}`, background:targetQ===q2.id?q2.color:"#fff", color:targetQ===q2.id?q2.textOnColor:"#888", fontFamily:F, fontSize:12, fontWeight:600, cursor:"pointer", transition:"all 0.14s" }}>{q2.label}</button>
            ))}
          </div>
        </div>

        <div style={{ marginBottom:20 }}>
          <div style={{ fontFamily:F, fontSize:10.5, fontWeight:600, color:"#B0A898", letterSpacing:0.8, textTransform:"uppercase", marginBottom:7 }}>Priority</div>
          <div style={{ display:"flex", gap:6 }}>
            {[["normal","Normal","#5DBE7A"],["high","High","#E8705A"]].map(([p,lbl,col])=>(
              <button key={p} onClick={()=>setPri(p)} style={{ padding:"5px 16px", borderRadius:20, border:`1.5px solid ${priority===p?col:"#E5DDD5"}`, background:priority===p?col:"#fff", color:priority===p?"#fff":"#888", fontFamily:F, fontSize:12, fontWeight:600, cursor:"pointer", transition:"all 0.14s" }}>{lbl}</button>
            ))}
          </div>
        </div>

        <button onClick={doAdd} style={{ width:"100%", padding:14, background:q.color, border:"none", borderRadius:14, color:q.textOnColor, fontSize:14.5, fontWeight:700, fontFamily:F, cursor:"pointer", boxShadow:`0 5px 18px ${q.color}55`, transition:"transform 0.14s" }}
          onMouseEnter={e=>e.currentTarget.style.transform="translateY(-1px)"} onMouseLeave={e=>e.currentTarget.style.transform="translateY(0)"}>
          Add to {Q[targetQ].label}
        </button>
      </div>
    </div>
  );
}

// ─── HomeScreen ───────────────────────────────────────────────────────────────

function HomeScreen({ tasks, onOpenFolder, onAddTask, onGoProfile }) {
  const allTasks = Object.values(tasks).flat();
  const todayStr = new Date().toISOString().split('T')[0];
  const todayTasks = allTasks.filter(t => t.created_at && t.created_at.startsWith(todayStr));
  
  const totalDone = todayTasks.filter(t=>t.done).length;
  const totalAll  = todayTasks.length;
  const pct       = totalAll > 0 ? Math.round((totalDone/totalAll)*100) : 0;
  const urgent    = tasks.do.filter(t=>!t.done).length;

  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", background:"#F2EDE8", overflowY:"auto" }}>

      {/* Top bar */}
      <div style={{ padding:"14px 20px 12px", display:"flex", justifyContent:"space-between", alignItems:"center", flexShrink:0 }}>
        <div>
          <div style={{ fontFamily:F, fontSize:24, fontWeight:700, color:"#1A1A1A", lineHeight:1.1 }}>EisenDo</div>
          <div style={{ fontFamily:F, fontSize:12, fontStyle:"italic", color:"#B0A090", marginTop:2 }}>
            {urgent > 0 ? `${urgent} urgent task${urgent>1?"s":""} need attention` : "All clear for now"}
          </div>
        </div>
        <button onClick={onGoProfile} style={{ width:38, height:38, borderRadius:"50%", background:"#1A1A1A", border:"none", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", boxShadow:"0 3px 10px rgba(0,0,0,0.22)" }}>
          <User s={16} c="#fff"/>
        </button>
      </div>

      {/* Progress bar row */}
      <div style={{ margin:"0 20px 16px", background:"#fff", borderRadius:14, padding:"13px 16px", boxShadow:"0 1px 6px rgba(0,0,0,0.06)", flexShrink:0, position:"relative", overflow:"hidden" }}>
        <Grain opacity={0.025}/>
        <div style={{ display:"flex", justifyContent:"space-between", marginBottom:8, position:"relative", zIndex:1 }}>
          <div style={{ fontFamily:F, fontSize:11, fontStyle:"italic", color:"#B0A090" }}>Daily Progress</div>
          <div style={{ fontFamily:F, fontSize:11, fontWeight:700, color:"#1A1A1A" }}>{pct}%  ·  {totalDone}/{totalAll}</div>
        </div>
        <div style={{ height:5, background:"#EDE8E0", borderRadius:3, overflow:"hidden", position:"relative", zIndex:1 }}>
          <div style={{ height:"100%", borderRadius:3, width:`${pct}%`, background:"linear-gradient(90deg,#E8705A,#E8D06A)", transition:"width 0.6s ease" }}/>
        </div>
      </div>

      {/* Stacked folders label */}
      <div style={{ padding:"0 20px 10px", flexShrink:0 }}>
        <div style={{ fontFamily:F, fontSize:10.5, fontWeight:600, color:"#C0B0A0", letterSpacing:0.9, textTransform:"uppercase", fontStyle:"italic" }}>Tap a folder to open</div>
      </div>

      {/* THE STACKED FOLDERS */}
      <div style={{ padding:"0 16px 100px", flex:1 }}>
        <FolderStack tasks={tasks} onOpenFolder={onOpenFolder}/>
      </div>

      {/* FAB */}
      <button onClick={()=>onAddTask("do")} style={{ position:"absolute", bottom:78, right:18, width:50, height:50, borderRadius:"50%", background:"#1A1A1A", border:"none", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", boxShadow:"0 5px 20px rgba(0,0,0,0.28)", transition:"transform 0.18s cubic-bezier(0.34,1.56,0.64,1)", zIndex:10 }}
        onMouseEnter={e=>e.currentTarget.style.transform="scale(1.12) rotate(45deg)"} onMouseLeave={e=>e.currentTarget.style.transform="scale(1) rotate(0)"}>
        <Plus s={18} c="#fff"/>
      </button>
    </div>
  );
}

// ─── FolderScreen ─────────────────────────────────────────────────────────────

function FolderScreen({ quadrant, tasks, onToggle, onDelete, onAddTask, onBack }) {
  const q       = Q[quadrant];
  const pending = tasks.filter(t=>!t.done);
  const done    = tasks.filter(t=>t.done);
  const isLight = q.id === "schedule" || q.id === "delegate";

  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", background:q.light }}>
      {/* Header */}
      <div style={{ background:q.color, padding:"16px 18px 0", flexShrink:0, position:"relative", overflow:"hidden" }}>
        <Grain opacity={0.055}/>
        <button onClick={onBack} style={{ background:"rgba(255,255,255,0.22)", border:"none", borderRadius:9, padding:"5px 11px", cursor:"pointer", marginBottom:12, display:"inline-flex", alignItems:"center", gap:4, fontFamily:F, fontSize:12.5, fontWeight:600, color:q.textOnColor, position:"relative", zIndex:1 }}>
          <Back s={13} c={q.textOnColor}/>Back
        </button>
        <div style={{ fontFamily:F, fontSize:32, fontWeight:700, color:q.textOnColor, lineHeight:1, marginBottom:3, position:"relative", zIndex:1 }}>{q.label}</div>
        <div style={{ fontFamily:F, fontSize:12, fontStyle:"italic", color:q.textOnColor, opacity:0.65, marginBottom:14, position:"relative", zIndex:1 }}>{q.description}</div>
        <div style={{ display:"flex", gap:9, marginBottom:0, position:"relative", zIndex:1 }}>
          {[["Pending",pending.length],["Done",done.length]].map(([lbl,val])=>(
            <div key={lbl} style={{ background:"rgba(255,255,255,0.22)", borderRadius:10, padding:"7px 14px" }}>
              <div style={{ fontFamily:F, fontSize:20, fontWeight:700, color:q.textOnColor }}>{val}</div>
              <div style={{ fontFamily:F, fontSize:10, fontStyle:"italic", color:q.textOnColor, opacity:0.7 }}>{lbl}</div>
            </div>
          ))}
        </div>
        <div style={{ height:20, background:q.light, borderRadius:"16px 16px 0 0", marginTop:14, marginLeft:-18, marginRight:-18 }}/>
      </div>

      {/* Tasks */}
      <div style={{ flex:1, overflowY:"auto", padding:"4px 16px 80px",
        backgroundImage:`repeating-linear-gradient(transparent, transparent 30px, ${q.mid}55 31px)`,
        backgroundSize:"100% 31px", backgroundPositionY:"18px" }}>
        {pending.length===0 && done.length===0 ? (
          <div style={{ textAlign:"center", padding:"70px 20px", animation:"fadeInUp 0.4s ease-out" }}>
            <div style={{ fontSize:54, marginBottom:20, filter:"drop-shadow(0 4px 10px rgba(0,0,0,0.1))" }}>
              {q.id==="do"?"🔥":q.id==="schedule"?"📅":q.id==="delegate"?"🤝":"✨"}
            </div>
            <div style={{ fontFamily:F, fontSize:22, fontWeight:700, color:q.dark }}>All caught up!</div>
            <div style={{ fontFamily:F, fontSize:13, color:q.dark, opacity:0.6, marginTop:8, lineHeight:1.4 }}>No tasks here right now.<br/>Enjoy your peace of mind or add a new one.</div>
          </div>
        ) : (
          <>
            {pending.map(t=><TaskCard key={t.id} task={t} quadrant={quadrant} onToggle={onToggle} onDelete={onDelete}/>)}
            {done.length > 0 && <>
              <div style={{ fontFamily:F, fontSize:10.5, fontWeight:600, fontStyle:"italic", color:"#C0B0A0", margin:"12px 0 7px", letterSpacing:0.8, textTransform:"uppercase" }}>Completed</div>
              {done.map(t=><TaskCard key={t.id} task={t} quadrant={quadrant} onToggle={onToggle} onDelete={onDelete}/>)}
            </>}
          </>
        )}
      </div>

      {/* FAB */}
      <button onClick={()=>onAddTask(quadrant)} style={{ position:"absolute", bottom:18, right:18, width:50, height:50, borderRadius:"50%", background:q.color, border:"none", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", boxShadow:`0 5px 20px ${q.color}77`, transition:"transform 0.18s cubic-bezier(0.34,1.56,0.64,1)", zIndex:10 }}
        onMouseEnter={e=>e.currentTarget.style.transform="scale(1.12) rotate(45deg)"} onMouseLeave={e=>e.currentTarget.style.transform="scale(1) rotate(0)"}>
        <Plus s={18} c={q.textOnColor}/>
      </button>
    </div>
  );
}

// ─── ProfileScreen ────────────────────────────────────────────────────────────

function ProfileScreen({ tasks, earnedBadges, onSettings, onBack }) {
  const { user, profile, updateProfile } = useAuth();
  const [vibe, setVibe]         = useState(profile?.status || "Focused");
  const [showVibes, setVibes]   = useState(false);
  
  const [name, setName] = useState(profile?.display_name || user?.email || "Alex Rivera");
  const [tagline, setTagline] = useState(profile?.tagline || "Productivity enthusiast");
  const [isEditing, setIsEditing] = useState(false);

  const uploadAvatar = async (e) => {
    const file = e.target.files?.[0];
    if (!file || !user) return;
    const { data, error } = await supabase.storage.from('avatars').upload(`${user.id}_${Date.now()}`, file);
    if (!error && data) {
       const url = supabase.storage.from('avatars').getPublicUrl(data.path).data.publicUrl;
       updateProfile({ avatar_url: url });
    }
  };

  const handleSave = () => {
     updateProfile({ display_name: name, tagline: tagline, status: vibe });
     setIsEditing(false);
  };
  
  const allTasks = Object.values(tasks).flat();
  const totalDone  = allTasks.filter(t=>t.done).length;
  const totalAll   = allTasks.length;
  const urgentDone = tasks.do?.filter(t=>t.done).length || 0;

  const weekData = Array.from({length: 7}).map((_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    const dayStr = d.toLocaleDateString('en-US', { weekday: 'short' })[0]; 
    const dateStr = d.toISOString().split('T')[0];
    const qCount = qId => allTasks.filter(t => t.created_at?.startsWith(dateStr) && t.done && t.quadrant === qId).length;
    const total = allTasks.filter(t => t.created_at?.startsWith(dateStr) && t.done).length;
    return { day: dayStr, do: qCount('do'), schedule: qCount('schedule'), delegate: qCount('delegate'), eliminate: qCount('eliminate'), total };
  });
  const maxVal = Math.max(...weekData.map(d=>d.total), 4);

  return (
    <div style={{ height:"100%", overflowY:"auto", background:"#F2EDE8" }}>
      {/* Hero */}
      <div style={{ background:"#1A1A1A", padding:"16px 20px 26px", position:"relative", zIndex:10 }}>
        <div style={{ position:"absolute", inset:0, overflow:"hidden", pointerEvents:"none" }}>
          <div style={{ position:"absolute", top:-50, right:-50, width:160, height:160, borderRadius:"50%", background:"#9B89EC16" }}/>
          <div style={{ position:"absolute", bottom:-30, left:-20, width:110, height:110, borderRadius:"50%", background:"#E8D06A16" }}/>
          <Grain opacity={0.04}/>
        </div>

        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start" }}>
          <button onClick={onBack} style={{ background:"rgba(255,255,255,0.1)", border:"none", borderRadius:9, padding:"5px 11px", cursor:"pointer", marginBottom:18, display:"inline-flex", alignItems:"center", gap:4, fontFamily:F, fontSize:12.5, fontWeight:600, color:"#fff", position:"relative", zIndex:1 }}>
            <Back s={13} c="#fff"/>Back
          </button>
          <button onClick={onSettings} style={{ background:"rgba(255,255,255,0.1)", border:"none", borderRadius:"50%", width:30, height:30, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", position:"relative", zIndex:1 }}>
            <span style={{ fontSize:15 }}>⚙️</span>
          </button>
        </div>

        <div style={{ display:"flex", alignItems:"center", gap:13, position:"relative", zIndex:1 }}>
          <label style={{ width:58, height:58, borderRadius:"50%", background:"linear-gradient(135deg,#E8705A,#E8D06A)", display:"flex", alignItems:"center", justifyContent:"center", border:"2px solid rgba(255,255,255,0.12)", overflow:"hidden", position:"relative", cursor:"pointer" }}>
            {profile?.avatar_url ? <img src={profile.avatar_url} style={{width:"100%", height:"100%", objectFit:"cover"}} alt="avatar" /> : <User s={24} c="#fff"/>}
            <input type="file" accept="image/*" style={{display:"none"}} onChange={uploadAvatar}/>
          </label>
          <div style={{ flex: 1 }}>
            {isEditing ? (
              <div style={{ display:"flex", flexDirection:"column", gap:5, marginBottom:7 }}>
                <input value={name} onChange={e=>setName(e.target.value)} style={{ fontFamily:F, fontSize:16, fontWeight:700, background:"rgba(255,255,255,0.2)", color:"#fff", border:"none", borderRadius:6, padding:"2px 6px", outline:"none" }} />
                <input value={tagline} onChange={e=>setTagline(e.target.value)} style={{ fontFamily:F, fontSize:11, fontStyle:"italic", color:"#fff", background:"rgba(255,255,255,0.2)", border:"none", borderRadius:6, padding:"2px 6px", outline:"none" }} />
                <button onClick={handleSave} style={{ alignSelf:"flex-start", background:"#5DBE7A", color:"#fff", border:"none", borderRadius:12, padding:"3px 10px", fontSize:10, fontWeight:700, cursor:"pointer", marginTop:4 }}>Save</button>
              </div>
            ) : (
              <div onClick={() => setIsEditing(true)} style={{ cursor:"pointer" }}>
                <div style={{ fontFamily:F, fontSize:20, fontWeight:700, color:"#fff" }}>{profile?.display_name || user?.email || "Alex Rivera"}</div>
                <div style={{ fontFamily:F, fontSize:11.5, fontStyle:"italic", color:"#ffffff55", marginBottom:7 }}>{profile?.tagline || "Productivity enthusiast"}</div>
              </div>
            )}
            <div onClick={()=>setVibes(!showVibes)} style={{ display:"inline-flex", alignItems:"center", gap:6, background:"rgba(255,255,255,0.1)", borderRadius:20, padding:"4px 11px", cursor:"pointer", position:"relative" }}>
              <div style={{ width:6, height:6, borderRadius:"50%", background:"#5DBE7A" }}/>
              <span style={{ fontFamily:F, fontSize:12, color:"#fff", fontStyle:"italic" }}>{vibe}</span>
              <span style={{ color:"#ffffff44", fontSize:8 }}>▼</span>
              {showVibes && (
                <div onClick={e=>e.stopPropagation()} style={{ position:"absolute", top:"calc(100% + 7px)", left:0, zIndex:100, background:"#fff", borderRadius:13, padding:9, boxShadow:"0 8px 28px rgba(0,0,0,0.16)", display:"flex", flexWrap:"wrap", gap:5, width:210 }}>
                  {VIBES.map(v=>(
                    <button key={v} onClick={()=>{setVibe(v);setVibes(false); updateProfile({status:v});}} style={{ background:vibe===v?"#1A1A1A":"#F2EDE8", border:"none", borderRadius:20, padding:"4px 10px", cursor:"pointer", fontFamily:F, fontSize:11.5, color:vibe===v?"#fff":"#555" }}>{v}</button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      <div style={{ padding:"16px 20px 32px" }}>
        <div style={{ fontFamily:F, fontSize:17, fontWeight:700, color:"#1A1A1A", marginBottom:11 }}>Today's stats</div>
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:9, marginBottom:16 }}>
          {[
            { label:"Completed",     value:totalDone,  bg:"#EAF3FF", col:"#1A6FBF" },
            { label:"Streak",        value:`${profile?.streak || 0} days`, bg:"#FFF3E0", col:"#B05A00" },
            { label:"Urgent cleared",value:urgentDone, bg:"#FDF2F0", col:"#A02010" },
            { label:"Total tasks",   value:totalAll,   bg:"#F4F0FF", col:"#3D2A8A" },
          ].map((s,i)=>(
            <div key={i} style={{ background:s.bg, borderRadius:16, padding:"14px 15px", boxShadow:"0 1px 5px rgba(0,0,0,0.04)", position:"relative", overflow:"hidden" }}>
              <Grain opacity={0.025}/>
              <div style={{ fontFamily:F, fontSize:28, fontWeight:700, color:s.col, lineHeight:1 }}>{s.value}</div>
              <div style={{ fontFamily:F, fontSize:11, fontStyle:"italic", color:s.col, opacity:0.65, marginTop:4 }}>{s.label}</div>
            </div>
          ))}
        </div>

        {/* Chart */}
        <div style={{ background:"#fff", borderRadius:18, padding:"16px 16px 12px", boxShadow:"0 1px 6px rgba(0,0,0,0.05)", marginBottom:16, position:"relative", overflow:"hidden" }}>
          <Grain opacity={0.02}/>
          <div style={{ fontFamily:F, fontSize:14.5, fontWeight:700, color:"#1A1A1A", marginBottom:14, position:"relative", zIndex:1 }}>This Week</div>
          <div style={{ display:"flex", alignItems:"flex-end", gap:6, height:70, position:"relative", zIndex:1 }}>
            {weekData.map((d,i)=>{
              const isToday = i===6;
              const h = (val) => Math.max(0, (val/maxVal)*56);
              return (
                <div key={i} style={{ flex:1, display:"flex", flexDirection:"column", alignItems:"center", gap:4 }}>
                  {isToday && <div style={{ fontFamily:F, fontSize:10, fontWeight:700, color:"#1A1A1A" }}>{d.total}</div>}
                  <div style={{ width:"100%", height:56, position:"relative", display:"flex", flexDirection:"column", justifyContent:"flex-end" }}>
                    {d.total === 0 && <div style={{ width:"100%", height:4, background:"#EBE6E0", borderRadius:2 }} />}
                    {['eliminate','delegate','schedule','do'].map(qId => {
                      if (d[qId] === 0) return null;
                      return <div key={qId} style={{ width:"100%", height: h(d[qId]), background: Q[qId]?.color || "#ccc", borderBottom:"1px solid #fff", borderRadius:2, opacity:isToday?1:0.7 }} />
                    })}
                  </div>
                  <span style={{ fontFamily:F, fontSize:9.5, color:isToday?"#1A1A1A":"#CCC", fontWeight:isToday?700:400 }}>{d.day}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Badges */}
        <div style={{ fontFamily:F, fontSize:14.5, fontWeight:700, color:"#1A1A1A", marginBottom:11 }}>Badges</div>
        <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
          {(!earnedBadges || earnedBadges.length === 0) && <div style={{ fontFamily:F, fontSize:13, fontStyle:"italic", color:"#888" }}>Complete more tasks to earn badges!</div>}
          {earnedBadges?.map((b,i)=>(
            <div key={i} style={{ background:"#fff", borderRadius:14, padding:"12px 14px", display:"flex", alignItems:"center", gap:12, boxShadow:"0 1px 5px rgba(0,0,0,0.04)", position:"relative", overflow:"hidden" }}>
              <Grain opacity={0.02}/>
              <div style={{ width:40, height:40, borderRadius:12, background:"#F2EDE8", display:"flex", alignItems:"center", justifyContent:"center", fontFamily:F, fontSize:13, fontWeight:700, fontStyle:"italic", color:"#C8A870", flexShrink:0 }}>{b.abbr}</div>
              <div>
                <div style={{ fontFamily:F, fontSize:13, fontWeight:700, color:"#1A1A1A" }}>{b.label}</div>
                <div style={{ fontFamily:F, fontSize:11, fontStyle:"italic", color:"#BBB", marginTop:2 }}>{b.desc}</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

// ─── BottomNav ────────────────────────────────────────────────────────────────

function BottomNav({ screen, onNavigate }) {
  return (
    <div style={{ position:"absolute", bottom:0, left:0, right:0, background:"#fff", borderTop:"1px solid #EDE8E0", display:"flex", justifyContent:"space-around", padding:"9px 0 17px", boxShadow:"0 -2px 14px rgba(0,0,0,0.04)", zIndex:50 }}>
      {[{id:"home",label:"Home",I:HomeI},{id:"profile",label:"Profile",I:User}].map(({id,label,I})=>{
        const active = screen===id;
        return (
          <button key={id} onClick={()=>onNavigate(id)} style={{ background:active?"#F2EDE8":"none", border:"none", cursor:"pointer", display:"flex", flexDirection:"column", alignItems:"center", gap:3, padding:"5px 26px", borderRadius:12, transition:"background 0.14s" }}>
            <I s={17} c={active?"#1A1A1A":"#CCC"}/>
            <span style={{ fontFamily:F, fontSize:10, fontStyle:"italic", fontWeight:active?700:500, color:active?"#1A1A1A":"#CCC", letterSpacing:0.2 }}>{label}</span>
          </button>
        );
      })}
    </div>
  );
}

// ─── App ──────────────────────────────────────────────────────────────────────

export default function EisenDoApp() {
  const { user, profile, loading: authLoading } = useAuth();
  const { tasks, loading, addTask, toggleTask, deleteTask } = useTasks();
  const { earnedBadges, checkAndAwardBadges } = useBadges(tasks);
  
  useEffect(() => { checkAndAwardBadges(); }, [tasks]);

  const [screen,   setScreen]  = useState("home");
  const [folder,   setFolder]  = useState(null);
  const [modal,    setModal]   = useState(false);
  const [modalQ,   setModalQ]  = useState("do");

  const openFolder = q => { setFolder(q); setScreen("folder"); };
  const openAdd    = q => { setModalQ(q); setModal(true); };

  const handleAdd    = (task, q) => addTask(task.title, q, task.due);
  const handleToggle = (q, id)   => {
    const current = tasks[q].find(t => t.id === id)?.done;
    toggleTask(q, id, current);
  };
  const handleDelete = (q, id)   => deleteTask(q, id);

  const statusBg   = (!user || screen==="home") ? "#F2EDE8" : screen==="folder" ? Q[folder||"do"].color : "#1A1A1A";
  const statusText = (!user || screen==="home") ? "#1A1A1A" : "#fff";

  if (loading || authLoading) {
    return (
      <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{background:#C0B4A8;}
        ::-webkit-scrollbar{width:0;}
        @keyframes shimmer{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
      `}</style>
      <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"radial-gradient(ellipse at 35% 25%, #D8CEC4 0%, #B0A498 100%)", padding:20 }}>
        <div style={{ width:380, height:755, borderRadius:50, background:"#F2EDE8", boxShadow:"0 36px 90px rgba(0,0,0,0.36), 0 0 0 1.5px #A09080, inset 0 0 0 9px #1A1A1A", display:"flex", flexDirection:"column", padding:"60px 20px 20px" }}>
          <SkeletonLoader style={{ height:40, width:140, marginBottom:20 }} />
          <SkeletonLoader style={{ height:80, width:"100%", borderRadius:16, marginBottom:20 }} />
          <div style={{ flex:1, display:"flex", flexDirection:"column", gap:16, marginTop:20 }}>
            {[1,2,3,4].map(i=><SkeletonLoader key={i} style={{ height:120, width:"100%", borderRadius:20 }} />)}
          </div>
        </div>
      </div>
      </>
    );
  }

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Lora:ital,wght@0,400;0,500;0,600;0,700;1,400;1,500;1,600&display=swap');
        *{box-sizing:border-box;margin:0;padding:0;}
        body{background:#C0B4A8;}
        ::-webkit-scrollbar{width:0;}
        @keyframes fadeInUp{from{opacity:0;transform:translateY(16px);}to{opacity:1;transform:translateY(0);}}
        @keyframes slideUp{from{transform:translateY(100%);opacity:0;}to{transform:translateY(0);opacity:1;}}
        @keyframes shimmer{0%{transform:translateX(-100%)}100%{transform:translateX(100%)}}
        button{-webkit-tap-highlight-color:transparent;}
      `}</style>

      <div style={{ minHeight:"100vh", display:"flex", alignItems:"center", justifyContent:"center", background:"radial-gradient(ellipse at 35% 25%, #D8CEC4 0%, #B0A498 100%)", padding:20 }}>
        {/* Phone shell */}
        <div style={{ width:380, height:755, borderRadius:50, background:"#F2EDE8", boxShadow:"0 36px 90px rgba(0,0,0,0.36), 0 0 0 1.5px #A09080, inset 0 0 0 9px #1A1A1A", overflow:"hidden", position:"relative", display:"flex", flexDirection:"column" }}>

          {/* Status bar */}
          <div style={{ height:44, flexShrink:0, background:statusBg, display:"flex", alignItems:"center", justifyContent:"space-between", padding:"0 24px", transition:"background 0.28s ease" }}>
            <span style={{ fontFamily:F, fontSize:12, fontWeight:600, color:statusText }}>9:41</span>
            <div style={{ width:116, height:28, background:"#111", borderRadius:"0 0 18px 18px", position:"absolute", left:"50%", transform:"translateX(-50%)", top:0 }}/>
            <span style={{ fontFamily:F, fontSize:11, fontWeight:600, color:statusText, letterSpacing:2 }}>···</span>
          </div>

          {/* Content */}
          <div style={{ flex:1, position:"relative", overflow:"hidden" }}>
            <ErrorBoundary>
              {!user ? <LoginScreen /> :
               !profile?.username ? <OnboardingScreen /> :
               <>
                 {screen==="home"    && <HomeScreen   tasks={tasks} onOpenFolder={openFolder} onAddTask={openAdd} onGoProfile={()=>setScreen("profile")}/>}
                 {screen==="folder"  && folder && <FolderScreen quadrant={folder} tasks={tasks[folder]} onToggle={id=>handleToggle(folder,id)} onDelete={id=>handleDelete(folder,id)} onAddTask={openAdd} onBack={()=>setScreen("home")}/>}
                 {screen==="profile" && <ProfileScreen tasks={tasks} earnedBadges={earnedBadges} onBack={()=>setScreen("home")} onSettings={()=>setScreen("settings")}/>}
                 {screen==="settings"&& <SettingsScreen onBack={()=>setScreen("profile")}/>}
                 {screen!=="folder"  && screen!=="settings" && <BottomNav screen={screen} onNavigate={s=>setScreen(s)}/>}
               </>
              }
            </ErrorBoundary>
          </div>
        </div>
      </div>

      {modal && <AddTaskModal quadrant={modalQ} onAdd={handleAdd} onClose={()=>setModal(false)}/>}
    </>
  );
}
