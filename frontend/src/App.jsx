import { useCallback, useEffect, useState } from "react";
import AR from "./ar.js";
import AR2 from "./ar-account.js";
import AR3 from "./ar-extras.js";
import { ConciergeCare, PartnerHotels, Reviews, Faq } from "./sections.jsx";
import { Ctx, LangCtx, useT } from "./i18n.js";
import { AuthProvider, useAuth } from "./auth.jsx";
import { AccountPage, AuthModal, BookModal, NavAccount } from "./account.jsx";
import AdminPage from "./admin.jsx";
import { FloatingActions, IndiaBanner, Marquee, ScrollProgress, useReveal } from "./motion.jsx";
import { WEBSITE, PHONE, PHONE_TEL, WA, HERO, HERO_LABELS, CATS, AREAS, PKG_IMG, SEASONS, TIPS, CHIPS, NIGHTS, COMPANY, LICENSE, money } from "./data.js";
import "./styles.css";

// A block with a background photo (src may be missing -> plain colour)
function Photo({ src, pos, as: Tag = "div", style, ...rest }) {
  return <Tag {...rest} style={{ ...style, "--img": src ? `url("${src}")` : "none", "--pos": pos || "center" }} />;
}

function Nav({ lang, setLang, forceSolid }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [solid, setSolid] = useState(false);
  const [active, setActive] = useState("");
  const links = [["things", "Things to do"], ["packages", "Packages"], ["areas", "Where to go"], ["season", "When to visit"], ["tips", "Travel tips"], ["plan", "Contact"]];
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
        <a className="logo" href="#top"><img src="/images/logo.jpg" alt="" />SFM <span>Travels</span></a>
        <nav className={"links" + (open ? " open" : "")} aria-label="Main">
          {links.map(([id, l]) => <a key={id} href={"#" + id} className={active === id ? "active" : ""} aria-current={active === id ? "location" : undefined} onClick={() => setOpen(false)}>{t(l)}</a>)}
        </nav>
        <div className="navr">
          <div className="langs" role="group" aria-label="Language">
            {[["en", "English"], ["ar", "العربية"]].map(([k, n]) =>
              <button key={k} type="button" className="lb" aria-pressed={lang === k} onClick={() => setLang(k)}>{n}</button>)}
          </div>
          <NavAccount />
          <a className="btn sm" href="#plan">{t("Plan my trip")}</a>
          <button className="burger" aria-label={t("Menu")} aria-expanded={open} onClick={() => setOpen(!open)}><span /><span /><span /></button>
        </div>
      </div>
    </header>
  );
}

function Hero({ f, setF }) {
  const t = useT();
  const [i, setI] = useState(0);
  const [vid, setVid] = useState(false);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => setI((x) => (x + 1) % HERO.length), 7000);
    return () => clearInterval(id);
  }, []);
  const sel = (label, key, opts, show = (o) => o) => (
    <div><label>{t(label)}</label>
      <select value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
        {opts.map((o) => <option key={o} value={o}>{t(show(o))}</option>)}
      </select></div>
  );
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
        <span className="kicker" key={i}>{t(HERO_LABELS[i])}</span>
        <h1>{t("Discover Dubai with SFM Travels")}</h1>
        <p>{t("Desert safaris, skyline views, souks and beaches. Tailor-made holiday packages from SFM Travels, with hotels, transfers and tours all booked for you.")}</p>
        <form className="search" onSubmit={(e) => { e.preventDefault(); document.getElementById("packages").scrollIntoView({ behavior: "smooth" }); }}>
          {sel("Trip type", "cat", CHIPS, (o) => (o === "All" ? "Any trip" : o))}
          {sel("Nights", "nights", Object.keys(NIGHTS))}
          <button className="btn" type="submit" style={{ alignSelf: "end" }}>{t("Find packages")}</button>
        </form>
      </div>
      <div className="dots" role="group" aria-label={t("Slides")}>
        {HERO.map((_, k) => <button key={k} type="button" className={k === i ? "on" : ""} aria-label={`${t("Slide")} ${k + 1}`} aria-current={k === i} onClick={() => setI(k)} />)}
      </div>
    </div>
  );
}

function Things({ setF, f }) {
  const t = useT();
  return (
    <section id="things"><div className="wrap">
      <div className="head"><div><h2>{t("Things to do in Dubai")}</h2><p>{t("Pick what you love and we will build the trip around it.")}</p></div></div>
      <div className="cats">
        {CATS.map(([name, src, pos, cat]) =>
          <Photo key={name} as="a" href="#packages" className="cat" src={src} pos={pos} onClick={() => setF({ ...f, cat })}>
            <span>{t(name)}</span>
          </Photo>)}
      </div>
    </div></section>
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
              <Photo className="pic" src={src} pos={pos}>{t(p.tag)}<i>{t(`${p.nights} nights`)}</i></Photo>
              <div className="body"><h3>{t(p.name)}</h3><p>{t(p.desc)}</p>
                {p.price_from > 0 && <p className="price">{t("From")} <b>{t("AED")} {money(p.price_from)}</b> / {t("person")}</p>}
                <div className="foot"><button type="button" className="btn sm" onClick={() => onBook(p)}>{t("Book now")}</button></div></div>
            </article>
          );
        })}
      </div>
    </div></section>
  );
}

