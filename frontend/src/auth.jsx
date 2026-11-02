import { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";

// Small fetch wrapper: JSON in/out, cookies are sent automatically, errors carry the server's message.
export async function api(path, { method = "GET", body } = {}) {
  const r = await fetch(path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : undefined,
    body: body ? JSON.stringify(body) : undefined,
  });
  let data = null;
  try { data = await r.json(); } catch { /* empty body */ }
  if (!r.ok) {
    const d = data && data.detail;
    const e = new Error(typeof d === "string" ? d : Array.isArray(d) ? "Please check the details you entered." : "Something went wrong. Please try again.");
    e.status = r.status;
    throw e;
  }
  return data;
}

const AuthCtx = createContext(null);
export const useAuth = () => useContext(AuthCtx);

let gsiPromise = null;
export function loadGoogle() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google);
  if (!gsiPromise) {
    gsiPromise = new Promise((resolve) => {
      const s = document.createElement("script");
      s.src = "https://accounts.google.com/gsi/client";
      s.async = true;
      s.onload = () => resolve(window.google);
      s.onerror = () => { gsiPromise = null; resolve(null); };
      document.head.appendChild(s);
    });
  }
  return gsiPromise;
}

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [googleId, setGoogleId] = useState("");
  const [phoneLogin, setPhoneLogin] = useState(false);
  const [smsTest, setSmsTest] = useState(false);
  const [modal, setModal] = useState(null);   // null | { mode: "login" | "signup" }
  const thenRef = useRef(null);               // what to do right after a successful login

  useEffect(() => {
    api("/api/session").then((d) => setUser(d.user)).catch(() => setUser(null)).finally(() => setReady(true));
    api("/api/config").then((c) => { setGoogleId(c.google_client_id || ""); setPhoneLogin(!!c.phone_login); setSmsTest(!!c.sms_test_mode); }).catch(() => {});
  }, []);

  const openAuth = useCallback((mode = "login", then = null) => { thenRef.current = then; setModal({ mode }); }, []);
  const closeAuth = useCallback(() => { thenRef.current = null; setModal(null); }, []);

  const finish = (u) => {
    setUser(u);
    const fn = thenRef.current;
    thenRef.current = null;
    setModal(null);
    if (fn) setTimeout(fn, 0);
  };

  const value = {
    user, ready, googleId, phoneLogin, smsTest, modal, openAuth, closeAuth, setUser, completeLogin: finish,
    phoneRequest: (phone) => api("/api/auth/phone/request", { method: "POST", body: { phone } }),
    phoneVerify: (phone, code) => api("/api/auth/phone/verify", { method: "POST", body: { phone, code } }),
    login: async (email, password) => finish((await api("/api/auth/login", { method: "POST", body: { email, password } })).user),
    register: async (b) => finish((await api("/api/auth/register", { method: "POST", body: b })).user),
    googleLogin: async (credential) => finish((await api("/api/auth/google", { method: "POST", body: { credential } })).user),
    logout: async () => { try { await api("/api/auth/logout", { method: "POST" }); } catch { /* ignore */ } setUser(null); },
  };
  return <AuthCtx.Provider value={value}>{children}</AuthCtx.Provider>;
}
