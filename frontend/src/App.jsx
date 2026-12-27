import { useCallback, useEffect, useState } from "react";
import AR from "./ar.js";
import AR2 from "./ar-account.js";
import AR3 from "./ar-extras.js";
import AR4 from "./ar-uae.js";
import { ConciergeCare, PromiseBar, PartnerHotels, Reviews, Faq } from "./sections.jsx";
import { REVIEWS } from "./extras.js";
import { Ctx, LangCtx, useT } from "./i18n.js";
import { AuthProvider, useAuth } from "./auth.jsx";
import { AccountPage, AuthModal, BookModal, NavAccount } from "./account.jsx";
import AdminPage from "./admin.jsx";
import { FloatingActions, IndiaBanner, ScrollProgress, useReveal } from "./motion.jsx";
import { UaeMap } from "./uae.jsx";
import { Experiences, Places, Seasons, PlanTrip, PhotoCredits, Spotlight } from "./discover.jsx";
import { WEBSITE, PHONE, PHONE_TEL, WA, IG, IG_USER, HERO, HERO_LABELS, PKG_IMG, CHIPS, NIGHTS, COMPANY, LICENSE, money } from "./data.js";
import { ThemeToggle } from "./theme.jsx";
import "./styles.css";
import "./premium.css";

// A block with a background photo (src may be missing -> plain colour)
function Photo({ src, pos, as: Tag = "div", style, ...rest }) {
  return <Tag {...rest} style={{ ...style, "--img": src ? `url("${src}")` : "none", "--pos": pos || "center" }} />;
}

