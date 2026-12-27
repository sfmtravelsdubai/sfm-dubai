"""SFM Travels - FastAPI backend: website, enquiries, user accounts and bookings.

Environment variables
  ADMIN_TOKEN       first admin password for /#admin. Once you change it inside the admin panel, the new
                    password is stored (hashed) in the database and this value is no longer used.

  SMS_PROVIDER      phone-number login by one-time code (OTP): "twilio" to really send SMS, "console" to just
                    print codes in the server window for testing, empty = phone login switched off.
  TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN, and TWILIO_FROM (or TWILIO_MESSAGING_SERVICE_SID): needed for "twilio".

  GOOGLE_SHEET_ID   id of the Google Sheet that stores enquiries (the long text in the sheet's web address)
  GOOGLE_SERVICE_ACCOUNT_FILE / GOOGLE_SERVICE_ACCOUNT_JSON   the Google service-account key (file path, or its text)
  GOOGLE_SHEET_TAB  name of the sheet tab (default "Enquiries")

  CRM_URL           address of the SFM CRM (https://...). Enquiries are also sent there as leads. Empty = off.
  CRM_INTAKE_KEY    the CRM's key for this website (INTAKE_KEY_COM in the CRM's server/.env)

All of these can be written in a file called .env next to main.py (see .env.example).
  JWT_SECRET        long random string used to sign login sessions (REQUIRED in production)
  GOOGLE_CLIENT_ID  OAuth client ID for "Sign in with Google" (optional; hides the button if empty)
  DATABASE_URL      Postgres connection string (postgresql://...). Use this on a live host. Empty = SQLite file.
  DB_PATH           path of the SQLite file when DATABASE_URL is empty (default: ./enquiries.db)
"""

import atexit
import base64
import hashlib
import hmac
import io
import json
import os
import re
import secrets
import sqlite3
import threading
import time
import urllib.error
import urllib.parse
import urllib.request
from collections import defaultdict, deque
from contextlib import asynccontextmanager, contextmanager
from datetime import date, datetime, timedelta, timezone
from pathlib import Path

import jwt
from openpyxl import Workbook
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from fastapi import BackgroundTasks, Cookie, Depends, FastAPI, Header, HTTPException, Query, Request, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

BASE = Path(__file__).parent


def _load_dotenv(path: Path):
    """Tiny .env reader: KEY=value lines. Real environment variables (e.g. set in a host's dashboard) win."""
    try:
        lines = path.read_text(encoding="utf-8").splitlines()
    except FileNotFoundError:
        return
    for line in lines:
        line = line.strip()
        if not line or line.startswith("#") or "=" not in line:
            continue
        k, v = line.split("=", 1)
        os.environ.setdefault(k.strip(), v.strip().strip('"').strip("'"))


_load_dotenv(BASE / ".env")
DB_PATH = os.getenv("DB_PATH", str(BASE / "enquiries.db"))
DATABASE_URL = os.getenv("DATABASE_URL", "").strip()  # set = Postgres, empty = the SQLite file above
if not DATABASE_URL and os.getenv("RENDER"):
    print("WARNING: DATABASE_URL is not set. Data is kept in a local file, which Render erases on every restart "
          "unless DB_PATH is on a persistent disk.", flush=True)
ADMIN_TOKEN = os.getenv("ADMIN_TOKEN", "")  # set this to read enquiries / manage bookings
GOOGLE_CLIENT_ID = os.getenv("GOOGLE_CLIENT_ID", "")
JWT_SECRET = os.getenv("JWT_SECRET", "")
if not JWT_SECRET:
    JWT_SECRET = secrets.token_urlsafe(48)
    print("WARNING: JWT_SECRET is not set. Logins will be reset every time the server restarts. "
          "Set JWT_SECRET to a long random string in production.")

if ADMIN_TOKEN and len(ADMIN_TOKEN) < 12:
    print("WARNING: ADMIN_TOKEN is short. Use at least 12 characters, or change the password in the admin panel.")

SMS_PROVIDER = os.getenv("SMS_PROVIDER", "").strip().lower()
TWILIO_SID = os.getenv("TWILIO_ACCOUNT_SID", "").strip()
TWILIO_TOKEN = os.getenv("TWILIO_AUTH_TOKEN", "").strip()
TWILIO_FROM = os.getenv("TWILIO_FROM", "").strip()
TWILIO_MSG_SERVICE = os.getenv("TWILIO_MESSAGING_SERVICE_SID", "").strip()
SMS_ENABLED = SMS_PROVIDER == "console" or (
    SMS_PROVIDER == "twilio" and bool(TWILIO_SID and TWILIO_TOKEN and (TWILIO_FROM or TWILIO_MSG_SERVICE)))
if SMS_PROVIDER == "console":
    print("NOTE: SMS_PROVIDER=console. Phone login codes are printed in this window and NOT sent to anyone. "
          "Use SMS_PROVIDER=twilio for real customers.")
elif SMS_PROVIDER and not SMS_ENABLED:
    print("WARNING: SMS_PROVIDER is set but incomplete (Twilio needs TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and "
          "TWILIO_FROM or TWILIO_MESSAGING_SERVICE_SID). Phone login is switched off.")

SHEET_ID = os.getenv("GOOGLE_SHEET_ID", "").strip()
SHEET_TAB = os.getenv("GOOGLE_SHEET_TAB", "Enquiries").strip() or "Enquiries"
SHEET_PROBLEM = ""


def _load_service_account() -> dict | None:
    global SHEET_PROBLEM
    raw = os.getenv("GOOGLE_SERVICE_ACCOUNT_JSON", "").strip()
    path = os.getenv("GOOGLE_SERVICE_ACCOUNT_FILE", "").strip() or "google-service-account.json"
    try:
        if raw:
            return json.loads(raw)
        p = Path(path) if Path(path).is_absolute() else BASE / path
        if p.exists():
            return json.loads(p.read_text(encoding="utf-8"))
    except Exception as e:
        SHEET_PROBLEM = f"The Google service-account key could not be read ({type(e).__name__}). Check the file/JSON."
        return None
    return None


SERVICE_ACCOUNT = _load_service_account()
SHEETS_ENABLED = bool(SHEET_ID and SERVICE_ACCOUNT and SERVICE_ACCOUNT.get("client_email") and SERVICE_ACCOUNT.get("private_key"))
if SHEET_ID and not SHEETS_ENABLED:
    SHEET_PROBLEM = SHEET_PROBLEM or "GOOGLE_SHEET_ID is set but the service-account key file (google-service-account.json) is missing."
    print("WARNING:", SHEET_PROBLEM)
elif SERVICE_ACCOUNT and not SHEET_ID:
    SHEET_PROBLEM = "A service-account key was found but GOOGLE_SHEET_ID is empty."
    print("WARNING:", SHEET_PROBLEM)

CRM_URL = os.getenv("CRM_URL", "").strip().rstrip("/")
CRM_KEY = os.getenv("CRM_INTAKE_KEY", "").strip()
CRM_RETRY_SECONDS = 300
# The key and customers' details must not travel unencrypted, except to a CRM on this same computer.
CRM_ENABLED = bool(CRM_KEY) and (CRM_URL.startswith("https://")
                                 or urllib.parse.urlsplit(CRM_URL).hostname in ("localhost", "127.0.0.1"))
if (CRM_URL or CRM_KEY) and not CRM_ENABLED:
    print("WARNING: enquiries are NOT sent to the CRM. Set both CRM_URL (starting with https://) and CRM_INTAKE_KEY.", flush=True)

