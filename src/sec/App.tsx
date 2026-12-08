import React, { useEffect, useState } from "react";
import { createClient, SupabaseClient } from "@supabase/supabase-js";

const SUPABASE_URL = "https://dusilmtfeymgwreotfnb.supabase.co";

interface PinItem {
  id: string;
  user_id: string;
  title: string;
  url: string | null;
  notes: string;
  tag: string;
  created_at: string;
  updated_at: string;
}

export default function App() {
  const envKey = (import.meta as unknown as { env?: Record<string, string> }).env
    ?.VITE_SUPABASE_PUBLISHABLE_KEY ?? "";

  const [publishableKey, setPublishableKey] = useState<string>(() => {
    return envKey || localStorage.getItem("pincraft_pub_key") || "";
  });
  const [client, setClient] = useState<SupabaseClient | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [authMode, setAuthMode] = useState<"login" | "signup">("login");
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | null>(null);
  const [items, setItems] = useState<PinItem[]>([]);
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [tag, setTag] = useState("General");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    if (!publishableKey.trim()) {
      setClient(null);
      return;
    }
    const sb = createClient(SUPABASE_URL, publishableKey.trim());
    setClient(sb);

    sb.auth.getSession().then(({ data }) => {
      const u = data.session?.user ?? null;
      setUserId(u?.id ?? null);
      setUserEmail(u?.email ?? null);
    });

    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      const u = session?.user ?? null;
      setUserId(u?.id ?? null);
      setUserEmail(u?.email ?? null);
    });

    return () => {
      sub.subscription.unsubscribe();
    };
  }, [publishableKey]);

  async function loadItems(activeClient: SupabaseClient) {
    const { data, error } = await activeClient
      .from("items")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) {
      setStatus(error.message);
      return;
    }
    setItems((data as PinItem[]) ?? []);
  }

  useEffect(() => {
    if (client && userId) {
      loadItems(client);
    } else {
      setItems([]);
    }
  }, [client, userId]);

  function saveKey(val: string) {
    setPublishableKey(val);
    localStorage.setItem("pincraft_pub_key", val.trim());
  }

  async function handleAuth(e: React.FormEvent) {
    e.preventDefault();
    if (!client) return;
    setStatus("");

    if (authMode === "signup") {
      const { error } = await client.auth.signUp({ email, password });
      setStatus(error ? error.message : "Check your email to confirm (if enabled), then sign in.");
    } else {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) setStatus(error.message);
    }
  }

  async function handleAddPin(e: React.FormEvent) {
    e.preventDefault();
    if (!client || !userId || !title.trim()) return;
    setStatus("");

    const { error } = await client.from("items").insert({
      user_id: userId,
      title: title.trim(),
      url: url.trim() || null,
      tag: tag.trim() || "General",
      notes: notes.trim(),
    });

    if (error) {
      setStatus(error.message);
      return;
    }

    setTitle("");
    setUrl("");
    setNotes("");
    await loadItems(client);
  }

  async function handleDelete(id: string) {
    if (!client) return;
    const { error } = await client.from("items").delete().eq("id", id);
    if (error) {
      setStatus(error.message);
      return;
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
  }

  async function handleSignOut() {
    if (!client) return;
    await client.auth.signOut();
  }

  return (
    <div style={{ maxWidth: 680, margin: "0 auto", padding: 20, fontFamily: "system-ui, sans-serif" }}>
      <h1>PinCraft</h1>
      <p style={{ color: "#555" }}>Connected to: {SUPABASE_URL}</p>

      {!publishableKey.trim() && (
        <div style={{ padding: 14, border: "1px solid #ddd", borderRadius: 8, marginBottom: 20 }}>
          <label style={{ display: "block", fontWeight: 600, marginBottom: 6 }}>
            Supabase Publishable Key (sb_publishable_...)
          </label>
          <input
            type="text"
            placeholder="Paste sb_publishable_... key"
            value={publishableKey}
            onChange={(e) => saveKey(e.target.value)}
            style={{ width: "100%", padding: 10, boxSizing: "border-box" }}
          />
        </div>
      )}

      {status && (
        <p style={{ padding: 10, background: "#f4f4f4", borderRadius: 6 }}>{status}</p>
      )}

      {!userId ? (
        <form onSubmit={handleAuth} style={{ display: "flex", flexDirection: "column", gap: 10, maxWidth: 380 }}>
          <h2>{authMode === "login" ? "Sign In" : "Create Account"}</h2>
          <input
            type="email"
            required
            placeholder="Email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            style={{ padding: 10 }}
          />
          <input
            type="password"
            required
            placeholder="Password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            style={{ padding: 10 }}
          />
          <button type="submit" style={{ padding: 10, fontWeight: 600 }}>
            {authMode === "login" ? "Sign In" : "Sign Up"}
          </button>
          <button
            type="button"
            onClick={() => setAuthMode(authMode === "login" ? "signup" : "login")}
            style={{ padding: 8, background: "transparent", border: "none", textDecoration: "underline" }}
          >
            {authMode === "login" ? "Need an account? Sign up" : "Already have an account? Sign in"}
          </button>
        </form>
      ) : (
        <div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
            <span>Signed in as <strong>{userEmail}</strong></span>
            <button onClick={handleSignOut} style={{ padding: "6px 12px" }}>Sign Out</button>
          </div>

          <form onSubmit={handleAddPin} style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 24 }}>
            <input
              type="text"
              required
              placeholder="Pin title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              style={{ padding: 10 }}
            />
            <input
              type="url"
              placeholder="Link URL (optional)"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              style={{ padding: 10 }}
            />
            <input
              type="text"
              placeholder="Tag (default: General)"
              value={tag}
              onChange={(e) => setTag(e.target.value)}
              style={{ padding: 10 }}
            />
            <textarea
              placeholder="Notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={3}
              style={{ padding: 10 }}
            />
            <button type="submit" style={{ padding: 10, fontWeight: 600 }}>Save Pin</button>
          </form>

          <h2>Saved Pins ({items.length})</h2>
          <ul style={{ listStyle: "none", padding: 0, display: "flex", flexDirection: "column", gap: 12 }}>
            {items.map((item) => (
              <li key={item.id} style={{ border: "1px solid #e2e2e2", borderRadius: 8, padding: 12 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong>{item.title}</strong>
                  <button onClick={() => handleDelete(item.id)}>Delete</button>
                </div>
                <div style={{ fontSize: 12, color: "#666", marginTop: 4 }}>Tag: {item.tag}</div>
                {item.url && (
                  <div style={{ marginTop: 6 }}>
                    <a href={item.url} target="_blank" rel="noreferrer">{item.url}</a>
                  </div>
                )}
                {item.notes && <p style={{ marginTop: 6, marginBottom: 0 }}>{item.notes}</p>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
