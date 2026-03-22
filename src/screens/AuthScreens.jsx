import React, { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { supabase } from '../lib/supabase';

const F = "'Lora', serif";

export function LoginScreen() {
  const { signInWithGoogle, signInWithEmail } = useAuth();
  const [email, setEmail] = useState('');
  const [isSending, setIsSending] = useState(false);
  const [msg, setMsg] = useState(null);

  const handleMagicLink = async (e) => {
    e.preventDefault();
    if (!email) return;
    setIsSending(true);
    const { error } = await signInWithEmail(email);
    if (error) {
      setMsg({ type: 'error', text: error.message });
    } else {
      setMsg({ type: 'success', text: 'Magic link sent! Check your email.' });
    }
    setIsSending(false);
  };

  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", background:"#F2EDE8", padding:30, justifyContent:"center" }}>
      <div style={{ textAlign:"center", marginBottom:40 }}>
        <div style={{ fontSize:54, marginBottom:16 }}>✍️</div>
        <div style={{ fontFamily:F, fontSize:28, fontWeight:700, color:"#1A1A1A" }}>EisenDo</div>
        <div style={{ fontFamily:F, fontSize:14, fontStyle:"italic", color:"#888", marginTop:8 }}>Prioritize smarter.</div>
      </div>

      <button onClick={signInWithGoogle} style={{ display:"flex", alignItems:"center", justifyContent:"center", gap:10, width:"100%", padding:14, background:"#fff", border:"1px solid #E5DDD5", borderRadius:12, fontFamily:F, fontSize:15, fontWeight:600, color:"#1A1A1A", cursor:"pointer", marginBottom:20, boxShadow:"0 2px 5px rgba(0,0,0,0.02)" }}>
        <img src="https://upload.wikimedia.org/wikipedia/commons/5/53/Google_%22G%22_Logo.svg" alt="Google" width="18" height="18" />
        Continue with Google
      </button>

      <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:20 }}>
        <div style={{ flex:1, height:1, background:"#E5DDD5" }} />
        <div style={{ fontFamily:F, fontSize:11, color:"#A09888", fontWeight:600, textTransform:"uppercase" }}>OR EMAIL</div>
        <div style={{ flex:1, height:1, background:"#E5DDD5" }} />
      </div>

      <form onSubmit={handleMagicLink} style={{ display:"flex", flexDirection:"column", gap:12 }}>
        <input 
          type="email" 
          placeholder="Enter your email" 
          value={email} onChange={e=>setEmail(e.target.value)}
          required
          style={{ width:"100%", padding:14, border:"1px solid #E5DDD5", borderRadius:12, fontSize:15, fontFamily:F, background:"#FAFAF8", outline:"none" }}
        />
        <button type="submit" disabled={isSending} style={{ width:"100%", padding:14, background:"#1A1A1A", border:"none", borderRadius:12, color:"#fff", fontSize:15, fontWeight:700, fontFamily:F, cursor:isSending?"not-allowed":"pointer", opacity:isSending?0.7:1 }}>
          {isSending ? "Sending..." : "Send Magic Link"}
        </button>
      </form>

      {msg && (
        <div style={{ marginTop:20, padding:12, borderRadius:8, background:msg.type==="error"?"#FDF2F0":"#ECFDF0", color:msg.type==="error"?"#A02010":"#208040", fontFamily:F, fontSize:13, textAlign:"center" }}>
          {msg.text}
        </div>
      )}

      <div style={{ marginTop:"auto", textAlign:"center", fontFamily:F, fontSize:11, color:"#A09888" }}>
        By continuing, you agree to our <a href="/terms" style={{color:"#1A1A1A"}}>Terms</a> and <a href="/privacy" style={{color:"#1A1A1A"}}>Privacy Policy</a>.
      </div>
    </div>
  );
}

export function OnboardingScreen() {
  const { profile, updateProfile } = useAuth();
  const [username, setUsername] = useState('');
  const [err, setErr] = useState('');
  const [loading, setLoading] = useState(false);

  // Validation rules: 3-30 chars, alphanumeric + underscores
  const handleSave = async (e) => {
    e.preventDefault();
    setErr('');
    const val = username.trim();
    if (val.length < 3 || val.length > 30) return setErr('Username must be 3-30 characters.');
    if (!/^[a-zA-Z0-9_]+$/.test(val)) return setErr('Letters, numbers, and underscores only.');
    
    setLoading(true);
    // Real-time unique check is handled dynamically before, but we check right now
    const { data: isAvail, error: fnErr } = await supabase.rpc('is_username_available', { uname: val });
    
    if (fnErr || !isAvail) {
      setErr('Username is taken or unavailable.');
      setLoading(false);
      return;
    }

    await updateProfile({ username: val, display_name: val });
    setLoading(false);
  };

  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", background:"#F2EDE8", padding:30, justifyContent:"center" }}>
      <div style={{ textAlign:"center", marginBottom:40 }}>
        <div style={{ fontSize:54, marginBottom:16 }}>👋</div>
        <div style={{ fontFamily:F, fontSize:24, fontWeight:700, color:"#1A1A1A" }}>Welcome to EisenDo!</div>
        <div style={{ fontFamily:F, fontSize:14, color:"#666", marginTop:8 }}>What should we call you?</div>
      </div>

      <form onSubmit={handleSave} style={{ display:"flex", flexDirection:"column", gap:12 }}>
        <input 
          type="text" 
          placeholder="username" 
          value={username} onChange={e=>setUsername(e.target.value)}
          style={{ width:"100%", padding:14, border:"1px solid #E5DDD5", borderRadius:12, fontSize:15, fontFamily:F, background:"#FAFAF8", outline:"none", textAlign:"center" }}
        />
        {err && <div style={{ fontSize:12, color:"#A02010", fontFamily:F, textAlign:"center" }}>{err}</div>}
        <button type="submit" disabled={loading} style={{ width:"100%", padding:14, background:"#5DBE7A", border:"none", borderRadius:12, color:"#fff", fontSize:15, fontWeight:700, fontFamily:F, cursor:loading?"not-allowed":"pointer" }}>
          {loading ? "Saving..." : "Start planning"}
        </button>
      </form>
    </div>
  );
}