OTP_DIGITS = 6
OTP_TTL = 300          # a code works for 5 minutes
OTP_RESEND = 30        # seconds before another code can be requested for the same number
OTP_MAX_PER_10MIN = 3  # codes per phone number per 10 minutes
OTP_MAX_WRONG = 5      # wrong guesses before a code is locked
SESSION_DAYS = 30
COOKIE = "sfm_session"
ADMIN_COOKIE = "sfm_admin"
ADMIN_HOURS = 12
EMAIL_RE = r"^[^@\s]+@[^@\s]+\.[^@\s]+$"
BOOKING_STATUSES = ("requested", "confirmed", "completed", "cancelled")
MAX_OPEN_REQUESTS = 20
CURRENCY = "AED"

# ---- Pricing rules (ESTIMATES). Each package's price= is the REGULAR-season rate per adult. Edit freely.
# (name, multiplier of the regular rate, label shown to customers)
SEASONS = {
    "festive": (1.40, "Festive season"),    # 20 Dec - 5 Jan
    "peak": (1.20, "Peak season"),          # Nov - Mar (outside the festive dates)
    "regular": (1.00, "Regular season"),    # Apr and Oct
    "summer": (0.75, "Summer season"),      # May - Sep
}
CHILD_RATE = 0.70   # children aged 2-11 pay 70% of the adult rate; under 2 travel free (not counted)


def season_for(d: date | None) -> str:
    if d is None:
        return "regular"
    if (d.month, d.day) >= (12, 20) or (d.month, d.day) <= (1, 5):
        return "festive"
    if d.month in (11, 12, 1, 2, 3):
        return "peak"
    if 5 <= d.month <= 9:
        return "summer"
    return "regular"


def round10(x: float) -> int:
    return int(x / 10.0 + 0.5) * 10   # half-up (Python's round() would round 7125 down to 7120)


def quote(pkg: dict, d: date | None, adults: int, children: int) -> dict:
    season = season_for(d)
    mult, label = SEASONS[season]
    adult_price = round10(pkg["price"] * mult)
    child_price = round10(adult_price * CHILD_RATE)
    return dict(package_id=pkg["id"], season=season, season_label=label, adults=adults, children=children,
                adult_price=adult_price, child_price=child_price,
                total=adults * adult_price + children * child_price, currency=CURRENCY, has_date=d is not None)


@asynccontextmanager
async def lifespan(_app):
    if CRM_ENABLED:
        threading.Thread(target=crm_retry_loop, daemon=True).start()
    yield


app = FastAPI(title="SFM Travels", lifespan=lifespan)


# ----------------------------------------------------------------------------- database
# Queries are written once, with "?" placeholders, and must be valid in both SQLite and Postgres.
class PgSession:
    """Gives a Postgres connection the same execute()/executemany() calls the app uses on SQLite."""

    def __init__(self, con):
        self._con = con

    @staticmethod
    def _sql(sql: str) -> str:
        return sql.replace("%", "%%").replace("?", "%s")

    @staticmethod
    def _args(args):   # Postgres text cannot hold NUL characters (SQLite can)
        return tuple(a.replace("\x00", "") if isinstance(a, str) else a for a in args)

    def execute(self, sql: str, args=()):
        return self._con.execute(self._sql(sql), self._args(args))

    def executemany(self, sql: str, rows):
        with self._con.cursor() as cur:
            cur.executemany(self._sql(sql), [self._args(r) for r in rows])


if DATABASE_URL:
    from psycopg.rows import dict_row
    from psycopg_pool import ConnectionPool

    # check: hosted databases drop idle connections, so test one before using it.
    # prepare_threshold=None: needed for pooled (PgBouncer) addresses such as Neon's "-pooler" host.
    POOL = ConnectionPool(DATABASE_URL, min_size=1, max_size=5, timeout=20, max_idle=240, open=True,
                          check=ConnectionPool.check_connection,
                          kwargs={"row_factory": dict_row, "prepare_threshold": None, "connect_timeout": 15})
    atexit.register(POOL.close)
FOR_UPDATE = " FOR UPDATE" if DATABASE_URL else ""   # row lock; SQLite has no such clause


@contextmanager
def session():
    """One transaction: commits at the end, rolls back if anything raises."""
    if DATABASE_URL:
        with POOL.connection() as con:
            yield PgSession(con)
        return
    con = sqlite3.connect(DB_PATH)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    try:
        yield con
        con.commit()
    except Exception:
        con.rollback()
        raise
    finally:
        con.close()


USERS_DDL = """CREATE TABLE {name}(
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            email TEXT UNIQUE,
            password_hash TEXT,
            name TEXT NOT NULL,
            phone TEXT NOT NULL DEFAULT '',
            google_sub TEXT UNIQUE,
            phone_login TEXT UNIQUE,
            email_verified INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL)"""


def migrate_users_table():
    """Older databases: make email optional (phone-only accounts) and add phone_login. Keeps all rows and ids."""
    con = sqlite3.connect(DB_PATH, isolation_level=None)
    try:
        info = con.execute("PRAGMA table_info(users)").fetchall()
        if not info:
            return  # brand-new database, created below
        email_required = any(r[1] == "email" and r[3] == 1 for r in info)
        has_phone_login = any(r[1] == "phone_login" for r in info)
        if email_required or not has_phone_login:
            con.execute("PRAGMA foreign_keys=OFF")
            con.execute("BEGIN")
            con.execute(USERS_DDL.format(name="users_new"))
            con.execute("INSERT INTO users_new(id,email,password_hash,name,phone,google_sub,email_verified,created_at) "
                        "SELECT id,email,password_hash,name,phone,google_sub,email_verified,created_at FROM users")
            con.execute("DROP TABLE users")
            con.execute("ALTER TABLE users_new RENAME TO users")
            con.execute("COMMIT")
            con.execute("PRAGMA foreign_keys=ON")
    finally:
        con.close()


PG_SCHEMA = """
CREATE TABLE IF NOT EXISTS users(
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    email TEXT UNIQUE,
    password_hash TEXT,
    name TEXT NOT NULL,
    phone TEXT NOT NULL DEFAULT '',
    google_sub TEXT UNIQUE,
    phone_login TEXT UNIQUE,
    email_verified INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL);

CREATE TABLE IF NOT EXISTS enquiries(
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    created_at TEXT, name TEXT, phone TEXT, email TEXT,
    travel_date TEXT, travellers INTEGER, message TEXT, language TEXT,
    user_id INTEGER, uid TEXT,
    sheet_synced INTEGER NOT NULL DEFAULT 0, sheet_error TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS idx_enq_uid ON enquiries(uid);
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS crm_synced INTEGER NOT NULL DEFAULT 0;
ALTER TABLE enquiries ADD COLUMN IF NOT EXISTS crm_error TEXT;

CREATE TABLE IF NOT EXISTS otp_codes(
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    phone TEXT NOT NULL,
    code_hash TEXT NOT NULL,
    created_at DOUBLE PRECISION NOT NULL,  -- not REAL: in Postgres that is too coarse for a Unix time
    expires_at DOUBLE PRECISION NOT NULL,
    attempts INTEGER NOT NULL DEFAULT 0,
    used INTEGER NOT NULL DEFAULT 0);
CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_codes(phone, id DESC);

CREATE TABLE IF NOT EXISTS bookings(
    id INTEGER GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(id),
    package_id INTEGER NOT NULL,
    package_name TEXT NOT NULL,
    nights INTEGER,
    travel_date TEXT,
    travellers INTEGER NOT NULL,
    price_per_person INTEGER,
    adults INTEGER, children INTEGER NOT NULL DEFAULT 0, season TEXT,
    child_price INTEGER, estimated_total INTEGER,
    notes TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'requested',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, id DESC);

CREATE TABLE IF NOT EXISTS admin_settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
"""


def init_postgres():
    with POOL.connection() as con:
        con.execute("SELECT pg_advisory_xact_lock(727001)")   # old and new server may start together during a deploy
        con.execute(PG_SCHEMA)


