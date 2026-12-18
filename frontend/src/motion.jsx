import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n.js";
import { WA, IG, WEBSITE } from "./data.js";

const reduced = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/* ---- fade-up on scroll: marks matching elements with .rv, adds .in when they enter the screen ---- */
const REVEAL = ["section .head", ".rail li", ".bento li", ".seasons article", ".tips li", ".pkg", ".area", ".care > div", ".hotel", ".season > *", ".rv-wrap", ".faq details", ".india-card", ".plan .wrap > *"].join(",");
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

/* ---- floating Instagram + WhatsApp + back to top ---- */
export function FloatingActions() {
  const t = useT();
  const [top, setTop] = useState(false);
  useEffect(() => {
    const f = () => setTop(window.scrollY > 700);
    f();
    window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []);
  const href = `${WA}?text=${encodeURIComponent(t("Hello SFM Travels, I would like to plan a UAE trip."))}`;
  return (
    <div className="fab-wrap">
      <button type="button" className={"fab fab-top" + (top ? " show" : "")} aria-label={t("Back to top")} tabIndex={top ? 0 : -1}
        onClick={() => window.scrollTo({ top: 0, behavior: reduced() ? "auto" : "smooth" })}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6" /></svg>
      </button>
      <a className="fab fab-ig" href={IG} target="_blank" rel="noreferrer" aria-label={t("Follow us on Instagram")}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></svg>
      </a>
      <a className="fab fab-wa" href={href} target="_blank" rel="noreferrer" aria-label={t("Chat on WhatsApp")}>
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /><path transform="translate(7.4 7.4) scale(.4)" vectorEffect="non-scaling-stroke" strokeWidth="1.6" d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg>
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
