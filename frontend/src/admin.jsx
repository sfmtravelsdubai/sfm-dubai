import { useEffect, useMemo, useState } from "react";
import { api } from "./auth.jsx";
import { money } from "./data.js";
import { PasswordInput } from "./password.jsx";

// Owner-only page at /#admin. English only. Not linked from the public site.
const STATUSES = ["requested", "confirmed", "completed", "cancelled"];
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const digits = (p) => (p || "").replace(/\D/g, "").replace(/^00/, "");
const d = (iso, dateOnly) => new Date(dateOnly ? iso + "T00:00:00" : iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
const fmtWhen = (s) => { const dt = new Date(String(s).replace(" ", "T") + "Z"); return isNaN(dt) ? s : dt.toLocaleString("en-GB", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
const fmtDay = (s) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? d(s, true) : s || "");
const enqClass = (st) => { const x = String(st || "").toLowerCase(); return /clos|done|complet/.test(x) ? "st-completed" : /contact|quot|book|confirm/.test(x) ? "st-confirmed" : "st-requested"; };
const enqMatches = (e, q) => [e.name, e.email, e.phone, e.message, e.ref].join("\n").toLowerCase().includes(q);
const matches = (b, q) => [b.customer_name, b.customer_email, b.customer_phone, b.package_name, b.ref].join("\n").toLowerCase().includes(q);

export default function AdminPage() {
  const [admin, setAdmin] = useState(null);      // null = checking, false = needs login, true = in
  const [rows, setRows] = useState(null);
  const [status, setStatus] = useState("");
  const [q, setQ] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [source, setSource] = useState("env");   // "env" = password still from the .env file, "portal" = changed here
  const [showPw, setShowPw] = useState(false);
  const [pwErr, setPwErr] = useState("");
  const [pwOk, setPwOk] = useState("");
  const [tab, setTab] = useState("bookings");
  const [enq, setEnq] = useState(null);          // { rows, sheets, source, warning }
  const [enqQ, setEnqQ] = useState("");
  const [enqErr, setEnqErr] = useState("");
  const [enqMsg, setEnqMsg] = useState("");
  const [enqBusy, setEnqBusy] = useState(false);

  useEffect(() => {   // keep this page out of search engines
    const m = document.createElement("meta");
    m.name = "robots"; m.content = "noindex,nofollow";
    document.head.appendChild(m);
    return () => m.remove();
  }, []);

  const load = () => api("/api/admin/bookings").then((r) => { setRows(r); setErr(""); })
    .catch((e) => { if (e.status === 403) setAdmin(false); else setErr(e.message); });

  const loadEnq = (refresh = false) => api("/api/admin/enquiries" + (refresh ? "?refresh=true" : ""))
    .then((r) => { setEnq(r); setEnqErr(""); })
    .catch((e) => { if (e.status === 403) setAdmin(false); else setEnqErr(e.message); });

  async function syncNow() {
    setEnqBusy(true); setEnqMsg(""); setEnqErr("");
    try {
      const r = await api("/api/admin/enquiries/sync", { method: "POST" });
      if (r.error) setEnqErr("Google Sheets did not accept the data yet: " + r.error);
      else setEnqMsg(r.synced ? `Copied ${r.synced} enquir${r.synced === 1 ? "y" : "ies"} to Google Sheets.` : "Everything is already in Google Sheets.");
      await loadEnq(true);
    } catch (x) { if (x.status === 403) setAdmin(false); else setEnqErr(x.message); }
    setEnqBusy(false);
  }

  useEffect(() => {
    api("/api/admin/session").then((s) => { setAdmin(s.admin); setSource(s.password_source || "env"); if (s.admin) { load(); loadEnq(); } }).catch(() => setAdmin(false));
  }, []);

  async function login(e) {
    e.preventDefault();
    setErr(""); setBusy(true);
    try {
      await api("/api/admin/login", { method: "POST", body: { token: new FormData(e.target).get("token") } });
      setAdmin(true); load(); loadEnq();
      api("/api/admin/session").then((s) => setSource(s.password_source || "env")).catch(() => {});
    } catch (x) { setErr(x.message); }
    setBusy(false);
  }
  async function logout() {
    await api("/api/admin/logout", { method: "POST" }).catch(() => {});
    setAdmin(false); setRows(null); setEnq(null);
  }
  async function changePw(e) {
    e.preventDefault();
    setPwErr(""); setPwOk("");
    const f = new FormData(e.target);
    if (f.get("new") !== f.get("confirm")) { setPwErr("The two new passwords don't match."); return; }
    setBusy(true);
    try {
      await api("/api/admin/password", { method: "POST", body: { current: f.get("current"), new: f.get("new") } });
      setShowPw(false); setSource("portal");
      setPwOk("Password changed. Other devices have been signed out. Use the new password next time you sign in.");
    } catch (x) { if (x.status === 403) setAdmin(false); else setPwErr(x.message); }
    setBusy(false);
  }
  async function setBookingStatus(b, next) {
    setErr("");
    try {
      const nb = await api(`/api/admin/bookings/${b.id}`, { method: "PATCH", body: { status: next } });
      setRows((rs) => rs.map((x) => (x.id === nb.id ? nb : x)));
    } catch (x) { setErr(x.message); }
  }

  const shown = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return (rows || []).filter((b) => (!status || b.status === status) && (!needle || matches(b, needle)));
  }, [rows, status, q]);
  const active = shown.filter((b) => b.status !== "cancelled");
  const value = active.reduce((a, b) => a + (b.estimated_total || 0), 0);
  const count = (s) => (rows || []).filter((b) => b.status === s).length;
  const xlsx = "/api/admin/bookings.xlsx?" + new URLSearchParams({ ...(status && { status }), ...(q.trim() && { q: q.trim() }) });

  if (admin === null) return <section className="acct"><div className="wrap"><p className="empty">Loading…</p></div></section>;

  if (!admin) {
    return (
      <section className="acct"><div className="wrap">
        <div className="acct-card center">
          <img className="auth-logo" src="/images/logo-sm.jpg" alt="SFM Travels" />
          <h2>Admin sign in</h2>
          <form className="authform" onSubmit={login}>
            <div><label htmlFor="adm">Admin token</label><PasswordInput id="adm" name="token" required autoComplete="current-password" autoFocus /></div>
            {err && <p className="autherr" role="alert">{err}</p>}
            <button className="btn" type="submit" disabled={busy}>{busy ? "Please wait…" : "Sign in"}</button>
          </form>
        </div>
      </div></section>
    );
  }

  return (
    <section className="acct admin"><div className="wrap">
      <div className="acct-head">
        <div><h2>Admin panel</h2><p>Bookings and enquiries from your customers</p></div>
        <div className="head-btns">
          <button type="button" className="btn alt sm" onClick={() => { setShowPw(!showPw); setPwErr(""); setPwOk(""); }}>Change password</button>
          <button type="button" className="btn alt sm" onClick={logout}>Sign out</button>
        </div>
      </div>

      {pwOk && <div className="flash" role="status"><span>{pwOk}</span><button type="button" aria-label="Close" onClick={() => setPwOk("")}>×</button></div>}
      {showPw && (
        <div className="acct-card pwcard">
          <h3>Change admin password</h3>
          <p className="hint">{source === "env"
            ? "You are still using the key from your .env file. Once you save a new password here, it replaces that key."
            : "Choose a new password of at least 10 characters. Other devices will be signed out."}</p>
          <form className="authform" onSubmit={changePw}>
            <div><label htmlFor="pw-cur">Current password</label><PasswordInput id="pw-cur" name="current" required autoComplete="current-password" /></div>
            <div><label htmlFor="pw-new">New password</label><PasswordInput id="pw-new" name="new" required minLength={10} autoComplete="new-password" /></div>
            <div><label htmlFor="pw-new2">Confirm new password</label><PasswordInput id="pw-new2" name="confirm" required minLength={10} autoComplete="new-password" /></div>
            {pwErr && <p className="autherr" role="alert">{pwErr}</p>}
            <div><button className="btn sm" type="submit" disabled={busy}>Save new password</button>{" "}
              <button type="button" className="linkbtn" onClick={() => setShowPw(false)}>Cancel</button></div>
          </form>
        </div>
      )}

      <div className="tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "bookings"} className={"tab" + (tab === "bookings" ? " on" : "")} onClick={() => setTab("bookings")}>Bookings{rows && <span className="badge">{rows.length}</span>}</button>
        <button type="button" role="tab" aria-selected={tab === "enquiries"} className={"tab" + (tab === "enquiries" ? " on" : "")} onClick={() => setTab("enquiries")}>Enquiries{enq && <span className="badge">{enq.rows.length}</span>}</button>
      </div>

      {tab === "bookings" && (
        <>
      <div className="stats">
        <button type="button" className={"stat" + (!status ? " on" : "")} onClick={() => setStatus("")}><b>{rows ? rows.length : "–"}</b><span>All</span></button>
        {STATUSES.map((s) => (
          <button type="button" key={s} className={"stat st-" + s + (status === s ? " on" : "")} onClick={() => setStatus(status === s ? "" : s)}>
            <b>{rows ? count(s) : "–"}</b><span>{cap(s)}</span></button>
        ))}
      </div>

      <div className="toolbar">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name, email, phone, package or reference" aria-label="Search bookings" />
        <button type="button" className="btn alt sm" onClick={load}>Refresh</button>
        <a className="btn sm" href={xlsx} download>Download Excel ({shown.length})</a>
      </div>
      {err && <p className="autherr" role="alert">{err}</p>}
      {rows && <p className="hint admin-total">Estimated value of {active.length} active booking{active.length === 1 ? "" : "s"} shown (cancelled excluded): <b>AED {money(value)}</b></p>}

      {rows && shown.length === 0 && <div className="acct-card center"><p>{rows.length ? "No bookings match these filters." : "No bookings yet."}</p></div>}
      {shown.length > 0 && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead><tr><th>Ref</th><th>Customer &amp; contact</th><th>Package</th><th>Travel date</th><th>Guests</th><th>Est. total</th><th>Status</th><th>Notes</th></tr></thead>
            <tbody>
              {shown.map((b) => (
                <tr key={b.id}>
                  <td data-label="Ref"><b dir="ltr">{b.ref}</b><small>{d(b.created_at)}</small></td>
                  <td data-label="Customer">
                    <b>{b.customer_name}</b>
                    {b.customer_email && <a href={"mailto:" + b.customer_email} dir="ltr">{b.customer_email}</a>}
                    {b.customer_phone
                      ? <span><a href={"tel:" + b.customer_phone} dir="ltr">{b.customer_phone}</a>{" · "}
                          <a href={"https://wa.me/" + digits(b.customer_phone)} target="_blank" rel="noreferrer">WhatsApp</a></span>
                      : <small>No phone given</small>}
                  </td>
                  <td data-label="Package"><b>{b.package_name}</b><small>{b.nights} nights</small></td>
                  <td data-label="Travel date">{b.travel_date ? d(b.travel_date, true) : <small>Not decided</small>}{b.season_label && <small>{b.season_label}</small>}</td>
                  <td data-label="Guests">{b.adults} adult{b.adults === 1 ? "" : "s"}{b.children > 0 && <small>{b.children} child{b.children === 1 ? "" : "ren"}</small>}</td>
                  <td data-label="Est. total">{b.estimated_total != null ? <><b>AED {money(b.estimated_total)}</b><small>{b.adults} × {money(b.price_per_person)}{b.children > 0 && <> + {b.children} × {money(b.child_price)}</>}</small></> : <small>—</small>}</td>
                  <td data-label="Status">
                    <select className={"st st-" + b.status} value={b.status} onChange={(e) => setBookingStatus(b, e.target.value)} aria-label={"Status of " + b.ref}>
                      {STATUSES.map((s) => <option key={s} value={s}>{cap(s)}</option>)}
                    </select>
                  </td>
                  <td data-label="Notes" className="notes">{b.notes || <small>—</small>}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
        </>
      )}

      {tab === "enquiries" && (
        <div className="enq">
          {enq && (enq.sheets.configured ? (
            <div className="sheetbar on">
              <span>● Google Sheets connected{enq.source === "sheet" ? ". Showing live data from your sheet." : "."}</span>
              <a className="btn alt sm" href={enq.sheets.url} target="_blank" rel="noreferrer">Open Google Sheet</a>
            </div>
          ) : (
            <div className="sheetbar off"><span>Google Sheets is not connected yet. Enquiries are safely saved on the server. {enq.sheets.problem || "To store them in a Google Sheet too, follow “Google Sheets setup” in the README."}</span></div>
          ))}
          {enq?.warning && <p className="autherr" role="alert">{enq.warning}</p>}
          {enqErr && <p className="autherr" role="alert">{enqErr}</p>}
          {enqMsg && <div className="flash" role="status"><span>{enqMsg}</span><button type="button" aria-label="Close" onClick={() => setEnqMsg("")}>×</button></div>}
          <div className="toolbar">
            <input type="search" value={enqQ} onChange={(e) => setEnqQ(e.target.value)} placeholder="Search name, email, phone or message" aria-label="Search enquiries" />
            <button type="button" className="btn alt sm" onClick={() => loadEnq(true)}>Refresh</button>
            {enq?.sheets.configured && enq.sheets.pending > 0 && <button type="button" className="btn sm" disabled={enqBusy} onClick={syncNow}>{enqBusy ? "Syncing…" : `Sync ${enq.sheets.pending} waiting to Google Sheets`}</button>}
          </div>
          {!enq && !enqErr && <p className="empty">Loading…</p>}
          {enq && (() => {
            const needle = enqQ.trim().toLowerCase();
            const list = enq.rows.filter((e) => !needle || enqMatches(e, needle));
            if (list.length === 0) return <div className="acct-card center"><p>{enq.rows.length ? "No enquiries match your search." : "No enquiries yet."}</p></div>;
            return (
              <div className="tbl-wrap">
                <table className="tbl">
                  <thead><tr><th>Received</th><th>Customer &amp; contact</th><th>Travel date</th><th>Guests</th><th>Message</th><th>Status</th></tr></thead>
                  <tbody>
                    {list.map((e) => {
                      const m = /^\[Package: (.+?)\]\s*([\s\S]*)$/.exec(e.message || "");
                      return (
                        <tr key={e.ref + e.received}>
                          <td data-label="Received"><b dir="ltr">{e.ref}</b><small>{fmtWhen(e.received)}</small></td>
                          <td data-label="Customer">
                            <b>{e.name}</b>
                            {e.email && <a href={"mailto:" + e.email} dir="ltr">{e.email}</a>}
                            {e.phone ? <span><a href={"tel:" + e.phone} dir="ltr">{e.phone}</a>{" · "}<a href={"https://wa.me/" + digits(e.phone)} target="_blank" rel="noreferrer">WhatsApp</a></span> : <small>No phone given</small>}
                          </td>
                          <td data-label="Travel date">{e.travel_date ? fmtDay(e.travel_date) : <small>Not decided</small>}</td>
                          <td data-label="Guests">{e.travellers}</td>
                          <td data-label="Message" className="notes">{m ? <><b>{m[1]}</b>{m[2] && <span>{m[2]}</span>}</> : (e.message || <small>—</small>)}</td>
                          <td data-label="Status">
                            <span className={"st " + enqClass(e.status)}>{e.status || "New"}</span>
                            {e.pending && <small className="chip" title="Saved on the server; not in Google Sheets yet">Waiting for Google Sheets</small>}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            );
          })()}
        </div>
      )}
    </div></section>
  );
}