function Areas() {
  const t = useT();
  return (
    <section id="areas"><div className="wrap">
      <div className="head"><div><h2>{t("Where to go")}</h2><p>{t("Dubai is a city of very different neighbourhoods. We help you choose where to stay.")}</p></div></div>
      <div className="area-grid">
        {AREAS.map(([n, d, src, pos]) => <Photo key={n} className="area" src={src} pos={pos}><h3>{t(n)}</h3><p>{t(d)}</p></Photo>)}
      </div>
    </div></section>
  );
}

function Cards({ id, title, sub, items, soft }) {
  const t = useT();
  return (
    <section id={id} className={soft ? "areas" : ""}><div className="wrap">
      <div className="head"><div><h2>{t(title)}</h2>{sub && <p>{t(sub)}</p>}</div></div>
      <div className="season">{items.map(([h, p]) => <div key={h}><h3>{t(h)}</h3><p>{t(p)}</p></div>)}</div>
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
  const wa = `${WA}?text=${encodeURIComponent(t("Hello SFM Travels, I would like to plan a Dubai trip."))}`;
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

function Footer() {
  const t = useT();
  return (
    <footer><div className="wrap">
      <div className="cols">
        <div><img className="flogo" src="/images/logo.jpg" alt="SFM Travels" /><h4>SFM Travels</h4>{t("Holiday packages and tours for Dubai and the UAE.")}</div>
        <div><h4>{t("Explore")}</h4><a href="#things">{t("Things to do")}</a><a href="#packages">{t("Packages")}</a><a href="#areas">{t("Where to go")}</a><a href="#care">{t("Concierge care")}</a><a href="#hotels">{t("Our partner hotels")}</a><a href="#reviews">{t("Reviews")}</a><a href="#faq">{t("FAQ")}</a></div>
        <div><h4>{t("Services")}</h4><a href="#plan">{t("Hotels")}</a><a href="#plan">{t("Tours")}</a></div>
        <div><h4>{t("Contact")}</h4><a href={PHONE_TEL} dir="ltr" style={{ unicodeBidi: "isolate" }}>{PHONE}</a>
          <a href={WA} target="_blank" rel="noreferrer">{t("WhatsApp")}</a>
          <a href={WEBSITE} target="_blank" rel="noreferrer">www.sfmtravels.co.in</a>
          <a href="#admin">{t("Admin login")}</a></div>
      </div>
      <div className="copy">
        <div>{t("© 2026 SFM Travels. All rights reserved.")}</div>
        <div>{t(COMPANY)}{LICENSE && <> · {t("Trade licence no.")}: <span dir="ltr">{LICENSE}</span></>}</div>
      </div>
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
  const view = hash === "#account" ? "account" : hash === "#admin" ? "admin" : "home";
  useEffect(() => {
    if (view !== "home") window.scrollTo(0, 0);
    else if (hash.length > 1) requestAnimationFrame(() => document.getElementById(hash.slice(1))?.scrollIntoView());
  }, [view]); // eslint-disable-line react-hooks/exhaustive-deps

  useReveal(view === "home");
  const closeBooking = useCallback(() => setBooking(null), []);
  const startBooking = (p) => { if (user) setBooking(p); else openAuth("signup", () => setBooking(p)); };
  const bookingDone = (b) => { setBooking(null); setFlash(b.ref); window.location.hash = "account"; };

  return (
    <>
      <ScrollProgress />
      <Nav lang={lang} setLang={setLang} forceSolid={view !== "home"} />
      {view === "admin" ? (
        <main><AdminPage /></main>
      ) : view === "account" ? (
        <main><AccountPage flash={flash} clearFlash={() => setFlash("")} /></main>
      ) : (
        <main>
          <Hero f={f} setF={setF} />
          <Marquee />
          <Things f={f} setF={setF} />
          <Packages f={f} setF={setF} pickPackage={setInterest} onBook={startBooking} />
          <ConciergeCare />
          <Areas />
          <PartnerHotels />
          <Cards id="season" soft title="When to visit" sub="The best weather runs from November to March." items={SEASONS} />
          <Cards id="tips" title="Travel tips" sub="Practical advice before you fly." items={TIPS} />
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
    document.title = lang === "ar" ? "SFM Travels – باقات عطلات دبي" : "SFM Travels – Dubai Holiday Packages";
    try { localStorage.setItem("sfm-lang", lang); } catch {}
  }, [lang]);
  const t = (s) => (lang === "ar" && (AR2[s] || AR3[s] || AR[s])) || s;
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