export function SettingsScreen({ onBack }) {
  const { user, profile, updateProfile, signOutLocal, signOutGlobal } = useAuth();
  const [username, setUsername] = useState(profile?.username || '');
  const [msg, setMsg] = useState('');

  const saveUsername = async () => {
    if (username === profile?.username) return;
    const { data: isAvail } = await supabase.rpc('is_username_available', { uname: username });
    if (!isAvail) return setMsg("Username taken.");
    await updateProfile({ username });
    setMsg("Username updated!");
    setTimeout(() => setMsg(''), 2000);
  };

  const handleDelete = async () => {
    if (window.confirm("This cannot be undone. All your tasks and data will be deleted. Proceed?")) {
      try {
        await supabase.functions.invoke('delete-account', {
           body: { user_id: user.id }
        });
        signOutLocal();
      } catch (e) {
         setMsg("Error deleting account.");
      }
    }
  };

  return (
    <div style={{ height:"100%", display:"flex", flexDirection:"column", background:"#F2EDE8", overflowY:"auto" }}>
      <div style={{ background:"#1A1A1A", padding:"16px 20px" }}>
        <button onClick={onBack} style={{ background:"rgba(255,255,255,0.1)", border:"none", borderRadius:9, padding:"5px 11px", cursor:"pointer", display:"inline-flex", alignItems:"center", gap:4, fontFamily:F, fontSize:12.5, fontWeight:600, color:"#fff" }}>
          Back
        </button>
        <div style={{ fontFamily:F, fontSize:24, fontWeight:700, color:"#fff", marginTop:16 }}>Settings</div>
      </div>

      <div style={{ padding:20 }}>
        {msg && <div style={{ marginBottom:14, padding:10, background:"rgba(93, 190, 122, 0.2)", color:"#208040", borderRadius:8, fontFamily:F, fontSize:13 }}>{msg}</div>}

        <div style={{ marginBottom:26 }}>
          <div style={{ fontFamily:F, fontSize:12, fontWeight:700, color:"#A09888", textTransform:"uppercase", letterSpacing:0.8, marginBottom:10 }}>Account</div>
          <div style={{ background:"#fff", borderRadius:12, padding:14, display:"flex", flexDirection:"column", gap:12 }}>
            <div>
              <div style={{ fontSize:10.5, color:"#888", fontFamily:F, fontWeight:600, marginBottom:4 }}>Email Address</div>
              <div style={{ fontSize:14, color:"#1A1A1A", fontFamily:F }}>{user?.email || "Signed in with Social"}</div>
            </div>
            <div>
              <div style={{ fontSize:10.5, color:"#888", fontFamily:F, fontWeight:600, marginBottom:4 }}>Username</div>
              <div style={{ display:"flex", gap:8 }}>
                <input value={username} onChange={e=>setUsername(e.target.value)} style={{ flex:1, padding:8, border:"1px solid #EEE", borderRadius:8, fontFamily:F, fontSize:13, outline:"none" }} />
                <button onClick={saveUsername} style={{ background:"#E8D06A", border:"none", borderRadius:8, padding:"0 12px", fontFamily:F, fontWeight:700, cursor:"pointer", color:"#3A2800" }}>Save</button>
              </div>
            </div>
          </div>
        </div>

        <div style={{ marginBottom:26 }}>
          <div style={{ fontFamily:F, fontSize:12, fontWeight:700, color:"#A09888", textTransform:"uppercase", letterSpacing:0.8, marginBottom:10 }}>Security</div>
          <div style={{ background:"#fff", borderRadius:12, overflow:"hidden", display:"flex", flexDirection:"column" }}>
            <button onClick={signOutLocal} style={{ background:"none", border:"none", borderBottom:"1px solid #F0EEEA", padding:16, textAlign:"left", fontFamily:F, fontSize:14, fontWeight:600, color:"#1A1A1A", cursor:"pointer" }}>Sign out of this device</button>
            <button onClick={signOutGlobal} style={{ background:"none", border:"none", padding:16, textAlign:"left", fontFamily:F, fontSize:14, fontWeight:600, color:"#1A1A1A", cursor:"pointer" }}>Sign out of all devices</button>
          </div>
        </div>

        <div>
          <div style={{ fontFamily:F, fontSize:12, fontWeight:700, color:"#A02010", textTransform:"uppercase", letterSpacing:0.8, marginBottom:10 }}>Danger Zone</div>
          <div style={{ background:"#FDF2F0", borderRadius:12, border:"1px solid rgba(232, 112, 90, 0.4)", padding:16 }}>
            <div style={{ fontFamily:F, fontSize:13, color:"#A02010", marginBottom:12, lineHeight:1.4 }}>Deleting your account is permanent and will remove all tasks and data instantly.</div>
            <button onClick={handleDelete} style={{ background:"#A02010", color:"#fff", border:"none", borderRadius:8, padding:"10px 16px", fontFamily:F, fontWeight:700, fontSize:13, cursor:"pointer" }}>Delete my account</button>
          </div>
        </div>
      </div>
    </div>
  );
}