def init_sqlite():
    migrate_users_table()
    with session() as con:
        con.executescript(
            """
            CREATE TABLE IF NOT EXISTS enquiries(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                created_at TEXT, name TEXT, phone TEXT, email TEXT,
                travel_date TEXT, travellers INTEGER, message TEXT, language TEXT);

            CREATE TABLE IF NOT EXISTS users(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                email TEXT UNIQUE,
                password_hash TEXT,
                name TEXT NOT NULL,
                phone TEXT NOT NULL DEFAULT '',
                google_sub TEXT UNIQUE,
                phone_login TEXT UNIQUE,
                email_verified INTEGER NOT NULL DEFAULT 0,
                created_at TEXT NOT NULL);

            CREATE TABLE IF NOT EXISTS otp_codes(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                phone TEXT NOT NULL,
                code_hash TEXT NOT NULL,
                created_at REAL NOT NULL,
                expires_at REAL NOT NULL,
                attempts INTEGER NOT NULL DEFAULT 0,
                used INTEGER NOT NULL DEFAULT 0);
            CREATE INDEX IF NOT EXISTS idx_otp_phone ON otp_codes(phone, id DESC);

            CREATE TABLE IF NOT EXISTS bookings(
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                user_id INTEGER NOT NULL REFERENCES users(id),
                package_id INTEGER NOT NULL,
                package_name TEXT NOT NULL,
                nights INTEGER,
                travel_date TEXT,
                travellers INTEGER NOT NULL,
                price_per_person INTEGER,
                adults INTEGER, children INTEGER NOT NULL DEFAULT 0, season TEXT,
                child_price INTEGER, estimated_total INTEGER,
                notes TEXT NOT NULL DEFAULT '',
                status TEXT NOT NULL DEFAULT 'requested',
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL);
            CREATE INDEX IF NOT EXISTS idx_bookings_user ON bookings(user_id, id DESC);

            CREATE TABLE IF NOT EXISTS admin_settings(key TEXT PRIMARY KEY, value TEXT NOT NULL);
            """
        )
        # older databases: link enquiries to an account when the visitor was logged in
        have_e = [r["name"] for r in con.execute("PRAGMA table_info(enquiries)")]
        for col, decl in (("user_id", "INTEGER"), ("uid", "TEXT"), ("sheet_synced", "INTEGER NOT NULL DEFAULT 0"), ("sheet_error", "TEXT"),
                          ("crm_synced", "INTEGER NOT NULL DEFAULT 0"), ("crm_error", "TEXT")):
            if col not in have_e:
                con.execute(f"ALTER TABLE enquiries ADD COLUMN {col} {decl}")
        for r in con.execute("SELECT id FROM enquiries WHERE uid IS NULL").fetchall():   # old rows get a stable reference too
            con.execute("UPDATE enquiries SET uid=? WHERE id=?", ("ENQ-" + secrets.token_hex(4).upper(), r["id"]))
        con.execute("CREATE UNIQUE INDEX IF NOT EXISTS idx_enq_uid ON enquiries(uid)")
        # databases created before estimated prices existed
        have = [r["name"] for r in con.execute("PRAGMA table_info(bookings)")]
        for col, decl in (("price_per_person", "INTEGER"), ("adults", "INTEGER"), ("children", "INTEGER NOT NULL DEFAULT 0"),
                          ("season", "TEXT"), ("child_price", "INTEGER"), ("estimated_total", "INTEGER")):
            if col not in have:
                con.execute(f"ALTER TABLE bookings ADD COLUMN {col} {decl}")


if DATABASE_URL:
    init_postgres()
else:
    init_sqlite()


def now_iso():
    return datetime.now(timezone.utc).isoformat()


# ----------------------------------------------------------------------------- security helpers
def hash_pw(pw: str) -> str:
    salt = os.urandom(16)
    h = hashlib.scrypt(pw.encode(), salt=salt, n=2**14, r=8, p=1, dklen=32)
    return f"scrypt${salt.hex()}${h.hex()}"


def check_pw(pw: str, stored: str | None) -> bool:
    try:
        _, salt, h = (stored or "").split("$")
        calc = hashlib.scrypt(pw.encode(), salt=bytes.fromhex(salt), n=2**14, r=8, p=1, dklen=32)
        return hmac.compare_digest(calc.hex(), h)
    except Exception:
        return False


DUMMY_HASH = hash_pw("not-a-real-password")  # makes "unknown email" take as long as "wrong password"

_fails: dict[str, deque] = defaultdict(deque)


def throttle_check(key: str, limit: int = 8, window: int = 300):
    q, now = _fails[key], time.time()
    while q and q[0] < now - window:
        q.popleft()
    if len(q) >= limit:
        raise HTTPException(429, "Too many attempts. Please wait a few minutes and try again.")


def throttle_fail(key: str):
    _fails[key].append(time.time())


def client_ip(req: Request) -> str:
    fwd = req.headers.get("x-forwarded-for", "")
    return fwd.split(",")[0].strip() if fwd else (req.client.host if req.client else "?")


def make_token(uid: int) -> str:
    exp = datetime.now(timezone.utc) + timedelta(days=SESSION_DAYS)
    return jwt.encode({"sub": str(uid), "exp": exp}, JWT_SECRET, algorithm="HS256")


def is_https(req: Request) -> bool:
    return req.url.scheme == "https" or req.headers.get("x-forwarded-proto") == "https"


def start_session(resp: Response, req: Request, uid: int):
    resp.set_cookie(COOKIE, make_token(uid), max_age=SESSION_DAYS * 86400, httponly=True,
                    samesite="lax", secure=is_https(req), path="/")


def optional_user(token: str | None = Cookie(default=None, alias=COOKIE)):
    if not token:
        return None
    try:
        uid = int(jwt.decode(token, JWT_SECRET, algorithms=["HS256"])["sub"])
    except Exception:
        return None
    with session() as con:
        row = con.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone()
    return dict(row) if row else None


def current_user(user=Depends(optional_user)):
    if not user:
        raise HTTPException(401, "Please log in to continue.")
    return user


def admin_state() -> tuple[str | None, int]:
    """(password hash set from the admin panel or None, session version). Bumping the version signs everyone out."""
    with session() as con:
        kv = {r["key"]: r["value"] for r in con.execute("SELECT key, value FROM admin_settings")}
    return kv.get("pw_hash"), int(kv.get("pw_version", 0))


def _token_ok(given: str) -> bool:
    stored, _ = admin_state()
    if stored:  # password was changed in the admin panel: that one is the only valid password now
        return check_pw(given, stored)
    return bool(ADMIN_TOKEN) and secrets.compare_digest(given.encode(), ADMIN_TOKEN.encode())


def admin_configured() -> bool:
    return bool(admin_state()[0] or ADMIN_TOKEN)


def make_admin_cookie(resp: Response, req: Request, version: int):
    exp = datetime.now(timezone.utc) + timedelta(hours=ADMIN_HOURS)
    resp.set_cookie(ADMIN_COOKIE, jwt.encode({"role": "admin", "v": version, "exp": exp}, JWT_SECRET, algorithm="HS256"),
                    max_age=ADMIN_HOURS * 3600, httponly=True, samesite="strict", secure=is_https(req), path="/")


def _admin_cookie_ok(tok: str | None) -> bool:
    try:
        p = jwt.decode(tok, JWT_SECRET, algorithms=["HS256"]) if tok else {}
        return p.get("role") == "admin" and p.get("v", 0) == admin_state()[1]
    except Exception:
        return False


