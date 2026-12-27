import { useEffect, useRef, useState } from "react";
import { useT, useLang } from "./i18n.js";
import { api, loadGoogle, useAuth } from "./auth.jsx";
import { money } from "./data.js";
import { PasswordInput } from "./password.jsx";

const STATUS = { requested: "Requested", confirmed: "Confirmed", completed: "Completed", cancelled: "Cancelled" };

function Modal({ title, onClose, children, logo }) {
  const t = useT();
  useEffect(() => {
    const k = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", k);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", k); document.body.style.overflow = prev; };
  }, [onClose]);
  return (
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={"modal" + (logo ? " has-logo" : "")} role="dialog" aria-modal="true" aria-label={title}>
        <button type="button" className="modal-x" aria-label={t("Close")} onClick={onClose}>×</button>
        {logo && <img className="auth-logo" src="/images/logo-sm.jpg" alt="SFM Travels" />}
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

/* ---------- Log in / Sign up (email, Google, phone + OTP) ---------- */
function AuthDialog({ initial }) {
  const t = useT();
  const lang = useLang();
  const { closeAuth, login, register, googleLogin, googleId, phoneLogin, smsTest, phoneRequest, phoneVerify, completeLogin, setUser } = useAuth();
  const [mode, setMode] = useState(initial);      // "login" | "signup" | "phone"
  const [step, setStep] = useState("number");     // phone flow: number -> code -> name (new customers only)
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [newUser, setNewUser] = useState(null);
  const [wait, setWait] = useState(0);            // seconds until "Resend code" works
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const gbtn = useRef(null);
  const signup = mode === "signup";
  const showGoogle = googleId && !(mode === "phone" && step !== "number");

  useEffect(() => {
    if (!showGoogle || !gbtn.current) return;
    let dead = false;
    loadGoogle().then((g) => {
      if (dead || !g || !gbtn.current) return;
      g.accounts.id.initialize({
        client_id: googleId,
        callback: async (resp) => {
          setErr(""); setBusy(true);
          try { await googleLogin(resp.credential); } catch (e) { setErr(e.message); setBusy(false); }
        },
      });
      g.accounts.id.renderButton(gbtn.current, { theme: "outline", size: "large", shape: "pill", width: 300, locale: lang,
        text: signup ? "signup_with" : "signin_with" });
    });
    return () => { dead = true; };
  }, [showGoogle, googleId, signup, lang]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (wait <= 0) return;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  async function submit(e) {
    e.preventDefault();
    setErr(""); setBusy(true);
    const f = new FormData(e.target);
    try {
      if (signup) await register({ name: f.get("name"), email: f.get("email"), password: f.get("password"), phone: f.get("phone") || "" });
      else await login(f.get("email"), f.get("password"));
    } catch (x) { setErr(x.message); setBusy(false); }
  }

  async function sendCode(e) {
    if (e) e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const r = await phoneRequest(phone);
      setStep("code"); setCode(""); setWait(r.resend_in || 30);
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }

  async function verify(e) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const r = await phoneVerify(phone, code);
      if (r.is_new) { setUser(r.user); setNewUser(r.user); setStep("name"); setBusy(false); }  // ask for a name, once
      else completeLogin(r.user);
    } catch (x) { setErr(x.message); setBusy(false); }
  }

  async function saveName(e) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      const d = await api("/api/me", { method: "PATCH", body: { name: new FormData(e.target).get("name") } });
      completeLogin(d.user);
    } catch (x) { setErr(x.message); setBusy(false); }
  }

  const goPhone = () => { setMode("phone"); setStep("number"); setErr(""); };
  const title = mode === "phone" ? (step === "name" ? "Welcome!" : "Log in with your phone") : signup ? "Create your account" : "Welcome back";

  return (
    <Modal title={t(title)} onClose={closeAuth} logo>
      {showGoogle && <div className="gbtn" ref={gbtn} />}
      {phoneLogin && mode !== "phone" && <button type="button" className="btn alt wide" onClick={goPhone}>{t("Use your phone number")}</button>}
      {(showGoogle || (phoneLogin && mode !== "phone")) && <div className="or"><span>{t("or")}</span></div>}

      {mode !== "phone" && (
        <>
          <form className="authform" onSubmit={submit} key={mode}>
            {signup && <div><label htmlFor="a-name">{t("Full name")}</label><input id="a-name" name="name" required minLength={2} maxLength={100} autoComplete="name" autoFocus /></div>}
            <div><label htmlFor="a-email">{t("Email")}</label><input id="a-email" name="email" type="email" required autoComplete="email" autoFocus={!signup} /></div>
            {signup && <div><label htmlFor="a-phone">{t("Phone / WhatsApp")} ({t("optional")})</label><input id="a-phone" name="phone" type="tel" maxLength={30} autoComplete="tel" dir="ltr" /></div>}
            <div><label htmlFor="a-pw">{t("Password")}</label>
              <PasswordInput id="a-pw" name="password" required minLength={signup ? 8 : 1} maxLength={128} autoComplete={signup ? "new-password" : "current-password"} />
              {signup && <small className="hint">{t("At least 8 characters.")}</small>}</div>
            {err && <p className="autherr" role="alert">{t(err)}</p>}
            <button className="btn" type="submit" disabled={busy}>{t(busy ? "Please wait…" : signup ? "Create account" : "Log in")}</button>
          </form>
          <p className="switch">
            {t(signup ? "Already have an account?" : "New to SFM Travels?")}{" "}
            <button type="button" className="linkbtn" onClick={() => { setErr(""); setMode(signup ? "login" : "signup"); }}>{t(signup ? "Log in" : "Create an account")}</button>
          </p>
        </>
      )}

      {mode === "phone" && step === "number" && (
        <form className="authform" onSubmit={sendCode}>
          <div><label htmlFor="a-phone-l">{t("Phone number")}</label>
            <input id="a-phone-l" type="tel" inputMode="tel" autoComplete="tel" dir="ltr" required autoFocus placeholder="+971 50 123 4567"
              value={phone} onChange={(e) => setPhone(e.target.value)} />
            <small className="hint">{t("Include the country code, for example")} <span dir="ltr">+971 50 123 4567</span></small></div>
          {err && <p className="autherr" role="alert">{t(err)}</p>}
          <button className="btn" type="submit" disabled={busy}>{t(busy ? "Please wait…" : "Send code")}</button>
        </form>
      )}

      {mode === "phone" && step === "code" && (
        <>
          <form className="authform" onSubmit={verify}>
            <p className="modal-sub">{t("We sent a 6-digit code to")} <b dir="ltr">{phone}</b></p>
            {smsTest && <p className="hint test">{t("Test mode: the code is printed in the server window, no SMS is sent.")}</p>}
            <div><label htmlFor="a-otp">{t("Enter the 6-digit code")}</label>
              <input id="a-otp" className="otp" dir="ltr" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" required autoFocus
                value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))} /></div>
            {err && <p className="autherr" role="alert">{t(err)}</p>}
            <button className="btn" type="submit" disabled={busy || code.length !== 6}>{t(busy ? "Please wait…" : "Verify and log in")}</button>
          </form>
          <p className="switch">
            <button type="button" className="linkbtn" disabled={wait > 0 || busy} onClick={() => sendCode()}>{wait > 0 ? `${t("Resend code in")} ${wait}` : t("Resend code")}</button>
            {" · "}
            <button type="button" className="linkbtn" onClick={() => { setStep("number"); setErr(""); }}>{t("Change number")}</button>
          </p>
        </>
      )}

      {mode === "phone" && step === "name" && (
        <form className="authform" onSubmit={saveName}>
          <p className="modal-sub">{t("What should we call you?")}</p>
          <div><label htmlFor="a-name2">{t("Full name")}</label><input id="a-name2" name="name" required minLength={2} maxLength={100} autoComplete="name" autoFocus /></div>
          {err && <p className="autherr" role="alert">{t(err)}</p>}
          <button className="btn" type="submit" disabled={busy}>{t(busy ? "Please wait…" : "Save and continue")}</button>
          <p className="switch"><button type="button" className="linkbtn" onClick={() => completeLogin(newUser)}>{t("Skip for now")}</button></p>
        </form>
      )}

      {mode === "phone" && step !== "name" && (
        <p className="switch"><button type="button" className="linkbtn" onClick={() => { setMode("login"); setErr(""); }}>{t("Use email instead")}</button></p>
      )}
    </Modal>
  );
}