function Nav({ lang, setLang, forceSolid }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState("");
  const links = [["map", "Emirates"], ["things", "Things to do"], ["packages", "Packages"], ["places", "Places"], ["season", "When to visit"], ["plan", "Contact"]];
  useEffect(() => {
    const f = () => {
      setSolid(window.scrollY > 40);
      let cur = "";
      for (const [id] of links) { const el = document.getElementById(id); if (el && el.getBoundingClientRect().top <= 140) cur = id; }
      setActive(cur);
    };
    f(); window.addEventListener("scroll", f, { passive: true });
    return () => window.removeEventListener("scroll", f);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <header className={"nav" + (solid || open || forceSolid ? " solid" : "")}>
      <div className="wrap">
        <a className="logo" href="/#top"><img src="/images/logo-sm.jpg" alt="" width="46" height="46" />SFM <span>Travels</span></a>
        <nav className={"links" + (open ? " open" : "")} aria-label="Main">
          {links.map(([id, l]) => <a key={id} href={"/#" + id} className={active === id ? "active" : ""} aria-current={active === id ? "location" : undefined} onClick={() => setOpen(false)}>{t(l)}</a>)}
        </nav>
        <div className="navr">
          <div className="langs" role="group" aria-label="Language">
            {[["en", "English"], ["ar", "العربية"]].map(([k, n]) =>
              <button key={k} type="button" className="lb" aria-pressed={lang === k} onClick={() => setLang(k)}>{n}</button>)}
          </div>
          <ThemeToggle />
          <NavAccount />
          <a className="btn sm" href="/#plan">{t("Plan my trip")}</a>
          <button className="burger" aria-label={t("Menu")} aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
        </div>
      </div>
    </header>
  );
}

const SLIDE_MS = 7000;

function Hero() {
  const t = useT();
  const [i, setI] = useState(0);
  const [vid, setVid] = useState(false);
  const [paused, setPaused] = useState(false);
  const still = typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  useEffect(() => {
    if (still || paused) return;
    const id = setTimeout(() => setI((x) => (x + 1) % HERO.length), SLIDE_MS);
    return () => clearTimeout(id);
  }, [i, paused, still]);
  return (
    <div className="hero" id="top">
      <div className="slides" aria-hidden="true">
        {HERO.map(([src, pos], k) => <div key={k} className={"slide" + (k === i ? " on" : "")} style={{ backgroundImage: `url("${src}")`, backgroundPosition: pos }} />)}
      </div>
      {/* Optional HD video: save your file as frontend/public/media/hero.mp4 */}
      <video className={"hv" + (vid ? " ready" : "")} autoPlay muted loop playsInline preload="auto" onCanPlay={() => setVid(true)} aria-hidden="true">
        <source src="/media/hero.mp4" type="video/mp4" />
      </video>
      <div className="wrap">
        <h1>{t("Holidays across the UAE")}</h1>
        <p>{t("Abu Dhabi, Dubai, Sharjah, Ras Al Khaimah, Fujairah and the rest of the seven emirates. We book your hotel, transfers and tours as one package.")}</p>
        <div className="hero-cta">
          <a className="btn" href="#map">{t("Explore the emirates")}</a>
          <a className="btn ghost" href="#plan">{t("Plan my trip")}</a>
        </div>
      </div>
      {/* slide strip: place names with a bar that fills while each photo is shown */}
      <div className="strip" role="group" aria-label={t("Slides")} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        {HERO.map((_, k) =>
          <button key={k} type="button" className={k === i ? "on" : ""} aria-current={k === i} onClick={() => setI(k)}>
            <span>{t(HERO_LABELS[k])}</span>
            <i style={k === i && !paused && !still ? { animationDuration: `${SLIDE_MS}ms` } : undefined} />
          </button>)}
      </div>
      <a className="scroll-cue" href="#map" aria-label={t("Scroll down")}><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg></a>
    </div>
  );
}

function Packages({ f, setF, pickPackage, onBook }) {
  const t = useT();
  const [all, setAll] = useState(null);
  useEffect(() => { fetch("/api/packages").then((r) => r.json()).then(setAll).catch(() => setAll([])); }, []);
  const [lo, hi] = NIGHTS[f.nights];
  const list = (all || []).filter((p) => (f.cat === "All" || p.category === f.cat) && p.nights >= lo && p.nights <= hi);
  return (
    <section id="packages" className="areas"><div className="wrap">
      <div className="head"><div><h2>{t("Recommended packages")}</h2><p>{t("Estimated prices per adult, excluding flights. Rates change with the season and children pay less. We confirm the final price and availability.")}</p></div>
        <a className="link" href="#plan" onClick={() => pickPackage("")}>{t("Custom package")}</a></div>
      <div className="chips">
        {CHIPS.map((c) => <button key={c} type="button" aria-pressed={f.cat === c} onClick={() => setF({ ...f, cat: c })}>{t(c)}</button>)}
      </div>
      {!all && <><p className="empty">{t("Loading packages…")}</p><div className="grid" aria-hidden="true">{[0, 1, 2].map((k) => <div className="pkg skel" key={k} />)}</div></>}
      {all && list.length === 0 && <p className="empty">{t("No packages match these filters.")}</p>}
      <div className="grid">
        {list.map((p) => {
          const [src, pos] = PKG_IMG[p.img] || [];
          return (
            <article className="pkg" key={p.id}>
              <Photo className="pic" src={src} pos={pos}><i>{t(`${p.nights} nights`)}</i></Photo>
              <div className="body"><small className="pkg-tag">{t(p.tag)}</small><h3>{t(p.name)}</h3><p>{t(p.desc)}</p>
                <div className="foot">
                  {p.price_from > 0 && <p className="price">{t("From")} <b>{t("AED")} {money(p.price_from)}</b> / {t("person")}</p>}
                  <button type="button" className="btn sm" onClick={() => onBook(p)}>{t("Book now")}</button></div></div>
            </article>
          );
        })}
      </div>
    </div></section>
  );
}

function Plan({ interest, setInterest, lang, names }) {
  const t = useT();
  const { user } = useAuth();
  const [state, setState] = useState("idle");
  async function submit(e) {
    e.preventDefault();
    const form = e.target;
    const fd = new FormData(form);
    const pk = fd.get("pk");
    setState("sending");
    try {
      const r = await fetch("/api/enquiries", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"), phone: fd.get("phone"), email: fd.get("email"), travel_date: fd.get("date") || null,
          travellers: parseInt(fd.get("guests")) || 1, language: lang,
          message: (pk ? `[Package: ${pk}] ` : "") + (fd.get("message") || ""),
        }),
      });
      if (!r.ok) throw new Error(r.status);
      form.reset(); setInterest(""); setState("ok");
    } catch (e) { setState(e.message === "429" ? "limit" : "err"); }
  }
  const wa = `${WA}?text=${encodeURIComponent(t("Hello SFM Travels, I would like to plan a UAE trip."))}`;
  return (
    <section id="plan" className="plan"><div className="wrap cols">
      <div><h2>{t("Tell us about your trip")}</h2>
        <p>{t("Share your dates and interests. An SFM travel expert will get back to you with a package and a quote.")}</p>
        <p>{t("Phone")}: <a href={PHONE_TEL} dir="ltr" style={{ unicodeBidi: "isolate" }}><u>{PHONE}</u></a><br />
          {t("Our website")}: <a href={WEBSITE} target="_blank" rel="noreferrer"><u>www.sfmtravels.co.in</u></a></p>
        <p><a className="btn wa" href={wa} target="_blank" rel="noreferrer">{t("WhatsApp")}</a>{" "}
          <a className="btn ghost" href={PHONE_TEL}>{t("Call us")}</a></p></div>
      <form onSubmit={submit} key={user ? user.id : "guest"}>
        <div><label htmlFor="n">{t("Full name")}</label><input id="n" name="name" required minLength={2} defaultValue={user?.name || ""} /></div>
        <div><label htmlFor="p">{t("Phone / WhatsApp")}</label><input id="p" name="phone" required minLength={5} defaultValue={user?.phone || ""} /></div>
        <div className="full"><label htmlFor="e">{t("Email")}</label><input id="e" name="email" type="email" required defaultValue={user?.email || ""} /></div>
        <div className="full"><label htmlFor="pk">{t("Interested in")}</label>
          <select id="pk" name="pk" value={interest} onChange={(e) => setInterest(e.target.value)}>
            <option value="">{t("General enquiry")}</option>{names.map((n) => <option key={n} value={n}>{t(n)}</option>)}
          </select></div>
        <div><label htmlFor="d">{t("Travel date")}</label><input id="d" name="date" type="date" /></div>
        <div><label htmlFor="g">{t("Travellers")}</label><input id="g" name="guests" type="number" min="1" defaultValue="2" /></div>
        <div className="full"><label htmlFor="m">{t("What would you like to do?")}</label><textarea id="m" name="message" rows="3" /></div>
        <div className="full"><button className="btn" type="submit" disabled={state === "sending"}>{t(state === "sending" ? "Sending…" : "Send enquiry")}</button>{" "}
          {state === "ok" && <span role="status" style={{ color: "var(--teal)", fontWeight: 700 }}>{t("Thank you. We will contact you soon.")}</span>}
          {state === "err" && <span role="alert" style={{ color: "var(--coral)", fontWeight: 700 }}>{t("Something went wrong. Please try again.")}</span>}
          {state === "limit" && <span role="alert" style={{ color: "var(--coral)", fontWeight: 700 }}>{t("Too many attempts. Please wait a few minutes and try again.")}</span>}</div>
      </form>
    </div></section>
  );
}