def is_admin(req: Request, x_admin_token: str = Header(default=""),
             tok: str | None = Cookie(default=None, alias=ADMIN_COOKIE)) -> bool:
    """Admin = the admin panel's login cookie, or the X-Admin-Token header (for curl / scripts)."""
    if x_admin_token:
        key = "adminhdr:" + client_ip(req)
        throttle_check(key, limit=10, window=900)
        if _token_ok(x_admin_token):
            return True
        throttle_fail(key)
    return _admin_cookie_ok(tok)


def require_admin(ok: bool = Depends(is_admin)):
    if not ok:
        raise HTTPException(403, "Forbidden")


def public_user(u: dict) -> dict:
    return dict(id=u["id"], email=u["email"], name=u["name"], phone=u["phone"],
                google=bool(u["google_sub"]), has_password=bool(u["password_hash"]),
                has_phone_login=bool(u["phone_login"]), created_at=u["created_at"])


def public_booking(b) -> dict:
    d = dict(b)
    d["ref"] = f"SFM-{d['id']:05d}"
    if d.get("adults") is None:  # booked before adults/children/seasons existed: no child discount, flat rate
        pkg = next((p for p in PACKAGES if p["id"] == d["package_id"]), None)
        rate = d.get("price_per_person") if d.get("price_per_person") is not None else (pkg["price"] if pkg else None)
        d.update(adults=d["travellers"], children=0, season=None, price_per_person=rate, child_price=rate,
                 estimated_total=rate * d["travellers"] if rate is not None else None)
    d["season_label"] = SEASONS[d["season"]][1] if d.get("season") in SEASONS else None
    d["currency"] = CURRENCY
    return d


# ---- Google Sheets (service account, plain REST: no extra libraries besides PyJWT[crypto])
SHEET_HEADERS = ["Reference", "Received (UTC)", "Name", "Phone", "Email", "Travel date", "Travellers", "Message", "Language", "Status"]
_gtoken = {"v": None, "exp": 0.0}
_gtoken_lock = threading.Lock()
_sync_lock = threading.Lock()
_sheet_ready = {"ok": False}
_sheet_cache = {"t": 0.0, "rows": None}
SHEET_CACHE_SECONDS = 15


def _http_json(method: str, url: str, body=None, headers=None, form=None, timeout: int = 10) -> dict:
    data, h = None, dict(headers or {})
    if form is not None:
        data, h["Content-Type"] = urllib.parse.urlencode(form).encode(), "application/x-www-form-urlencoded"
    elif body is not None:
        data, h["Content-Type"] = json.dumps(body).encode(), "application/json"
    try:
        with urllib.request.urlopen(urllib.request.Request(url, data=data, method=method, headers=h), timeout=timeout) as r:
            return json.loads(r.read() or b"{}")
    except urllib.error.HTTPError as e:
        raise RuntimeError(f"Google replied {e.code}: {e.read().decode('utf-8', 'ignore')[:200]}")


def google_token() -> str:
    with _gtoken_lock:
        if _gtoken["v"] and time.time() < _gtoken["exp"] - 60:
            return _gtoken["v"]
        now = int(time.time())
        assertion = jwt.encode({"iss": SERVICE_ACCOUNT["client_email"], "scope": "https://www.googleapis.com/auth/spreadsheets",
                                "aud": "https://oauth2.googleapis.com/token", "iat": now, "exp": now + 3600},
                               SERVICE_ACCOUNT["private_key"], algorithm="RS256")
        r = _http_json("POST", "https://oauth2.googleapis.com/token",
                       form={"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": assertion})
        _gtoken["v"], _gtoken["exp"] = r["access_token"], time.time() + int(r.get("expires_in", 3600))
        return _gtoken["v"]


def sheets_call(method: str, path: str, body=None, params=None) -> dict:
    url = f"https://sheets.googleapis.com/v4/spreadsheets/{SHEET_ID}{path}"
    if params:
        url += "?" + urllib.parse.urlencode(params)
    return _http_json(method, url, body=body, headers={"Authorization": "Bearer " + google_token()})


def _rng(a1: str) -> str:
    return urllib.parse.quote(f"'{SHEET_TAB}'!{a1}", safe="")


def sheets_ensure_tab():
    """Create the tab and a bold, frozen header row the first time. Safe to call repeatedly."""
    if _sheet_ready["ok"]:
        return
    meta = sheets_call("GET", "", params={"fields": "sheets.properties(sheetId,title)"})
    props = {p["properties"]["title"]: p["properties"]["sheetId"] for p in meta.get("sheets", [])}
    if SHEET_TAB not in props:
        r = sheets_call("POST", ":batchUpdate", {"requests": [{"addSheet": {"properties": {"title": SHEET_TAB}}}]})
        props[SHEET_TAB] = r["replies"][0]["addSheet"]["properties"]["sheetId"]
    if not sheets_call("GET", "/values/" + _rng("A1:J1")).get("values"):
        sheets_call("PUT", "/values/" + _rng("A1:J1"), {"values": [SHEET_HEADERS]}, params={"valueInputOption": "RAW"})
        sid = props[SHEET_TAB]
        sheets_call("POST", ":batchUpdate", {"requests": [
            {"repeatCell": {"range": {"sheetId": sid, "startRowIndex": 0, "endRowIndex": 1},
                            "cell": {"userEnteredFormat": {"textFormat": {"bold": True}}}, "fields": "userEnteredFormat.textFormat.bold"}},
            {"updateSheetProperties": {"properties": {"sheetId": sid, "gridProperties": {"frozenRowCount": 1}}, "fields": "gridProperties.frozenRowCount"}}]})
    _sheet_ready["ok"] = True


def _sheet_row(e) -> list:
    return [e["uid"], (e["created_at"] or "")[:19].replace("T", " "), e["name"], e["phone"], e["email"],
            e["travel_date"] or "", e["travellers"], e["message"] or "", e["language"] or "", "New"]


def sync_pending() -> dict:
    """Copy enquiries that are not in the Sheet yet. Idempotent: rows already in the Sheet (by Reference) are not added twice."""
    if not SHEETS_ENABLED:
        return {"synced": 0, "pending": 0}
    with _sync_lock:
        with session() as con:
            rows = con.execute("SELECT * FROM enquiries WHERE sheet_synced=0 ORDER BY id").fetchall()
        if not rows:
            return {"synced": 0, "pending": 0}
        try:
            sheets_ensure_tab()
            existing = {(v[0] if v else "") for v in sheets_call("GET", "/values/" + _rng("A2:A")).get("values", [])}
            todo = [r for r in rows if r["uid"] not in existing]
            if todo:  # RAW = stored exactly as typed, so text like =HYPERLINK(...) can never run as a formula
                sheets_call("POST", "/values/" + _rng("A:J") + ":append", {"values": [_sheet_row(r) for r in todo]},
                            params={"valueInputOption": "RAW", "insertDataOption": "INSERT_ROWS"})
            with session() as con:
                con.executemany("UPDATE enquiries SET sheet_synced=1, sheet_error=NULL WHERE id=?", [(r["id"],) for r in rows])
            _sheet_cache["rows"] = None
            return {"synced": len(rows), "pending": 0}
        except Exception as e:
            msg = str(e)[:300]
            print("Google Sheets sync failed:", msg, flush=True)
            _sheet_ready["ok"] = False
            with session() as con:
                con.executemany("UPDATE enquiries SET sheet_error=? WHERE id=?", [(msg, r["id"]) for r in rows])
            return {"synced": 0, "pending": len(rows), "error": msg}


def sheets_read_enquiries(refresh: bool = False) -> list[dict]:
    if not refresh and _sheet_cache["rows"] is not None and time.time() - _sheet_cache["t"] < SHEET_CACHE_SECONDS:
        return _sheet_cache["rows"]
    sheets_ensure_tab()
    values = sheets_call("GET", "/values/" + _rng("A2:J")).get("values", [])
    out = []
    for r in values:
        r = list(r) + [""] * (10 - len(r))
        if not (r[0] or r[2]):
            continue
        out.append(dict(ref=r[0], received=r[1], name=r[2], phone=r[3], email=r[4], travel_date=r[5],
                        travellers=r[6], message=r[7], language=r[8], status=r[9] or "New"))
    out.reverse()  # newest first
    _sheet_cache["t"], _sheet_cache["rows"] = time.time(), out
    return out