export function AuthModal() {
  const { modal } = useAuth();
  return modal ? <AuthDialog initial={modal.mode} /> : null;
}

/* ---------- Navbar: Log in button / account menu ---------- */
export function NavAccount() {
  const t = useT();
  const { user, ready, openAuth, logout } = useAuth();
  const [open, setOpen] = useState(false);
  const box = useRef(null);
  useEffect(() => {
    if (!open) return;
    const down = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    const key = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", down);
    document.addEventListener("keydown", key);
    return () => { document.removeEventListener("mousedown", down); document.removeEventListener("keydown", key); };
  }, [open]);

  if (!ready) return null;
  if (!user) return <button type="button" className="acc-btn" onClick={() => openAuth("login")}>{t("Log in")}</button>;
  return (
    <div className="acc-wrap" ref={box}>
      <button type="button" className="acc-btn" aria-haspopup="menu" aria-expanded={open} aria-label={t("Account menu")} onClick={() => setOpen(!open)}>
        <span className="avatar" aria-hidden="true">{(user.name || user.email)[0].toUpperCase()}</span>
        <span className="acc-name">{user.name.split(" ")[0]}</span>
      </button>
      {open && (
        <div className="acc-menu" role="menu">
          <div className="acc-who"><b>{user.name}</b><small dir="ltr">{user.email || user.phone}</small></div>
          <a role="menuitem" href="#account" onClick={() => setOpen(false)}>{t("My bookings")}</a>
          <button role="menuitem" type="button" onClick={() => { setOpen(false); logout(); if (window.location.hash === "#account") window.location.hash = "top"; }}>{t("Log out")}</button>
        </div>
      )}
    </div>
  );
}