function NotFound() {
  const t = useT();
  useEffect(() => {
    const m = document.createElement("meta");
    m.name = "robots"; m.content = "noindex";
    document.head.appendChild(m);
    return () => m.remove();
  }, []);
  return (
    <section className="nf"><div className="wrap">
      <p className="nf-code">{t("Error 404")}</p>
      <h1>{t("Page not found")}</h1>
      <p>{t("There is no page at this address. The link may be old, or the address may have a typo.")}</p>
      <div className="nf-actions">
        <a className="btn" href="/">{t("Go to the home page")}</a>
        <a className="btn ghost" href="/#packages">{t("See packages")}</a>
      </div>
    </div></section>
  );
}

function Footer() {
  const t = useT();
  return (
    <footer><div className="wrap">
      <div className="cols">
        <div><img className="flogo" src="/images/logo-sm.jpg" alt="SFM Travels" /><h4>SFM Travels</h4>{t("Holiday packages and tours across the UAE.")}</div>
        <div><h4>{t("Explore")}</h4><a href="/#things">{t("Things to do")}</a><a href="/#packages">{t("Packages")}</a><a href="/#map">{t("Emirates")}</a><a href="/#places">{t("Places")}</a><a href="/#care">{t("Trip support")}</a><a href="/#hotels">{t("Hotels")}</a>{REVIEWS.length > 0 && <a href="/#reviews">{t("Reviews")}</a>}<a href="/#faq">{t("FAQ")}</a></div>
        <div><h4>{t("Services")}</h4><a href="/#plan">{t("Hotels")}</a><a href="/#plan">{t("Tours")}</a><a href="/#plan">{t("Transfers")}</a></div>
        <div><h4>{t("Contact")}</h4><a href={PHONE_TEL} dir="ltr" style={{ unicodeBidi: "isolate" }}>{PHONE}</a>
          <span className="social">
            <a href={WA} target="_blank" rel="noreferrer" aria-label={t("Chat on WhatsApp")} title="WhatsApp"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z" /><path transform="translate(7.4 7.4) scale(.4)" vectorEffect="non-scaling-stroke" strokeWidth="1.6" d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" /></svg></a>
            <a href={IG} target="_blank" rel="noreferrer" aria-label={t("Follow us on Instagram")} title={IG_USER}><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><path d="M17.5 6.5h.01" /></svg></a>
          </span>
          <a href={WEBSITE} target="_blank" rel="noreferrer">www.sfmtravels.co.in</a>
          <a href="/#admin">{t("Admin login")}</a></div>
      </div>
      <div className="copy">
        <div>{t("© 2026 SFM Travels. All rights reserved.")}</div>
        <div>{t(COMPANY)}{LICENSE && <> · {t("Trade licence no.")}: <span dir="ltr">{LICENSE}</span></>}</div>
      </div>
      <PhotoCredits />
    </div></footer>
  );
}

