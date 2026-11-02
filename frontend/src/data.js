// ---- Contact ----
export const WEBSITE = "https://www.sfmtravels.co.in/";
export const PHONE = "+971 52 697 3378";
export const PHONE_TEL = "tel:+971526973378";
export const WA = "https://wa.me/971526973378";

// ---- Photos (files in public/images). [file, background-position] ----
const BA = "/images/burj-al-arab.jpg", AT = "/images/atlantis.jpg", BK = "/images/burj-khalifa.jpg";
const DS = "/images/desert-safari.jpg", AD = "/images/abu-dhabi.jpg";
export const HERO = [[BA, "center"], [DS, "center 60%"], [BK, "center 35%"], [AT, "center 45%"], [AD, "center 55%"]];
// small label shown on the hero for each slide (same order as HERO)
export const HERO_LABELS = ["Beaches", "Desert safaris", "Skyline", "Resorts", "Abu Dhabi"];
// [label, photo, position, package filter]
export const CATS = [["Skyline", BK, "center 35%", "City"], ["Beaches", BA, "15% center", "Honeymoon"], ["Resorts", AT, "center 40%", "Luxury"]];
export const AREAS = [
  ["Downtown Dubai", "Burj Khalifa, Dubai Fountain, Dubai Mall.", BK, "center 35%"],
  ["Palm Jumeirah", "Beach resorts and Atlantis.", AT, "center 40%"],
  ["Jumeirah", "Burj Al Arab, Jumeirah Beach, Madinat Jumeirah.", BA, "center"],
];
// Packages without a photo show a plain colour block. Put the file in public/images and add an entry here.
export const PKG_IMG = { classic: [BK, "center 35%"], family: [AT, "center 85%"], honeymoon: [BA, "left center"], luxury: [AT, "center 30%"],
  desert: ["/images/desert-safari.jpg", "center"], abudhabi: ["/images/abu-dhabi.jpg", "center"] };
export const SEASONS = [
  ["Winter (Dec to Feb)", "Warm days around 25°C. Ideal for beaches, safaris and outdoor events."],
  ["Spring (Mar to May)", "Getting hotter. Good for city tours and lower hotel rates."],
  ["Summer (Jun to Sep)", "Very hot. Best for malls, indoor attractions and summer hotel deals."],
  ["Autumn (Oct to Nov)", "Temperatures ease. Good value before the busy winter season."],
];
export const TIPS = [
  ["Visas", "Visa rules depend on your nationality. Ask us before you book."],
  ["Currency", "The UAE dirham (AED). Cards are accepted almost everywhere."],
  ["Getting around", "Use the Metro, taxis or a private driver arranged by us."],
  ["Dress and etiquette", "Dress modestly in mosques and souks. Beachwear is fine at the beach and pool."],
];
export const CHIPS = ["All", "City", "Desert", "Family", "Honeymoon", "Luxury"];
export const NIGHTS = { "Any nights": [0, 99], "3-4 nights": [3, 4], "5-6 nights": [5, 6], "7+ nights": [7, 99] };

// ---- Company ----
export const COMPANY = "SFM Tour and Travels FZ-LLC";
export const LICENSE = ""; // type your licence number between the quotes

// Prices are ESTIMATES in AED (set per package in main.py). 2400 -> "2,400"
export const money = (n) => Number(n).toLocaleString("en-US");