/* ---------- Book a package ---------- */
export function BookModal({ pkg, onClose, onDone }) {
  const t = useT();
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState("");
  const [adults, setAdults] = useState(2);
  const [children, setChildren] = useState(0);
  const [quote, setQuote] = useState(null);
  const nA = Math.min(50, Math.max(1, parseInt(adults) || 1));
  const nC = Math.min(50, Math.max(0, parseInt(children) || 0));
  const today = new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

  // live estimate from the server, so the price shown is exactly the price that gets saved
  useEffect(() => {
    let stale = false;
    const p = new URLSearchParams({ package_id: pkg.id, adults: nA, children: nC, ...(date && { travel_date: date }) });
    const id = setTimeout(() => {
      api("/api/quote?" + p).then((q) => { if (!stale) setQuote(q); }).catch(() => { if (!stale) setQuote(null); });
    }, 200);
    return () => { stale = true; clearTimeout(id); };
  }, [pkg.id, nA, nC, date]);

  async function submit(e) {
    e.preventDefault();
    setErr(""); setBusy(true);
    const f = new FormData(e.target);
    try {
      const b = await api("/api/bookings", { method: "POST", body: {
        package_id: pkg.id, travel_date: date || null, adults: nA, children: nC, notes: f.get("notes") || "" } });
      onDone(b);
    } catch (x) { setErr(x.message); setBusy(false); }
  }
  return (
    <Modal title={t("Book this package")} onClose={onClose}>
      <p className="modal-sub"><b>{t(pkg.name)}</b> · {t(`${pkg.nights} nights`)}</p>
      <form className="authform" onSubmit={submit}>
        <div><label htmlFor="b-date">{t("Travel date")}</label><input id="b-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} /></div>
        <div className="two">
          <div><label htmlFor="b-adults">{t("Adults")}</label><input id="b-adults" type="number" min="1" max="50" value={adults} onChange={(e) => setAdults(e.target.value)} required /></div>
          <div><label htmlFor="b-kids">{t("Children (2–11)")}</label><input id="b-kids" type="number" min="0" max="50" value={children} onChange={(e) => setChildren(e.target.value)} /></div>
        </div>
        <small className="hint">{t("Children under 2 travel free, so please don't count them.")}</small>
        <div><label htmlFor="b-notes">{t("Notes (optional)")}</label><textarea id="b-notes" name="notes" rows="3" maxLength={1000} /></div>
        {quote && (
          <div className="estimate">
            <span>{t("Estimated total")}</span>
            <b>{t("AED")} {money(quote.total)}</b>
            <small>{t(quote.season_label)} · <span dir="ltr">{quote.adults} × {money(quote.adult_price)}{quote.children > 0 && <> + {quote.children} × {money(quote.child_price)}</>}</span></small>
          </div>
        )}
        {!date && <p className="hint">{t("Pick your travel date to see the exact seasonal rate.")}</p>}
        <p className="hint">{t("This is a booking request with an estimated price (excluding flights). Our team will contact you to confirm the details and final price.")}</p>
        {err && <p className="autherr" role="alert">{t(err)}</p>}
        <button className="btn" type="submit" disabled={busy}>{t(busy ? "Please wait…" : "Send booking request")}</button>
      </form>
    </Modal>
  );
}