function Site({ lang, setLang }) {
  const { user, openAuth } = useAuth();
  const [f, setF] = useState({ cat: "All", nights: "Any nights" });
  const [interest, setInterest] = useState("");
  const [names, setNames] = useState([]);
  const [booking, setBooking] = useState(null);
  const [flash, setFlash] = useState("");
  const [hash, setHash] = useState(() => window.location.hash);
  useEffect(() => { fetch("/api/packages").then((r) => r.json()).then((l) => setNames(l.map((p) => p.name))).catch(() => {}); }, []);
  useEffect(() => {
    const h = () => setHash(window.location.hash);
    window.addEventListener("hashchange", h);
    return () => window.removeEventListener("hashchange", h);
  }, []);
  // "#account" = customer page, "#admin" = owner panel; every other hash is a section of the home page
  // Any path other than "/" (e.g. /old-page) shows the 404 page. The server sends it with status 404 (dist/404.html).
  const badPath = !/^\/(index\.html)?$/.test(window.location.pathname);
  const view = hash === "#account" ? "account" : hash === "#admin" ? "admin" : badPath ? "404" : "home";
  useEffect(() => {
    if (view !== "home") window.scrollTo(0, 0);
    else if (hash.length > 1) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const ar = lang === "ar";
    document.title = view === "404" ? (ar ? "الصفحة غير موجودة – SFM Travels" : "Page not found – SFM Travels")
      : ar ? "SFM Travels – باقات عطلات الإمارات" : "SFM Travels – UAE Holiday Packages";
  }, [view, lang]);

  useReveal(view === "home");
  const closeBooking = useCallback(() => setBooking(null), []);
  const startBooking = (p) => { if (user) setBooking(p); else openAuth("signup", () => setBooking(p)); };
  const bookingDone = (b) => { setBooking(null); setFlash(b.ref); window.location.hash = "account"; };

  return (
    <>
      <ScrollProgress />
      <Nav lang={lang} setLang={setLang} forceSolid={view !== "home" && view !== "404"} />
      {view === "404" ? (
        <main><NotFound /></main>
      ) : view === "admin" ? (
        <main><AdminPage /></main>
      ) : view === "account" ? (
        <main><AccountPage flash={flash} clearFlash={() => setFlash("")} /></main>
      ) : (
        <main>
          <Hero />
          <PromiseBar />
          <UaeMap />
          <Experiences f={f} setF={setF} />
          <Spotlight img="/images/uae/liwa.jpg" place="Liwa, Abu Dhabi" title="Sleep on the edge of the Empty Quarter"
            text="Desert camps among some of the tallest dunes in the region, with Moreeb Dune close by."
            cta="See desert trips" onCta={() => setF({ ...f, cat: "Desert" })} href="#packages" />
          <Packages f={f} setF={setF} pickPackage={setInterest} onBook={startBooking} />
          <Places />
          <Spotlight img="/images/uae/hatta.jpg" place="Hatta, Dubai" title="Mountains, an hour and a half from the city"
            text="Kayak on Hatta Dam, ride the mountain bike trails and walk through the heritage village."
            cta="Plan a mountain trip" href="#plan" />
          <Seasons />
          <ConciergeCare />
          <PartnerHotels />
          <PlanTrip />
          <Reviews />
          <Faq />
          <IndiaBanner />
          <Plan interest={interest} setInterest={setInterest} lang={lang} names={names} />
        </main>
      )}
      <Footer />
      {view === "home" && <FloatingActions />}
      <AuthModal />
      {booking && <BookModal pkg={booking} onClose={closeBooking} onDone={bookingDone} />}
    </>
  );
}

export default function App() {
  const [lang, setLang] = useState(() => {
    let s = null; try { s = localStorage.getItem("sfm-lang"); } catch {}
    return s || ((navigator.language || "").startsWith("ar") ? "ar" : "en");
  });
  useEffect(() => {
    document.documentElement.lang = lang; document.documentElement.dir = lang === "ar" ? "rtl" : "ltr";
    try { localStorage.setItem("sfm-lang", lang); } catch {}
  }, [lang]);
  const t = (s) => (lang === "ar" && (AR4[s] || AR2[s] || AR3[s] || AR[s])) || s;
  return (
    <Ctx.Provider value={t}>
      <LangCtx.Provider value={lang}>
        <AuthProvider>
          <Site lang={lang} setLang={setLang} />
        </AuthProvider>
      </LangCtx.Provider>
    </Ctx.Provider>
  );
}
