import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n.js";
import { WA } from "./data.js";
import { CARE, HOTEL_TIERS, REVIEWS, FAQS } from "./extras.js";

const ICONS = {
  chat: <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" />,
  car: <><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><path d="M9 17h6" /><circle cx="17" cy="17" r="2" /></>,
  bed: <><path d="M2 4v16" /><path d="M2 8h18a2 2 0 0 1 2 2v10" /><path d="M2 17h20" /><path d="M6 8v9" /></>,
  pin: <><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z" /><circle cx="12" cy="10" r="3" /></>,
  shield: <><path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></>,
  clock: <><circle cx="12" cy="12" r="10" /><path d="M12 6v6l4 2" /></>,
};
const Icon = ({ name }) => <svg viewBox="0 0 24 24" aria-hidden="true">{ICONS[name]}</svg>;
const Stars = ({ n }) => <span className="stars" role="img" aria-label={`${n} / 5`}>{"★".repeat(n)}<i>{"★".repeat(5 - n)}</i></span>;

function Head({ title, sub }) {
  const t = useT();
  return <div className="head"><div><h2>{t(title)}</h2>{sub && <p>{t(sub)}</p>}</div></div>;
}

/* Slim bar under the hero: four of the promises explained further down in Trip support */
export function PromiseBar() {
  const t = useT();
  return (
    <div className="promise"><ul className="wrap">
      {["chat", "car", "clock", "shield"].map((k) => CARE.find((c) => c[0] === k)).filter(Boolean)
        .map(([icon, h]) => <li key={h}><Icon name={icon} />{t(h)}</li>)}
    </ul></div>
  );
}

export function ConciergeCare() {
  const t = useT();
  return (
    <section id="care"><div className="wrap">
      <Head title="Trip support" sub="We stay in touch from the day you book until your flight home." />
      <div className="care">
        {CARE.map(([icon, h, p]) => <div key={h}><Icon name={icon} /><h3>{t(h)}</h3><p>{t(p)}</p></div>)}
      </div>
      <p className="cta-row"><a className="btn" href={WA} target="_blank" rel="noreferrer">{t("Chat with us on WhatsApp")}</a></p>
    </div></section>
  );
}

export function PartnerHotels() {
  const t = useT();
  return (
    <section id="hotels"><div className="wrap">
      <Head title="Where you will stay" sub="We pick hotels for their location, rooms and price. Ask us for the exact hotel names for your dates." />
      <div className="hotels">
        {HOTEL_TIERS.map((h) => (
          <article className="hotel" key={h.name}>
            {h.stars > 0 ? <Stars n={h.stars} /> : <span className="stars apt" aria-hidden="true">⌂</span>}
            <h3>{t(h.name)}</h3>
            <small>{t(h.areas)}</small>
            <p>{t(h.text)}</p>
            {h.examples.length > 0 && <p className="ex">{h.examples.join(" · ")}</p>}
          </article>
        ))}
      </div>
    </div></section>
  );
}

// hidden until real reviews are added to REVIEWS in extras.js
export const Reviews = () => (REVIEWS.length > 0 ? <ReviewsSlider /> : null);

function ReviewsSlider() {
  const t = useT();
  const track = useRef(null);
  const [paused, setPaused] = useState(false);
  const step = (dir) => {
    const el = track.current;
    if (!el) return;
    const card = el.querySelector(".review");
    const w = card.offsetWidth + 16;
    const rtl = getComputedStyle(el).direction === "rtl";
    const atEnd = Math.abs(el.scrollLeft) >= el.scrollWidth - el.clientWidth - 4;
    if (dir > 0 && atEnd) el.scrollTo({ left: 0, behavior: "smooth" });
    else el.scrollBy({ left: dir * w * (rtl ? -1 : 1), behavior: "smooth" });
  };
  useEffect(() => {
    if (paused || (window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches)) return;
    const id = setInterval(() => step(1), 5500);
    return () => clearInterval(id);
  }, [paused]);
  const Chevron = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>;
  return (
    <section id="reviews" className="areas"><div className="wrap">
      <Head title="Reviews" sub="What our guests say about their UAE holidays." />
      <div className="rv-wrap" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}
        onFocus={() => setPaused(true)} onBlur={() => setPaused(false)} onTouchStart={() => setPaused(true)}>
        <button type="button" className="rv-arrow prev" aria-label={t("Previous")} onClick={() => step(-1)}><Chevron /></button>
        <div className="rv-track" ref={track} role="region" aria-label={t("Reviews")} tabIndex={0}>
          {REVIEWS.map((r) => (
            <figure className="review" key={r.name}>
              <Stars n={r.rating} />
              <blockquote>{t(r.text)}</blockquote>
              <figcaption>
                <span className="rev-av" aria-hidden="true">{r.name.replace(/^The /, "")[0]}</span>
                <span><b>{t(r.name)}</b><small>{t(r.from)} · {t(r.pkg)}</small></span>
              </figcaption>
            </figure>
          ))}
        </div>
        <button type="button" className="rv-arrow next" aria-label={t("Next")} onClick={() => step(1)}><Chevron /></button>
      </div>
    </div></section>
  );
}

export function Faq() {
  const t = useT();
  // FAQ structured data (English) so search engines can show the questions
  const ld = { "@context": "https://schema.org", "@type": "FAQPage",
    mainEntity: FAQS.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) };
  return (
    <section id="faq"><div className="wrap">
      <Head title="Frequently asked questions" sub="Can't find your question? Message us on WhatsApp." />
      <div className="faq">
        {FAQS.map(([q, a]) => (
          <details key={q} name="faq"><summary>{t(q)}</summary><p>{t(a)}</p></details>
        ))}
      </div>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld) }} />
    </div></section>
  );
}