# ---- SFM CRM (each enquiry becomes a lead)
_crm_lock = threading.Lock()


def _crm_payload(e) -> dict:
    msg = e["message"] or ""
    pkg = re.match(r"\[Package: ([^\]]{1,200})\]", msg)
    return {"id": e["uid"], "name": e["name"], "phone": e["phone"] or "", "email": e["email"] or "", "message": msg,
            "destination": pkg.group(1) if pkg else "", "travelDate": e["travel_date"] or "", "adults": e["travellers"] or 1}


def crm_sync_pending():
    """Send enquiries the CRM does not have yet. Safe to repeat: the CRM ignores a reference it has already seen.
    crm_synced: 0 = waiting, 1 = sent, 2 = refused by the CRM as invalid (see crm_error; not retried)."""
    if not CRM_ENABLED:
        return
    with _crm_lock:
        with session() as con:
            rows = con.execute("SELECT * FROM enquiries WHERE crm_synced=0 ORDER BY id").fetchall()
        for e in rows:
            state, error = 1, None
            req = urllib.request.Request(CRM_URL + "/api/intake/website", data=json.dumps(_crm_payload(e)).encode(), method="POST",
                                         headers={"Content-Type": "application/json", "X-Intake-Key": CRM_KEY})
            try:
                with urllib.request.urlopen(req, timeout=10) as r:
                    if not json.loads(r.read()).get("ref"):
                        raise RuntimeError("unexpected reply; check CRM_URL")
            except Exception as ex:
                state, error = 0, str(ex)[:300]
                if isinstance(ex, urllib.error.HTTPError) and ex.code == 400:
                    state, error = 2, ex.read().decode("utf-8", "ignore")[:300]
                print(f"CRM: enquiry {e['uid']} not sent: {error}", flush=True)
            with session() as con:
                con.execute("UPDATE enquiries SET crm_synced=?, crm_error=? WHERE id=?", (state, error, e["id"]))
            if state == 0:   # CRM unreachable, busy or wrong key: the rest would fail too, so try again later
                return


def crm_retry_loop():
    while True:
        try:
            crm_sync_pending()
        except Exception as ex:
            print("CRM sync failed:", str(ex)[:300], flush=True)
        time.sleep(CRM_RETRY_SECONDS)


