import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n.js";
import { WA, WEBSITE } from "./data.js";

const reduced = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---- fade-up on scroll: marks matching elements with .rv, adds .in when they enter the screen ---- */
const REVEAL = ["section .head", ".cat", ".pkg", ".area", ".care > div", ".hotel", ".season > *", ".rv-wrap", ".faq details", ".india-card", ".plan .wrap > *"].join(",");
export function useReveal(active) {
  useEffect(() => {
    if (!active || reduced() || !("IntersectionObserver" in window)) return;   // content stays visible without it
    const io = new IntersectionObserver((entries) => entries.forEach((e) => {
      if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
    }), { threshold: 0.1, rootMargin: "0px 0px -5% 0px" });
    const seen = new WeakSet();
    const scan = () => document.querySelectorAll(REVEAL).forEach((el) => {
      if (seen.has(el)) return;
      seen.add(el);
      const sibs = el.parentElement ? [...el.parentElement.children].filter((c) => c.matches(REVEAL)) : [el];
      el.style.setProperty("--d", Math.min(sibs.indexOf(el), 5) * 90 + "ms");   // stagger neighbours
      el.classList.add("rv");
      io.observe(el);
    });
    scan();
    const mo = new MutationObserver(scan);   // packages load later / filters change
    mo.observe(document.querySelector("main") || document.body, { childList: true, subtree: true });
    return () => { io.disconnect(); mo.disconnect(); };
  }, [active]);
}

/* ---- thin progress bar at the very top ---- */
export function ScrollProgress() {
  const ref = useRef(null);
  useEffect(() => {
    const f = () => {
      const h = document.documentElement;
      const p = h.scrollTop / Math.max(1, h.scrollHeight - h.clientHeight);
      if (ref.current) ref.current.style.transform = `scaleX(${Math.min(1, Math.max(0, p))})`;
    };
    f();
    window.addEventListener("scroll", f, { passive: true });
    window.addEventListener("resize", f);
    return () => { window.removeEventListener("scroll", f); window.removeEventListener("resize", f); };
  }, []);
  return <div className="progress" aria-hidden="true"><i ref={ref} /></div>;
}

/* ---- scrolling ribbon of famous places ---- */
const SPOTS = ["Burj Khalifa", "Desert Safari", "Dhow Cruise", "Palm Jumeirah", "Dubai Mall", "Museum of the Future", "Global Village",
  "Sheikh Zayed Grand Mosque", "Louvre Abu Dhabi", "Dubai Marina", "Gold Souk", "Hatta"];
export function Marquee() {
  const t = useT();
  const items = SPOTS.map((s) => t(s));
  return (
    <div className="marquee" aria-hidden="true">
      <div className="track">{[...items, ...items].map((s, k) => <span key={k}>{s}</span>)}</div>
    </div>
  );
}

/* ---- floating WhatsApp + back to top ---- */
export function FloatingActions() {
  const t = useT();
  const [top, setTop] = useState(false);
  useEffect(() => {
    const f = () => setTop(window.scrollY > 700);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  const href = `${WA}?text=${encodeURIComponent(t("Hello SFM Travels, I would like to plan a Dubai trip."))}`;
  return (
    <div className="fab-wrap">
      <button type="button" className={"fab fab-top" + (top ? " show" : "")} aria-label={t("Back to top")} tabIndex={top ? 0 : -1}
        onClick={() => window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" })}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
      </button>
      <a className="fab fab-wa" href={href} target="_blank" rel="noreferrer" aria-label={t("Chat on WhatsApp")}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /></svg>
        <span>{t("WhatsApp")}</span>
      </a>
    </div>
  );
}

/* ---- link to the India website ---- */
const PLACES = ["Golden Triangle", "Kashmir", "Kerala backwaters", "Goa"];
export function IndiaBanner() {
  const t = useT();
  return (
    <section id="india" className="india"><div className="wrap">
      <div className="india-card">
        <div>
          <span className="eyebrow">{t("More from SFM Travels")}</span>
          <h2>{t("Exploring India too?")}</h2>
          <p>{t("We also plan holidays across India. Visit our India website for Golden Triangle tours, Kashmir snow escapes, Kerala houseboats and Goa beach holidays.")}</p>
          <p className="places">{PLACES.map((p) => <span key={p}>{t(p)}</span>)}</p>
          <a className="btn" href={WEBSITE} target="_blank" rel="noreferrer">{t("Visit our India website")}</a>
        </div>
      </div>
    </div></section>
  );
}