/* ---------- My account / My bookings page ---------- */
export function AccountPage({ flash, clearFlash }) {
  const t = useT();
  const lang = useLang();
  const { user, ready, openAuth, setUser, logout } = useAuth();
  const [rows, setRows] = useState(null);
  const [err, setErr] = useState("");
  const [saved, setSaved] = useState(false);
  const loc = lang === "ar" ? "ar-AE-u-nu-latn" : "en-GB";
  const fmt = (iso, dateOnly) => new Date(dateOnly ? iso + "T00:00:00" : iso).toLocaleDateString(loc, { day: "numeric", month: "short", year: "numeric" });

  useEffect(() => {
    if (!user) { setRows(null); return; }
    setErr("");
    api("/api/bookings").then(setRows).catch((e) => { setRows([]); setErr(e.message); });
  }, [user?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function cancel(b) {
    if (!window.confirm(t("Are you sure you want to cancel this booking request?"))) return;
    try {
      const nb = await api(`/api/bookings/${b.id}/cancel`, { method: "POST" });
      setRows((rs) => rs.map((x) => (x.id === nb.id ? nb : x)));
    } catch (e) { setErr(e.message); }
  }

  async function saveProfile(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    setSaved(false); setErr("");
    try {
      const d = await api("/api/me", { method: "PATCH", body: { name: f.get("name"), phone: f.get("phone") || "" } });
      setUser(d.user); setSaved(true);
    } catch (x) { setErr(x.message); }
  }

  if (!ready) return <section className="acct"><div className="wrap"><p className="empty">{t("Loading…")}</p></div></section>;

  if (!user) {
    return (
      <section className="acct"><div className="wrap">
        <div className="acct-card center">
          <h2>{t("My bookings")}</h2>
          <p>{t("Please log in to see your bookings.")}</p>
          <p><button type="button" className="btn" onClick={() => openAuth("login")}>{t("Log in")}</button>{" "}
            <button type="button" className="btn alt" onClick={() => openAuth("signup")}>{t("Sign up")}</button></p>
        </div>
      </div></section>
    );
  }

  return (
    <section className="acct"><div className="wrap">
      <div className="acct-head">
        <div><h2>{t("My account")}</h2><p>{t("Hello")}, {user.name}</p></div>
        <button type="button" className="btn alt sm" onClick={() => { logout(); window.location.hash = "top"; }}>{t("Log out")}</button>
      </div>

      {flash && <div className="flash" role="status"><span>{t("Your booking request has been received. Our team will contact you shortly.")} <b dir="ltr">{flash}</b></span>
        <button type="button" aria-label={t("Close")} onClick={clearFlash}>×</button></div>}
      {err && <p className="autherr" role="alert">{t(err)}</p>}

      <div className="acct-grid">
        <div className="acct-card">
          <h3>{t("Your profile")}</h3>
          <form className="authform" onSubmit={saveProfile} key={user.id}>
            <div><label htmlFor="p-name">{t("Full name")}</label><input id="p-name" name="name" defaultValue={user.name} required minLength={2} maxLength={100} /></div>
            {user.email && <div><label htmlFor="p-email">{t("Email")}</label><input id="p-email" value={user.email} readOnly dir="ltr" /></div>}
            <div><label htmlFor="p-phone">{t("Phone / WhatsApp")}</label><input id="p-phone" name="phone" type="tel" defaultValue={user.phone} maxLength={30} dir="ltr" /></div>
            {user.google && <p className="hint">{t("Signed in with Google")}</p>}
            {user.has_phone_login && <p className="hint">{t("You log in with your phone number.")}</p>}
            <div><button className="btn sm" type="submit">{t("Save changes")}</button>{saved && <span className="saved" role="status"> {t("Saved.")}</span>}</div>
          </form>
        </div>

        <div className="acct-main">
          <h3>{t("Your booking history")}</h3>
          <p className="hint">{t("Prices are estimates. Our team will contact you to confirm the details and final price of each booking request.")}</p>
          {!rows && <p className="empty">{t("Loading…")}</p>}
          {rows && rows.length === 0 && (
            <div className="acct-card center">
              <p>{t("You have no bookings yet.")}</p>
              <a className="btn" href="#packages">{t("Browse packages")}</a>
            </div>
          )}
          {rows && rows.map((b) => (
            <article className="bk" key={b.id}>
              <div className="bk-top"><h4>{t(b.package_name)}</h4><span className={"st st-" + b.status}>{t(STATUS[b.status] || b.status)}</span></div>
              <dl>
                <div><dt>{t("Reference")}</dt><dd dir="ltr">{b.ref}</dd></div>
                <div><dt>{t("Travel date")}</dt><dd>{b.travel_date ? fmt(b.travel_date, true) : t("Not decided yet")}</dd></div>
                <div><dt>{t("Travellers")}</dt><dd>{b.adults} {t("Adults")}{b.children > 0 && <>, {b.children} {t("Children")}</>}</dd></div>
                {b.season_label && <div><dt>{t("Season")}</dt><dd>{t(b.season_label)}</dd></div>}
                <div><dt>{t("Estimated total")}</dt><dd>{b.estimated_total != null ? <>{t("AED")} {money(b.estimated_total)}</> : "—"}</dd></div>
                <div><dt>{t("Booked on")}</dt><dd>{fmt(b.created_at)}</dd></div>
              </dl>
              {b.notes && <p className="bk-notes">{b.notes}</p>}
              {(b.status === "requested" || b.status === "confirmed") &&
                <button type="button" className="linkbtn danger" onClick={() => cancel(b)}>{t("Cancel booking")}</button>}
            </article>
          ))}
        </div>
      </div>
    </div></section>
  );
}
