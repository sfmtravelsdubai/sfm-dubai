import { useEffect, useState } from "react";
import { useT } from "./i18n.js";

// The inline script in index.html sets <html data-theme> before the first paint (saved choice, else the device setting).
const KEY = "sfm-theme";
const root = document.documentElement;
const saved = () => { try { return localStorage.getItem(KEY); } catch { return null; } };

export function ThemeToggle() {
  const t = useT();
  const [dark, setDark] = useState(root.dataset.theme === "dark");
  useEffect(() => { root.dataset.theme = dark ? "dark" : "light"; }, [dark]);
  // until the visitor picks a theme, keep following the device
  useEffect(() => {
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const f = (e) => { if (!saved()) setDark(e.matches); };
    mq.addEventListener("change", f);
    return () => mq.removeEventListener("change", f);
  }, []);
  const toggle = () => {
    try { localStorage.setItem(KEY, dark ? "light" : "dark"); } catch {}
    setDark(!dark);
  };
  const label = t(dark ? "Switch to light mode" : "Switch to dark mode");
  return (
    <button type="button" className="theme-btn" aria-label={label} title={label} onClick={toggle}>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {dark
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></>
          : <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11Z" />}
      </svg>
    </button>
  );
}
