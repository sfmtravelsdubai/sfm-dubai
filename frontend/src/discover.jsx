import { useEffect, useRef, useState } from "react";
import { useLang, useT } from "./i18n.js";
import { EXPERIENCES, PLACES, SEASONS, TIPS } from "./data.js";
import { LOCATIONS } from "./uae.jsx";

// Wikimedia Commons photos used outside the map. Their licences require the author and licence to stay visible
// (shown in the "Photo credits" list in the footer). Add a line here when you add a Commons photo.
const C = (author, license, file) => ({ author, license, url: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(file.replace(/ /g, "_"))}` });
const CREDITS = {
  "grand-mosque": C("PotatoWitch", "CC BY-SA 4.0", "Sheikh Zayed Mosque Silhouette.jpg"),
  "louvre-abu-dhabi": C("Boubloub", "CC BY-SA 4.0", "LouvreAD platforms.jpg"),
  "dubai-creek": C("Till Wicher", "CC BY-SA 4.0", "Arabic dhow on Dubai Creek.jpg"),
  "al-fahidi": C("Ankur Panchbudhe", "CC BY 2.0", "Al Fahidi Historical Neighbourhood (Bastakiya).jpg"),
  "spice-souk": C("Frodlekis", "CC BY-SA 4.0", "Colourful spices in Dubai Spice Souk 2018.jpg"),
  "dubai-marina": C("Khanshahab06", "CC BY-SA 4.0", "Dubai Marina Skyline 93.jpg"),
  "jebel-jais": C("Montaserarqob", "CC BY-SA 4.0", "Jebel Jais road VIIII.jpg"),
  "al-ain-oasis": C("Slywire", "CC BY-SA 4.0", "AlAinOasis.jpg"),
  "dibba": C("Amalfm", "CC BY-SA 4.0", "Dibba Al Fujairah Nature3.jpg"),
  "camel": C("Camel4life", "CC BY-SA 4.0", "The beautiful camel in the Arabian desert in Sharjah emirate of the UAE.jpg"),
  "dubai-skyline": C("Robert Bock", "CC0", "Dubai skyline unsplash.jpg"),
  "miracle-garden": C("Alfiemark", "CC BY-SA 4.0", "Mircale Gardern-Great Attractions of Dubai.jpg"),
  "abu-dhabi-corniche": C("Aravind Sivaraj", "CC BY-SA 3.0", "Abu Dhabi Corniche Beach.jpg"),
  "sharjah-heritage": C("yeowatzup", "CC BY 2.0", "Sharjah Heritage Area, UAE (4324549568).jpg"),
  "mangrove-kayak": C("Tashmetova808", "CC BY-SA 4.0", "Mangrove National Park вгкштп daytime, Abu Dhabi city, UAE.jpg"),
  "jumeirah": C("Yacine Hary", "CC BY 2.0", "Burj Al Arab and Jumeirah Beach (9601659067).jpg"),
  "burj-khalifa": C("Tim Reckmann", "CC BY-SA 3.0", "Dubai Skyline mit Burj Khalifa (cropped).jpg"),
  "burj-al-arab": C("Diego Delso", "CC BY-SA 3.0", "Madinat Jumeirah-Dubai3303.JPG"),
  "atlantis": C("giggel", "CC BY 3.0", "Vereinigte Arabische Emirate - Atlantis on Palm Jumeirah - أتلانتيس في نخلة جميرا - panoramio.jpg"),
  "abu-dhabi": C("Wadiia", "CC BY-SA 4.0", "Abu dhabi skylines 2014.jpg"),
  "desert-safari": C("Siddeshindia", "CC BY-SA 3.0", "Desert Safari - Dubai.JPG"),
};

const gmaps = (q) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${q}, United Arab Emirates`)}`;

export function Head({ title, sub, more }) {
  const t = useT();
  return (
    <div className="head">
      <div><h2>{t(title)}</h2>{sub && <p>{t(sub)}</p>}</div>
      {more}
    </div>
  );
}

const Arrow = ({ back }) => <svg viewBox="0 0 24 24" aria-hidden="true"><path d={back ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} /></svg>;

/* Things to do: a row of tall photo cards that scrolls sideways. The text sits under the photo, upright. */
export function Experiences({ f, setF }) {
  const t = useT();
  const rtl = useLang() === "ar";
  const rail = useRef(null);
  const [edge, setEdge] = useState({ start: true, end: false });
  const update = () => {
    const el = rail.current; if (!el) return;
    const x = Math.abs(el.scrollLeft);
    setEdge({ start: x < 8, end: x + el.clientWidth >= el.scrollWidth - 8 });
  };
  useEffect(() => { update(); window.addEventListener("resize", update); return () => window.removeEventListener("resize", update); }, []);
  const go = (dir) => {
    const el = rail.current;
    el.scrollBy({ left: dir * (rtl ? -1 : 1) * el.clientWidth * 0.8, behavior: "smooth" });
  };
  return (
    <section id="things"><div className="wrap">
      <Head title="Things to do in the UAE" sub="Choose what you enjoy and we plan the trip around it." />
      <ul className="rail" ref={rail} onScroll={update}>
        {EXPERIENCES.map(([name, line, src, pos, cat]) =>
          <li key={name}>
            <a className="xp" href="#packages" onClick={() => setF({ ...f, cat })}>
              <span className="xp-img"><img src={src} alt="" loading="lazy" style={{ objectPosition: pos }} /></span>
              <h3>{t(name)}</h3>
              <p>{t(line)}</p>
            </a>
          </li>)}
      </ul>
      <div className="rail-btns">
        <button type="button" aria-label={t("Previous")} disabled={edge.start} onClick={() => go(-1)}><Arrow back={!rtl} /></button>
        <button type="button" aria-label={t("Next")} disabled={edge.end} onClick={() => go(1)}><Arrow back={rtl} /></button>
      </div>
    </div></section>
  );
}

/* Popular places: photo grid, first tile large. Opens the place in Google Maps. */
export function Places() {
  const t = useT();
  return (
    <section id="places"><div className="wrap">
      <Head title="Popular places" sub="Places our travellers ask for most, across the emirates." />
      <ul className="bento">
        {PLACES.map(([name, emirate, src, pos]) =>
          <li key={name}>
            <a href={gmaps(name)} target="_blank" rel="noreferrer">
              <img src={src} alt="" loading="lazy" style={{ objectPosition: pos }} />
              <span><small>{t(emirate)}</small>{t(name)}</span>
            </a>
          </li>)}
      </ul>
    </div></section>
  );
}

/* When to visit: one photo card per season */
export function Seasons() {
  const t = useT();
  return (
    <section id="season" className="areas"><div className="wrap">
      <Head title="When to visit" sub="The best weather runs from November to March." />
      <div className="seasons">
        {SEASONS.map(([h, p, src, pos]) =>
          <article key={h}>
            <img src={src} alt="" loading="lazy" style={{ objectPosition: pos }} />
            <h3>{t(h)}</h3>
            <p>{t(p)}</p>
          </article>)}
      </div>
    </div></section>
  );
}

const TIP_ICONS = {
  passport: <><rect x="4" y="2" width="16" height="20" rx="2" /><circle cx="12" cy="10" r="3.5" /><path d="M8.5 10h7M12 6.5c-1.2 1-1.2 6 0 7M12 6.5c1.2 1 1.2 6 0 7M9 17h6" /></>,
  plane: <path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z" />,
  coins: <><circle cx="8" cy="8" r="6" /><path d="M18.09 10.37A6 6 0 1 1 10.34 18M7 6h1v4M16.71 13.88l.7.71-2.82 2.82" /></>,
  car: <><path d="M19 17h2c.6 0 1-.4 1-1v-3c0-.9-.7-1.7-1.5-1.9C18.7 10.6 16 10 16 10s-1.3-1.4-2.2-2.3c-.5-.4-1.1-.7-1.8-.7H5c-.6 0-1.1.4-1.4.9l-1.4 2.9A3.7 3.7 0 0 0 2 12v4c0 .6.4 1 1 1h2" /><circle cx="7" cy="17" r="2" /><path d="M9 17h6" /><circle cx="17" cy="17" r="2" /></>,
  shirt: <path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" />,
  sun: <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" /></>,
};

/* Plan your trip: icon row (was "Travel tips") */
export function PlanTrip() {
  const t = useT();
  return (
    <section id="tips"><div className="wrap">
      <Head title="Plan your trip" sub="Practical advice before you fly." />
      <ul className="tips">
        {TIPS.map(([icon, h, p]) =>
          <li key={h}><svg viewBox="0 0 24 24" aria-hidden="true">{TIP_ICONS[icon]}</svg><h3>{t(h)}</h3><p>{t(p)}</p></li>)}
      </ul>
    </div></section>
  );
}

/* Footer list of photo authors and licences (required by the Creative Commons licences) */
export function PhotoCredits() {
  const t = useT();
  const all = [
    ...LOCATIONS.filter((l) => l.credit).map((l) => [l.name, l.credit]),
    ...Object.entries(CREDITS).map(([k, c]) => [k.replace(/-/g, " "), c]),
  ];
  return (
    <details className="credits">
      <summary>{t("Photo credits")}</summary>
      <p>{t("Photos from Wikimedia Commons, used under the licences shown.")}</p>
      <ul>
        {all.map(([what, c]) =>
          <li key={what + c.url}><span className="cap">{what}</span>: {c.author}, <a href={c.url} target="_blank" rel="noreferrer">{c.license}</a></li>)}
      </ul>
    </details>
  );
}

/* Full-width photo band between sections: a big picture, a short line and one button */
export function Spotlight({ img, place, title, text, cta, href, onCta }) {
  const t = useT();
  return (
    <section className="spot" style={{ "--img": `url("${img}")` }}>
      <div className="wrap">
        <small>{t(place)}</small>
        <h2>{t(title)}</h2>
        <p>{t(text)}</p>
        <a className="btn" href={href} onClick={onCta}>{t(cta)}</a>
      </div>
    </section>
  );
}
