// ---- Contact ----
export const WEBSITE = "https://www.sfmtravels.co.in/";
export const PHONE = "+971 52 697 3378";
export const PHONE_TEL = "tel:+971526973378";
export const WA = "https://wa.me/971526973378";
export const IG = "https://www.instagram.com/official_sfm_travel/";
export const IG_USER = "@official_sfm_travel";

// ---- Photos (files in public/images). [file, background-position] ----
// Photos in images/uae/ come from Wikimedia Commons; their authors and licences are in LOCATIONS (uae.jsx)
// and must stay credited on the site.
const BA = "/images/burj-al-arab.jpg", AT = "/images/atlantis.jpg", BK = "/images/burj-khalifa.jpg";
const DS = "/images/desert-safari.jpg", AD = "/images/abu-dhabi.jpg";
const U = (n) => `/images/uae/${n}.jpg`;
export const HERO = [[U("dubai-skyline"), "center"], [AD, "center"], [U("grand-mosque"), "center"], [DS, "center"], [U("ras-al-khaimah"), "center 60%"]];
// small label shown on the hero for each slide (same order as HERO)
export const HERO_LABELS = ["Dubai", "Abu Dhabi", "Sheikh Zayed Grand Mosque", "Desert", "Ras Al Khaimah"];
// "Things to do" row of tall cards: [title, one line, photo, position, package filter]
export const EXPERIENCES = [
  ["Desert safari", "Dune drives, camel rides and dinner at a desert camp.", U("camel"), "center 40%", "Desert"],
  ["Burj Khalifa and Downtown", "At The Top, the Dubai Fountain and the city lit up at night.", U("dubai-skyline"), "center", "City"],
  ["Sheikh Zayed Grand Mosque", "Abu Dhabi's white marble mosque. Entry is free.", U("grand-mosque"), "center", "City"],
  ["Souks and old Dubai", "Spice and gold souks, then an abra across the Creek.", U("spice-souk"), "center", "City"],
  ["Mountain roads", "Drive up Jebel Jais in Ras Al Khaimah and ride the zipline.", U("jebel-jais"), "center", "Nature"],
  ["Beaches", "Jumeirah in Dubai, Saadiyat in Abu Dhabi and the quiet east coast.", U("jumeirah"), "center", "Nature"],
  ["Museums", "Louvre Abu Dhabi, Museum of the Future and the Sharjah museums.", U("louvre-abu-dhabi"), "center", "City"],
  ["Mangrove kayaking", "Paddle through mangroves in Abu Dhabi and Umm Al Quwain.", U("mangrove-kayak"), "center", "Nature"],
  ["Theme parks", "Atlantis Aquaventure, Ferrari World and IMG Worlds.", AT, "center", "Family"],
];
// "Popular places" photo grid: [name, emirate, photo, position]. The first one is shown large.
export const PLACES = [
  ["Dubai Marina", "Dubai", U("dubai-marina"), "center"],
  ["Louvre Abu Dhabi", "Abu Dhabi", U("louvre-abu-dhabi"), "center"],
  ["Al Fahidi Historical Neighbourhood", "Dubai", U("al-fahidi"), "center"],
  ["Dubai Creek", "Dubai", U("dubai-creek"), "center"],
  ["Al Ain Oasis", "Abu Dhabi", U("al-ain-oasis"), "center"],
  ["Sharjah Heritage Area", "Sharjah", U("sharjah-heritage"), "center"],
  ["Abu Dhabi Corniche", "Abu Dhabi", U("abu-dhabi-corniche"), "center"],
  ["Downtown Dubai", "Dubai", BK, "30% center"],
  ["Hatta", "Dubai", U("hatta"), "center"],
];
// Packages without a photo show a plain colour block. Put the file in public/images and add an entry here.
export const PKG_IMG = { classic: [BK, "33% center"], family: [AT, "center"], honeymoon: [BA, "center 40%"], luxury: [U("dubai-marina"), "center"],
  desert: [DS, "center"], abudhabi: [AD, "center"], rak: [U("ras-al-khaimah"), "center 60%"], fujairah: [U("fujairah"), "center 40%"],
  sharjah: [U("sharjah"), "center 70%"] };
// [season, advice, photo, position]
export const SEASONS = [
  ["Winter (Dec to Feb)", "Around 25°C in the day. Best for beaches, desert trips and the mountains in Ras Al Khaimah.", U("liwa"), "center"],
  ["Spring (Mar to May)", "Getting hotter. Good for city tours and lower hotel rates.", U("miracle-garden"), "center"],
  ["Summer (Jun to Sep)", "Very hot. Best for malls, indoor attractions and summer hotel deals.", AT, "center"],
  ["Autumn (Oct to Nov)", "Temperatures ease. Good value before the busy winter season.", U("dibba"), "center"],
];
// "Plan your trip" icon row: [icon, title, text]. Icons are drawn in discover.jsx.
export const TIPS = [
  ["passport", "Visas", "Visa rules depend on your nationality. Ask us before you book."],
  ["plane", "Airports", "Fly into Dubai (DXB), Abu Dhabi (AUH) or Sharjah (SHJ). We meet you on arrival."],
  ["coins", "Currency", "The UAE dirham (AED). Cards are accepted almost everywhere."],
  ["car", "Getting around", "Dubai has a Metro. Between emirates, use taxis, intercity buses or a driver we arrange."],
  ["shirt", "Dress and etiquette", "Dress modestly in mosques and souks. Beachwear is fine at the beach and pool."],
  ["sun", "Weather", "Hot all year. November to March is the most comfortable time to visit."],
];
export const CHIPS = ["All", "City", "Desert", "Nature", "Family", "Honeymoon", "Luxury"];
export const NIGHTS = { "Any nights": [0, 99], "3-4 nights": [3, 4], "5-6 nights": [5, 6], "7+ nights": [7, 99] };

// ---- Company ----
export const COMPANY = "SFM Tour and Travels FZ-LLC";
export const LICENSE = ""; // type your licence number between the quotes

// Prices are ESTIMATES in AED (set per package in main.py). 2400 -> "2,400"
export const money = (n) => Number(n).toLocaleString("en-US");