# ----------------------------------------------------------------------------- enquiries
class Enquiry(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    phone: str = Field(min_length=5, max_length=30)
    email: str = Field(pattern=EMAIL_RE, max_length=120)
    travel_date: date | None = None
    travellers: int = Field(default=2, ge=1, le=50)
    message: str = Field(default="", max_length=2000)
    language: str = Field(default="en", max_length=5)


@app.post("/api/enquiries", status_code=201)
def create_enquiry(e: Enquiry, bg: BackgroundTasks, req: Request, user=Depends(optional_user)):
    key = "enq:" + client_ip(req)
    throttle_check(key, limit=5, window=600)   # the Google Sheet is a shared resource: stop floods
    throttle_fail(key)
    uid = "ENQ-" + secrets.token_hex(4).upper()
    with session() as con:   # saved on the server FIRST, so nothing is lost if Google is unreachable
        cur = con.execute(
            "INSERT INTO enquiries(created_at,name,phone,email,travel_date,travellers,message,language,user_id,uid,sheet_synced)"
            " VALUES(?,?,?,?,?,?,?,?,?,?,0) RETURNING id",
            (now_iso(), e.name.strip(), e.phone.strip(), e.email.strip(),
             e.travel_date.isoformat() if e.travel_date else None,
             e.travellers, e.message, e.language, user["id"] if user else None, uid),
        )
        new_id = cur.fetchone()["id"]
    if SHEETS_ENABLED:
        bg.add_task(sync_pending)   # runs after the visitor already got their answer
    if CRM_ENABLED:
        bg.add_task(crm_sync_pending)
    return {"id": new_id, "ref": uid, "status": "received"}


@app.get("/api/enquiries")
def list_enquiries(_=Depends(require_admin)):
    with session() as con:
        return [dict(r) for r in con.execute("SELECT * FROM enquiries ORDER BY id DESC")]


def _sheets_info(pending: int) -> dict:
    return {"configured": SHEETS_ENABLED, "pending": pending, "problem": SHEET_PROBLEM or None,
            "url": f"https://docs.google.com/spreadsheets/d/{SHEET_ID}/edit" if SHEETS_ENABLED else None,
            "tab": SHEET_TAB, "service_account": SERVICE_ACCOUNT["client_email"] if SHEETS_ENABLED else None}


@app.get("/api/admin/enquiries")
def admin_enquiries(refresh: bool = False, _=Depends(require_admin)):
    """Enquiries for the admin panel: read from the Google Sheet when connected, otherwise from the server's copy."""
    with session() as con:
        local = [dict(r) for r in con.execute("SELECT * FROM enquiries ORDER BY id DESC")]

    def lrow(e, pending):
        return dict(ref=e["uid"], received=(e["created_at"] or "")[:19].replace("T", " "), name=e["name"], phone=e["phone"],
                    email=e["email"], travel_date=e["travel_date"] or "", travellers=e["travellers"], message=e["message"] or "",
                    language=e["language"] or "", status="New", pending=pending)
    n_pending = sum(1 for e in local if not e["sheet_synced"])
    out = {"sheets": _sheets_info(n_pending), "source": "local", "warning": None}
    if SHEETS_ENABLED:
        try:
            sheet_rows = sheets_read_enquiries(refresh)
            seen = {r["ref"] for r in sheet_rows}
            waiting = [lrow(e, True) for e in local if not e["sheet_synced"] and e["uid"] not in seen]
            out.update(source="sheet", rows=waiting + [dict(r, pending=False) for r in sheet_rows])
            return out
        except Exception as e:
            out["warning"] = f"Couldn't read Google Sheets ({str(e)[:160]}). Showing the copy saved on the server."
    out["rows"] = [lrow(e, SHEETS_ENABLED and not e["sheet_synced"]) for e in local]
    return out


@app.post("/api/admin/enquiries/sync")
def admin_sync_enquiries(_=Depends(require_admin)):
    if not SHEETS_ENABLED:
        raise HTTPException(409, SHEET_PROBLEM or "Google Sheets is not connected yet. See the README (Google Sheets setup).")
    return sync_pending()


# ----------------------------------------------------------------------------- accounts
class Register(BaseModel):
    name: str = Field(min_length=2, max_length=100)
    email: str = Field(pattern=EMAIL_RE, max_length=120)
    password: str = Field(min_length=8, max_length=128)
    phone: str = Field(default="", max_length=30)


class Login(BaseModel):
    email: str = Field(pattern=EMAIL_RE, max_length=120)
    password: str = Field(min_length=1, max_length=128)


class GoogleLogin(BaseModel):
    credential: str = Field(min_length=20, max_length=4096)


class ProfileUpdate(BaseModel):
    name: str | None = Field(default=None, min_length=2, max_length=100)
    phone: str | None = Field(default=None, max_length=30)


@app.get("/api/config")
def config():
    return {"google_client_id": GOOGLE_CLIENT_ID, "phone_login": SMS_ENABLED, "sms_test_mode": SMS_PROVIDER == "console"}


@app.get("/api/session")
def get_session(user=Depends(optional_user)):
    """Always 200 so the browser console stays clean for logged-out visitors."""
    return {"user": public_user(user) if user else None}


@app.post("/api/auth/register", status_code=201)
def register(body: Register, req: Request, resp: Response):
    key = "reg:" + client_ip(req)
    throttle_check(key, limit=10, window=3600)
    email = body.email.strip().lower()
    with session() as con:
        if con.execute("SELECT 1 FROM users WHERE email=?", (email,)).fetchone():
            throttle_fail(key)
            raise HTTPException(409, "An account with this email already exists. Please log in.")
        cur = con.execute(
            "INSERT INTO users(email,password_hash,name,phone,email_verified,created_at) VALUES(?,?,?,?,0,?) RETURNING id",
            (email, hash_pw(body.password), body.name.strip(), body.phone.strip(), now_iso()),
        )
        user = dict(con.execute("SELECT * FROM users WHERE id=?", (cur.fetchone()["id"],)).fetchone())
    start_session(resp, req, user["id"])
    return {"user": public_user(user)}


@app.post("/api/auth/login")
def login(body: Login, req: Request, resp: Response):
    email = body.email.strip().lower()
    key = f"login:{client_ip(req)}:{email}"
    throttle_check(key)
    with session() as con:
        row = con.execute("SELECT * FROM users WHERE email=?", (email,)).fetchone()
    ok = check_pw(body.password, row["password_hash"] if row else DUMMY_HASH)
    if not row or not ok:
        throttle_fail(key)
        raise HTTPException(401, "Incorrect email or password.")
    start_session(resp, req, row["id"])
    return {"user": public_user(dict(row))}


def verify_google(credential: str) -> dict:
    if not GOOGLE_CLIENT_ID:
        raise HTTPException(503, "Google sign-in is not configured.")
    fail = HTTPException(401, "Google sign-in failed. Please try again.")
    try:  # Google checks the signature and expiry for us and returns the token's claims
        url = "https://oauth2.googleapis.com/tokeninfo?" + urllib.parse.urlencode({"id_token": credential})
        with urllib.request.urlopen(url, timeout=8) as r:
            info = json.load(r)
    except Exception:
        raise fail
    if (info.get("aud") != GOOGLE_CLIENT_ID
            or info.get("iss") not in ("accounts.google.com", "https://accounts.google.com")
            or str(info.get("email_verified")).lower() != "true"
            or not info.get("email") or not info.get("sub")):
        raise fail
    return info


@app.post("/api/auth/google")
def google_login(body: GoogleLogin, req: Request, resp: Response):
    info = verify_google(body.credential)
    email, sub = info["email"].strip().lower(), info["sub"]
    name = (info.get("name") or email.split("@")[0])[:100]
    with session() as con:
        row = con.execute("SELECT * FROM users WHERE google_sub=? OR email=?", (sub, email)).fetchone()
        if row is None:
            cur = con.execute(
                "INSERT INTO users(email,password_hash,name,google_sub,email_verified,created_at) VALUES(?,?,?,?,1,?) RETURNING id",
                (email, None, name, sub, now_iso()))
            uid = cur.fetchone()["id"]
        else:
            uid = row["id"]
            if not row["email_verified"]:
                # Google has just proven this person owns the address. Drop any password that was set
                # while the address was still unverified, so nobody can pre-register someone else's email.
                con.execute("UPDATE users SET password_hash=NULL WHERE id=?", (uid,))
            con.execute("UPDATE users SET google_sub=COALESCE(google_sub, ?), email_verified=1 WHERE id=?", (sub, uid))
        user = dict(con.execute("SELECT * FROM users WHERE id=?", (uid,)).fetchone())
    start_session(resp, req, user["id"])
    return {"user": public_user(user)}


# ---- phone number + one-time code (OTP)
class PhoneRequest(BaseModel):
    phone: str = Field(min_length=5, max_length=40)


class PhoneVerify(BaseModel):
    phone: str = Field(min_length=5, max_length=40)
    code: str = Field(min_length=1, max_length=12)


def normalize_phone(raw: str) -> str:
    """'+971 50 123 4567' / '00971501234567' / '(+971) 50-123-4567'  ->  '+971501234567' (E.164)."""
    p = re.sub(r"[\s().\-]", "", raw.strip())
    if p.startswith("00"):
        p = "+" + p[2:]
    if not re.fullmatch(r"\+[1-9]\d{7,14}", p):
        raise HTTPException(422, "Enter your phone number with the country code, for example +971 50 123 4567.")
    return p


def hash_otp(phone: str, code: str) -> str:
    return hmac.new(JWT_SECRET.encode(), f"{phone}:{code}".encode(), hashlib.sha256).hexdigest()


def send_sms(to: str, body: str):
    if SMS_PROVIDER == "console":
        print(f"[SMS to {to}] {body}", flush=True)
        return
    if SMS_PROVIDER == "twilio":
        data = {"To": to, "Body": body}
        if TWILIO_MSG_SERVICE:
            data["MessagingServiceSid"] = TWILIO_MSG_SERVICE
        else:
            data["From"] = TWILIO_FROM
        r = urllib.request.Request(
            f"https://api.twilio.com/2010-04-01/Accounts/{TWILIO_SID}/Messages.json",
            data=urllib.parse.urlencode(data).encode(), method="POST")
        r.add_header("Authorization", "Basic " + base64.b64encode(f"{TWILIO_SID}:{TWILIO_TOKEN}".encode()).decode())
        with urllib.request.urlopen(r, timeout=10) as resp:
            resp.read()
        return
    raise RuntimeError("No SMS provider configured")


@app.post("/api/auth/phone/request")
def phone_request(body: PhoneRequest, req: Request):
    if not SMS_ENABLED:
        raise HTTPException(503, "Phone login is not available right now.")
    phone = normalize_phone(body.phone)
    ipkey = "otpreq:" + client_ip(req)
    throttle_check(ipkey, limit=10, window=3600)
    throttle_fail(ipkey)  # every request counts, so one visitor cannot make us text lots of numbers
    now, err = time.time(), None
    with session() as con:
        con.execute("DELETE FROM otp_codes WHERE created_at < ?", (now - 86400,))
        recent = con.execute("SELECT created_at FROM otp_codes WHERE phone=? AND created_at>? ORDER BY id DESC",
                             (phone, now - 600)).fetchall()
        if recent and now - recent[0]["created_at"] < OTP_RESEND:
            err = (429, "Please wait a moment before requesting another code.")
        elif len(recent) >= OTP_MAX_PER_10MIN:
            err = (429, "Too many attempts. Please wait a few minutes and try again.")
        else:
            code = f"{secrets.randbelow(10 ** OTP_DIGITS):0{OTP_DIGITS}d}"
            con.execute("UPDATE otp_codes SET used=1 WHERE phone=? AND used=0", (phone,))  # older codes stop working
            row_id = con.execute("INSERT INTO otp_codes(phone,code_hash,created_at,expires_at) VALUES(?,?,?,?) RETURNING id",
                                 (phone, hash_otp(phone, code), now, now + OTP_TTL)).fetchone()["id"]
    if err:
        raise HTTPException(*err)
    try:
        send_sms(phone, f"Your SFM Travels code is {code}. It expires in {OTP_TTL // 60} minutes. Do not share it with anyone.")
    except Exception as e:
        print("SMS sending failed:", repr(e)[:200], flush=True)
        with session() as con:
            con.execute("DELETE FROM otp_codes WHERE id=?", (row_id,))
        raise HTTPException(502, "We couldn't send the code. Please try again.")
    return {"ok": True, "expires_in": OTP_TTL, "resend_in": OTP_RESEND}


@app.post("/api/auth/phone/verify")
def phone_verify(body: PhoneVerify, req: Request, resp: Response):
    if not SMS_ENABLED:
        raise HTTPException(503, "Phone login is not available right now.")
    phone = normalize_phone(body.phone)
    code = body.code.strip().replace(" ", "")
    key = "otpver:" + client_ip(req)
    throttle_check(key, limit=20, window=900)
    now, err, user, is_new = time.time(), None, None, False
    with session() as con:
        row = con.execute("SELECT * FROM otp_codes WHERE phone=? AND used=0 AND expires_at>? ORDER BY id DESC LIMIT 1" + FOR_UPDATE,
                          (phone, now)).fetchone()
        if not row:
            err = (400, "That code is incorrect or has expired.")
        elif row["attempts"] >= OTP_MAX_WRONG:
            err = (429, "Too many wrong codes. Please request a new code.")
        elif not (re.fullmatch(r"\d{%d}" % OTP_DIGITS, code)
                  and hmac.compare_digest(row["code_hash"], hash_otp(phone, code))):
            con.execute("UPDATE otp_codes SET attempts=attempts+1 WHERE id=?", (row["id"],))
            err = (400, "That code is incorrect or has expired.")
        else:
            con.execute("UPDATE otp_codes SET used=1 WHERE phone=?", (phone,))
            u = con.execute("SELECT * FROM users WHERE phone_login=?", (phone,)).fetchone()
            if u is None:
                cur = con.execute(
                    "INSERT INTO users(email,password_hash,name,phone,phone_login,email_verified,created_at) VALUES(NULL,NULL,?,?,?,0,?) RETURNING id",
                    (f"Guest {phone[-4:]}", phone, phone, now_iso()))
                u, is_new = con.execute("SELECT * FROM users WHERE id=?", (cur.fetchone()["id"],)).fetchone(), True
            user = dict(u)
    if err:  # raised after the block so the wrong-guess counter is saved
        throttle_fail(key)
        raise HTTPException(*err)
    start_session(resp, req, user["id"])
    return {"user": public_user(user), "is_new": is_new}


@app.post("/api/auth/logout")
def logout(resp: Response):
    resp.delete_cookie(COOKIE, path="/")
    return {"ok": True}


@app.patch("/api/me")
def update_me(body: ProfileUpdate, user=Depends(current_user)):
    name = body.name.strip() if body.name is not None else user["name"]
    phone = body.phone.strip() if body.phone is not None else user["phone"]
    with session() as con:
        con.execute("UPDATE users SET name=?, phone=? WHERE id=?", (name, phone, user["id"]))
        row = dict(con.execute("SELECT * FROM users WHERE id=?", (user["id"],)).fetchone())
    return {"user": public_user(row)}


# ----------------------------------------------------------------------------- bookings
class BookingIn(BaseModel):
    package_id: int
    travel_date: date | None = None
    adults: int = Field(default=2, ge=1, le=50)
    children: int = Field(default=0, ge=0, le=50)   # aged 2-11
    notes: str = Field(default="", max_length=1000)


class StatusIn(BaseModel):
    status: str


@app.post("/api/bookings", status_code=201)
def create_booking(b: BookingIn, user=Depends(current_user)):
    pkg = next((p for p in PACKAGES if p["id"] == b.package_id), None)
    if not pkg:
        raise HTTPException(404, "Package not found.")
    if b.travel_date and b.travel_date < date.today():
        raise HTTPException(422, "Travel date cannot be in the past.")
    if b.adults + b.children > 50:
        raise HTTPException(422, "Please check the details you entered.")
    q = quote(pkg, b.travel_date, b.adults, b.children)
    with session() as con:
        open_n = con.execute("SELECT COUNT(*) AS n FROM bookings WHERE user_id=? AND status='requested'",
                             (user["id"],)).fetchone()["n"]
        if open_n >= MAX_OPEN_REQUESTS:
            raise HTTPException(429, "You already have many open requests. Please contact us to manage them.")
        ts = now_iso()
        cur = con.execute(
            "INSERT INTO bookings(user_id,package_id,package_name,nights,travel_date,travellers,price_per_person,"
            "adults,children,season,child_price,estimated_total,notes,status,created_at,updated_at)"
            " VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,'requested',?,?) RETURNING id",
            (user["id"], pkg["id"], pkg["name"], pkg["nights"],
             b.travel_date.isoformat() if b.travel_date else None, b.adults + b.children, q["adult_price"],
             b.adults, b.children, q["season"], q["child_price"], q["total"], b.notes.strip(), ts, ts))
        row = con.execute("SELECT * FROM bookings WHERE id=?", (cur.fetchone()["id"],)).fetchone()
    return public_booking(row)


@app.get("/api/bookings")
def my_bookings(user=Depends(current_user)):
    with session() as con:
        rows = con.execute("SELECT * FROM bookings WHERE user_id=? ORDER BY id DESC", (user["id"],)).fetchall()
    return [public_booking(r) for r in rows]


@app.post("/api/bookings/{booking_id}/cancel")
def cancel_booking(booking_id: int, user=Depends(current_user)):
    with session() as con:
        row = con.execute("SELECT * FROM bookings WHERE id=? AND user_id=?", (booking_id, user["id"])).fetchone()
        if not row:
            raise HTTPException(404, "Booking not found.")
        if row["status"] not in ("requested", "confirmed"):
            raise HTTPException(409, "This booking can no longer be cancelled.")
        con.execute("UPDATE bookings SET status='cancelled', updated_at=? WHERE id=?", (now_iso(), booking_id))
        row = con.execute("SELECT * FROM bookings WHERE id=?", (booking_id,)).fetchone()
    return public_booking(row)


# ----------------------------------------------------------------------------- admin
class AdminLogin(BaseModel):
    token: str = Field(min_length=1, max_length=200)


@app.post("/api/admin/login")
def admin_login(body: AdminLogin, req: Request, resp: Response):
    if not admin_configured():
        raise HTTPException(503, "Admin access is not configured. Set ADMIN_TOKEN in the .env file.")
    key = "admin:" + client_ip(req)
    throttle_check(key, limit=5, window=900)
    if not _token_ok(body.token):
        throttle_fail(key)
        raise HTTPException(401, "Incorrect admin token.")
    make_admin_cookie(resp, req, admin_state()[1])
    return {"ok": True}


@app.post("/api/admin/logout")
def admin_logout(resp: Response):
    resp.delete_cookie(ADMIN_COOKIE, path="/")
    return {"ok": True}


@app.get("/api/admin/session")
def admin_session(ok: bool = Depends(is_admin)):
    out = {"admin": ok}
    if ok:  # tells the panel whether the password still comes from the .env file or was changed here
        out["password_source"] = "portal" if admin_state()[0] else "env"
    return out


class AdminPasswordChange(BaseModel):
    current: str = Field(min_length=1, max_length=200)
    new: str = Field(min_length=1, max_length=128)


@app.post("/api/admin/password")
def admin_change_password(body: AdminPasswordChange, req: Request, resp: Response, _=Depends(require_admin)):
    key = "adminpw:" + client_ip(req)
    throttle_check(key, limit=5, window=900)
    if not _token_ok(body.current):
        throttle_fail(key)
        raise HTTPException(401, "Current password is incorrect.")
    if len(body.new) < 10:
        raise HTTPException(422, "The new password must be at least 10 characters.")
    if body.new == body.current:
        raise HTTPException(422, "The new password must be different from the current one.")
    _, version = admin_state()
    with session() as con:
        up = "INSERT INTO admin_settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value=excluded.value"
        con.execute(up, ("pw_hash", hash_pw(body.new)))
        con.execute(up, ("pw_version", str(version + 1)))
    make_admin_cookie(resp, req, version + 1)   # this browser stays signed in; every other session is signed out
    return {"ok": True}


def query_bookings(status: str | None = None, q: str | None = None) -> list[dict]:
    sql = ("SELECT b.*, u.name AS customer_name, u.email AS customer_email, u.phone AS customer_phone "
           "FROM bookings b JOIN users u ON u.id=b.user_id")
    where, args = [], []
    if status:
        if status not in BOOKING_STATUSES:
            raise HTTPException(422, f"Status must be one of: {', '.join(BOOKING_STATUSES)}")
        where.append("b.status=?")
        args.append(status)
    if q and q.strip():
        like = "%" + q.strip().lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_") + "%"
        where.append("(" + " OR ".join(
            f"{col} LIKE ? ESCAPE '\\'" for col in
            ("LOWER(u.name)", "LOWER(u.email)", "LOWER(u.phone)", "LOWER(b.package_name)",
             "'sfm-' || SUBSTR('00000', 1, 5 - LENGTH(CAST(b.id AS TEXT))) || CAST(b.id AS TEXT)")) + ")")
        args += [like] * 5
    if where:
        sql += " WHERE " + " AND ".join(where)
    with session() as con:
        rows = con.execute(sql + " ORDER BY b.id DESC", args).fetchall()
    return [public_booking(r) for r in rows]


@app.get("/api/admin/bookings")
def admin_bookings(status: str | None = None, q: str | None = None, _=Depends(require_admin)):
    return query_bookings(status, q)


@app.get("/api/admin/bookings.xlsx")
def admin_bookings_xlsx(status: str | None = None, q: str | None = None, _=Depends(require_admin)):
    rows = query_bookings(status, q)
    wb = Workbook()
    ws = wb.active
    ws.title = "Bookings"
    headers = ["Reference", "Booked on (UTC)", "Customer", "Email", "Phone", "Package", "Nights",
               "Travel date", "Adults", "Children (2-11)", "Season", "Adult price (AED, est.)", "Child price (AED, est.)",
               "Estimated total (AED)", "Status", "Notes"]
    ws.append(headers)
    for r in rows:
        booked = datetime.fromisoformat(r["created_at"]).astimezone(timezone.utc).replace(tzinfo=None)
        travel = date.fromisoformat(r["travel_date"]) if r["travel_date"] else "Not decided"
        ws.append([r["ref"], booked, r["customer_name"], r["customer_email"] or "", r["customer_phone"] or "",
                   r["package_name"], r["nights"], travel, r["adults"], r["children"], r["season_label"] or "-", r["price_per_person"], r["child_price"],
                   r["estimated_total"], r["status"].capitalize(), r["notes"]])
    for row in ws.iter_rows(min_row=2):
        for c in row:
            if isinstance(c.value, str):
                c.data_type = "s"          # always plain text: a value like "=1+1" must never run as a formula
            if c.column in (12, 13, 14) and isinstance(c.value, (int, float)):
                c.number_format = "#,##0"
            if hasattr(c.value, "hour"):
                c.number_format = "yyyy-mm-dd hh:mm"
            elif isinstance(c.value, date):
                c.number_format = "yyyy-mm-dd"
    head_fill = PatternFill("solid", start_color="10203B")
    for c in ws[1]:
        c.font, c.fill = Font(bold=True, color="FFFFFF"), head_fill
        c.alignment = Alignment(vertical="center")
    widths = [12, 18, 24, 30, 18, 26, 8, 14, 8, 14, 16, 16, 16, 16, 12, 50]
    for n, w in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(n)].width = w
    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    buf = io.BytesIO()
    wb.save(buf)
    name = f"sfm-bookings-{date.today().isoformat()}.xlsx"
    return Response(content=buf.getvalue(),
                    media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
                    headers={"Content-Disposition": f'attachment; filename="{name}"', "Cache-Control": "no-store"})


