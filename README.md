# SFM Travels – React + FastAPI

React front end (Vite) served by a FastAPI back end. The built site is already in `frontend/dist`, so you only need Python to run it.

    pip install -r requirements.txt
    uvicorn main:app --reload     # open http://127.0.0.1:8000  (settings are read from the .env file)

## What is where
- Contact: phone +971 52 697 3378 (call, WhatsApp), Instagram https://www.instagram.com/official_sfm_travel/ and https://www.sfmtravels.co.in/ — set in `frontend/src/data.js`.
- Photos: `frontend/public/images/` (burj-al-arab.jpg, atlantis.jpg, burj-khalifa.jpg), assigned to tiles in `frontend/src/data.js`.
- Hero background: crossfading photos. For an HD video, save it as `frontend/public/media/hero.mp4`; it plays over the photos.
- Packages and **estimated prices**: `PACKAGES` in `main.py`. Each package's `price=` is its *regular-season* rate in AED per adult, excluding flights (placeholder estimates: change them to your real rates).
- **Seasonal and child pricing** (`SEASONS` and `CHILD_RATE` near the top of `main.py`): festive 20 Dec-5 Jan x1.40, peak Nov-Mar x1.20, regular Apr and Oct x1.00, summer May-Sep x0.75. Children aged 2-11 pay 70% of the adult rate; under-2s are free. Prices round to the nearest AED 10. The estimate is calculated by the server, shown live in the booking form, and saved on the booking so later changes don't alter old bookings.
- Arabic text: `frontend/src/ar.js`.
- Enquiries are saved to `enquiries.db`: `curl -H "X-Admin-Token: choose-a-secret" http://127.0.0.1:8000/api/enquiries`

## Changing the front end
    cd frontend && npm install && npm run dev      # dev server with API proxy (run uvicorn too)
    npm run build                                  # rebuilds frontend/dist

## User accounts and bookings

Visitors can sign up / log in with **email + password** or **Google**, book a package, and see their booking history under **My bookings** (`/#account`).
A booking is a *request*: it starts as `requested`, and you confirm it after speaking to the customer.

Settings live in the **`.env` file** next to `main.py` (copy `.env.example` to `.env` if you don't have one; never upload `.env` to GitHub). Real environment variables set in a host's dashboard override it. Settings:

| Variable | Purpose |
| --- | --- |
| `JWT_SECRET` | Long random string that signs login sessions. **Required in production** (generate: `python -c "import secrets;print(secrets.token_urlsafe(48))"`). |
| `GOOGLE_CLIENT_ID` | Enables the "Sign in with Google" button. Leave empty to hide it. |
| `ADMIN_TOKEN` | Your first admin password. You can change it later inside the admin panel (see below). |
| `DB_PATH` | SQLite file location (default `./enquiries.db`). Must be on a persistent disk. |

**Google setup:** Google Cloud Console > APIs & Services > Credentials > Create credentials > OAuth client ID > *Web application*. Add your site (e.g. `https://sfm-dubai.vercel.app` and `http://localhost:8000`) under *Authorised JavaScript origins*, then put the client ID in `GOOGLE_CLIENT_ID`.

## Admin panel

Click **Admin login** in the website footer (or open `/#admin`) and sign in. The first password is the `ADMIN_TOKEN` line in your `.env` file.

**Change the password** with the *Change password* button in the panel (min. 10 characters). The new password is stored hashed in the database, replaces the `.env` value, and signs out every other device. If you forget it, run `python reset_admin_password.py` and the `.env` key works again. (On hosts without a persistent disk the database resets, so the `.env` key would apply again.)
You can see everyone who requested a package with their email, phone and WhatsApp link, travel date, guests and notes; search and filter by status;
change a booking's status (customers see the change in *My bookings*); see each booking's estimated total and the estimated value of active bookings; and click **Download Excel** to get an `.xlsx` of the current filter.
The admin login lasts 12 hours and is rate-limited. Keep your admin password long and secret.

Scripted access also works with the header form:

Manage bookings (admin):

```
curl -H "X-Admin-Token: choose-a-secret" http://127.0.0.1:8000/api/admin/bookings
curl -X PATCH -H "X-Admin-Token: choose-a-secret" -H "Content-Type: application/json" \
     -d '{"status":"confirmed"}' http://127.0.0.1:8000/api/admin/bookings/1     # requested | confirmed | completed | cancelled
```

Customer endpoints: `POST /api/auth/register|login|google|logout`, `GET /api/session`, `PATCH /api/me`, `POST|GET /api/bookings`, `POST /api/bookings/{id}/cancel`.

Arabic text for these features is in `frontend/src/ar-account.js` (please have a native speaker review it).

**Hosting note:** SQLite needs a persistent disk. On serverless hosts such as Vercel the filesystem is wiped, so accounts and bookings would be lost. Use a host with a disk (Render, Railway, Fly.io, a VPS) or move to a hosted database (Postgres/Supabase/Neon/Turso).

## Editing the Concierge care, Partner hotels, Reviews and FAQ sections

All their text is in **`frontend/src/extras.js`** (Arabic in `frontend/src/ar-extras.js`, matched by the exact English sentence). After editing run `cd frontend && npm run build`.
The reviews in that file are **samples** (fictional names): replace them with real feedback from your customers before launch. To show real partner hotels, add their names to `examples` in `HOTEL_TIERS`.

## Phone-number login (OTP)

Customers can log in or sign up with their mobile number: they enter the number with country code (e.g. `+971 50 123 4567`), receive a 6-digit code by SMS, and type it in. New numbers get an account automatically (they are asked for their name once). The login panel also shows your logo.

- **Test mode (default in the local `.env`):** `SMS_PROVIDER=console` prints the code in the server window. No SMS is sent.
- **Real SMS:** set `SMS_PROVIDER=twilio` plus `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN` and `TWILIO_FROM` (or `TWILIO_MESSAGING_SERVICE_SID`) in your host's settings. You need a Twilio account (twilio.com) with a sender number; each SMS costs a small fee, and some countries (for example India) require sender/template registration before SMS is delivered.
- **If `SMS_PROVIDER` is empty, the phone option is hidden.** On a live host, never use `console`: customers would never receive a code.
- Safety limits: a code works for 5 minutes and only once, is stored hashed, locks after 5 wrong guesses, can be re-sent every 30 seconds (max 3 per number per 10 minutes), and one visitor can request at most 10 codes per hour.
- A phone account is separate from an email account, even for the same person. Customers who log in with a phone have no email on file; the admin panel and Excel show their verified phone number instead.

## Google Sheets setup (enquiries)

Enquiries from the "Tell us about your trip" form are saved on the server first (so nothing is ever lost), then copied to a Google Sheet. The admin panel's **Enquiries** tab reads them from that sheet.

1. Go to **console.cloud.google.com**, create a project, then *APIs & Services > Library* and enable **Google Sheets API**.
2. *IAM & Admin > Service Accounts > Create service account* (any name). Open it, *Keys > Add key > Create new key > JSON*. A file downloads: save it next to `main.py` as **`google-service-account.json`** (it is secret and already in `.gitignore`). On a host without files, paste the file's whole text into the setting `GOOGLE_SERVICE_ACCOUNT_JSON` instead.
3. Create a new Google Sheet. Click **Share** and add the service account's email (the `client_email` in the JSON file, ending in `.iam.gserviceaccount.com`) as **Editor**.
4. Copy the sheet's id from its address (`docs.google.com/spreadsheets/d/<ID>/edit`) into `GOOGLE_SHEET_ID` in `.env`, then restart the server.
5. Open the admin panel > **Enquiries**. It should say "Google Sheets connected". Click **Sync** once to copy any earlier enquiries.

How it behaves: the tab `Enquiries` and its header row are created automatically (columns A to J: Reference, Received, Name, Phone, Email, Travel date, Travellers, Message, Language, Status). Please do not rename or reorder those columns. You can edit the **Status** column in Google Sheets (for example "Contacted" or "Closed") and it shows in the admin panel; deleting a row in the sheet removes it from the panel. If Google is unreachable, visitors are not affected: enquiries wait on the server (marked "Waiting for Google Sheets") and are copied automatically with the next enquiry, or with the **Sync** button. Each visitor can send at most 5 enquiries per 10 minutes. Because the sheet keeps the enquiries, they also survive on hosts that wipe the server disk (bookings and accounts still need a persistent disk).

## SFM CRM (enquiries become leads)

Set `CRM_URL` (the CRM's address) and `CRM_INTAKE_KEY` (`INTAKE_KEY_COM` from the CRM's `server/.env`) in `.env` or your host's settings, then restart. Each enquiry is saved here first, then sent to the CRM as a lead for sfmtravels.com. If the CRM is unreachable, visitors are not affected: enquiries wait and are sent again every 5 minutes, without duplicates. The first time you connect, enquiries already saved here are sent too. This works alongside Google Sheets. Package bookings made from customer accounts are not sent.

## Motion and interactivity

The home page has: a 5-photo hero slideshow with a label that follows each slide and clickable dots (`HERO` and `HERO_LABELS` in `frontend/src/data.js`; you can also drop an HD video at `frontend/public/media/hero.mp4`), a scrolling ribbon of famous places (`SPOTS` in `frontend/src/motion.jsx`), cards that fade in as you scroll, photo zoom and lift on hover, a reviews slider with arrows and gentle autoplay, floating Instagram and WhatsApp buttons (WhatsApp opens with a ready-made message), back-to-top, a thin scroll-progress bar, a navbar that highlights the section you are reading, and a banner linking to the India website (`IndiaBanner` in `motion.jsx`). All motion switches off automatically for visitors who set "reduce motion" on their device.