@app.patch("/api/admin/bookings/{booking_id}")
def admin_set_status(booking_id: int, body: StatusIn, _=Depends(require_admin)):
    if body.status not in BOOKING_STATUSES:
        raise HTTPException(422, f"Status must be one of: {', '.join(BOOKING_STATUSES)}")
    with session() as con:
        cur = con.execute("UPDATE bookings SET status=?, updated_at=? WHERE id=?", (body.status, now_iso(), booking_id))
        if cur.rowcount == 0:
            raise HTTPException(404, "Booking not found.")
    return next(b for b in query_bookings() if b["id"] == booking_id)


# ----------------------------------------------------------------------------- misc + packages
@app.get("/api/health")
def health():
    return {"ok": True}


# ESTIMATED rates in AED per person (twin sharing, excluding flights). These are placeholders:
# change the price= numbers below to match your real rates. The final price is always confirmed by your team.
PACKAGES = [
    dict(id=1, price=2400, tag="Dubai Highlights", name="Dubai Classic", nights=4, category="City", img="classic",
         desc="Burj Khalifa At The Top, Dubai Mall, Old Dubai tour, Dhow cruise dinner, airport transfers."),
    dict(id=2, price=2900, tag="Desert Escape", name="Dubai + Desert Safari", nights=5, category="Desert", img="desert",
         desc="Dune bashing, camel ride, BBQ camp dinner, Miracle Garden or Global Village, city tour."),
    dict(id=3, price=3600, tag="Family Fun", name="Dubai Family Adventure", nights=6, category="Family", img="family",
         desc="Atlantis Aquaventure, IMG Worlds, Dubai Aquarium, Museum of the Future, kids-friendly hotel."),
    dict(id=4, price=4200, tag="Romance", name="Dubai Honeymoon", nights=5, category="Honeymoon", img="honeymoon",
         desc="Beach resort stay, private yacht sunset, Burj Al Arab view dinner, couples spa session."),
    dict(id=5, price=3300, tag="Two cities", name="Dubai + Abu Dhabi", nights=6, category="City", img="abudhabi",
         desc="Sheikh Zayed Grand Mosque, Louvre Abu Dhabi, Ferrari World, plus 3 nights in Dubai."),
    dict(id=6, price=9500, tag="Luxury", name="Palm & Skyline Luxury", nights=7, category="Luxury", img="luxury",
         desc="5-star Palm Jumeirah resort, helicopter tour, private desert dinner, chauffeur transfers."),
    dict(id=7, price=2600, tag="Mountains", name="Ras Al Khaimah Escape", nights=4, category="Nature", img="rak",
         desc="Jebel Jais mountain drive and zipline, Al Marjan Island beach resort, Dhayah Fort, airport transfers."),
    dict(id=8, price=2500, tag="East coast", name="Fujairah Beach Break", nights=4, category="Nature", img="fujairah",
         desc="Beach resort near Dibba, snorkelling at Snoopy Island, Fujairah Fort, Al Bidyah Mosque."),
    dict(id=9, price=4800, tag="All seven", name="Seven Emirates Tour", nights=7, category="City", img="sharjah",
         desc="Abu Dhabi, Dubai, Sharjah, Ajman, Umm Al Quwain, Ras Al Khaimah and Fujairah with a private driver."),
]


@app.get("/api/packages")
def packages():
    low = min(m for m, _ in SEASONS.values())
    return [{**p, "price_from": round10(p["price"] * low)} for p in PACKAGES]


@app.get("/api/quote")
def get_quote(package_id: int, travel_date: date | None = None,
              adults: int = Query(2, ge=1, le=50), children: int = Query(0, ge=0, le=50)):
    """Live price estimate for the booking form (same maths that is saved on the booking)."""
    pkg = next((p for p in PACKAGES if p["id"] == package_id), None)
    if not pkg:
        raise HTTPException(404, "Package not found.")
    return quote(pkg, travel_date, adults, children)


DIST = BASE / "frontend" / "dist"
if DIST.exists():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="site")
else:
    @app.get("/", include_in_schema=False)
    def no_build():
        return {"detail": "Frontend not built. Run: cd frontend && npm install && npm run build"}
