import { useState } from "react";
import { useT } from "./i18n.js";
import { EMIRATE_PATHS, MAP_H, MAP_W, project } from "./uae-map.js";

// Places shown on the UAE map. `emirate` must match a key in EMIRATE_PATHS (uae-map.js).
// `lab` = where the dot's name sits: [x offset, y offset, text-anchor, pointer line?]. The Dubai-Sharjah-Ajman-Umm Al Quwain
// coast is crowded, so those names sit in a column out over the sea with a thin line to their dot.
// Photos marked with `credit` are from Wikimedia Commons; the licences require the author and licence to stay visible.
const C = (author, license, file) => ({ author, license, url: `https://commons.wikimedia.org/wiki/File:${file}` });
export const LOCATIONS = [
  { id: "abu-dhabi", lab: [0, -22, "middle"], name: "Abu Dhabi", emirate: "abudhabi", lat: 24.4539, lon: 54.3773, img: "/images/abu-dhabi.jpg",
    text: "The capital. Sheikh Zayed Grand Mosque, Louvre Abu Dhabi, Qasr Al Watan and the beaches of Saadiyat Island." },
  { id: "dubai", lab: [-56, 23, "end", 1], name: "Dubai", emirate: "dubai", lat: 25.2048, lon: 55.2708, img: "/images/burj-khalifa.jpg", pos: "33% center",
    text: "Burj Khalifa, the old souks along Dubai Creek, Palm Jumeirah and desert safaris an hour from the city." },
  { id: "sharjah", lab: [-84, 15, "end", 1], name: "Sharjah", emirate: "sharjah", lat: 25.3463, lon: 55.4209, img: "/images/uae/sharjah.jpg", pos: "center 70%",
    credit: C("Sharon Vishakham", "CC BY-SA 4.0", "AL_NOORISLAND_AND_SHARJAH_AL_MAJAZ.jpg"),
    text: "The UAE's museum city. Sharjah Heritage Area, Al Noor Island and the Arts Area, 20 minutes from Dubai." },
  { id: "ajman", lab: [-88, -9, "end", 1], name: "Ajman", emirate: "ajman", lat: 25.4052, lon: 55.4454, img: "/images/uae/ajman.jpg",
    credit: C("Bahnfrend", "CC BY-SA 4.0", "Ajman_Museum,_2007_(03).jpg"),
    text: "The smallest emirate. A quiet beach corniche and Ajman Museum, set inside an 18th-century fort." },
  { id: "umm-al-quwain", lab: [-108, -13, "end", 1], name: "Umm Al Quwain", emirate: "uaq", lat: 25.5647, lon: 55.5552, img: "/images/uae/umm-al-quwain.jpg",
    credit: C("Peter Dowley", "CC BY 2.0", "Umm_Al_Quwain_mangroves_(7267363924).jpg"),
    text: "Kayaking in the mangroves, Dreamland Aqua Park and a slow, old-town pace." },
  { id: "ras-al-khaimah", lab: [-16, -4, "end"], name: "Ras Al Khaimah", emirate: "rak", lat: 25.7895, lon: 55.9432, img: "/images/uae/ras-al-khaimah.jpg", pos: "center 60%",
    credit: C("Clintonrebeiro", "CC BY-SA 4.0", "Sunrise_on_the_Jebel_Jais_Mountain_on_a_Chilly_Winter_Morning.jpg"),
    text: "Mountains and beaches. Drive up Jebel Jais, ride the zipline, then stay on Al Marjan Island." },
  { id: "fujairah", lab: [8, -20, "end"], name: "Fujairah", emirate: "fujairah", lat: 25.1288, lon: 56.3265, img: "/images/uae/fujairah.jpg", pos: "center 40%",
    credit: C("Jpbowen", "CC BY-SA 4.0", "Fujairah_Fort_evening_view.jpg"),
    text: "The east coast, on the Gulf of Oman. Snorkelling at Snoopy Island, Fujairah Fort and Al Bidyah Mosque." },
  { id: "al-ain", lab: [16, 8, "start"], name: "Al Ain", emirate: "abudhabi", lat: 24.2075, lon: 55.7447, img: "/images/uae/al-ain.jpg",
    credit: C("Colleen Jean", "CC BY-SA 4.0", "Jebel_Hafeet_Al_Ain_2.jpg"),
    text: "The garden city of Abu Dhabi. Al Ain Oasis, Al Ain Zoo and the road up Jebel Hafeet." },
  { id: "hatta", lab: [-16, 8, "end"], name: "Hatta", emirate: "dubai", lat: 24.7963, lon: 56.1176, img: "/images/uae/hatta.jpg",
    credit: C("Chuck202", "CC BY-SA 4.0", "A_view_of_the_Hatta_Mountains_in_Hatta_Dam.jpg"),
    text: "Dubai's mountain town. Kayaking on Hatta Dam, mountain biking trails and the heritage village." },
  { id: "liwa", lab: [16, 8, "start"], name: "Liwa", emirate: "abudhabi", lat: 23.1325, lon: 53.7951, img: "/images/uae/liwa.jpg",
    credit: C("JSPhotography2016", "CC BY-SA 4.0", "Liwa_Desert_Dune.jpg"),
    text: "Desert camps on the edge of the Empty Quarter, and Moreeb Dune, one of the tallest dunes in the region." },
];

const EMIRATE_NAMES = { abudhabi: "Abu Dhabi", dubai: "Dubai", sharjah: "Sharjah", ajman: "Ajman", uaq: "Umm Al Quwain", rak: "Ras Al Khaimah", fujairah: "Fujairah" };

const gmapsLink = (p) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${p.name}, United Arab Emirates`)}`;
const gmapsEmbed = (p) => `https://maps.google.com/maps?q=${p.lat},${p.lon}&z=11&hl=en&output=embed`;

export function UaeMap() {
  const t = useT();
  const [sel, setSel] = useState(LOCATIONS[0].id);
  const [tab, setTab] = useState("photo");
  const p = LOCATIONS.find((l) => l.id === sel);
  const pick = (id) => { setSel(id); setTab("photo"); };
  return (
    <section id="map" className="areas"><div className="wrap">
      <div className="head"><div><h2>{t("Explore the emirates")}</h2>
        <p>{t("Seven emirates, each with its own character. Pick a place to see what is there.")}</p></div></div>
      <div className="uae">
        <div className="uae-left">
          <svg className="uae-map" viewBox={`0 0 ${MAP_W} ${MAP_H}`} role="img" aria-label={t("Map of the United Arab Emirates")}>
            {Object.entries(EMIRATE_PATHS).map(([k, d]) =>
              <path key={k} d={d} className={"em" + (p.emirate === k ? " on" : "")}><title>{t(EMIRATE_NAMES[k])}</title></path>)}
            {LOCATIONS.map((l) => {
              const [x, y] = project(l.lat, l.lon);
              const on = l.id === sel;
              return (
                <g key={l.id} className={"pin" + (on ? " on" : "")} transform={`translate(${x.toFixed(1)} ${y.toFixed(1)})`}
                  onClick={() => pick(l.id)} aria-hidden="true">
                  {l.lab[3] && <line x1="0" y1="0" x2={l.lab[0] + 5} y2={l.lab[1]} />}
                  <circle r={on ? 13 : 9} />
                  <text x={l.lab[0]} y={l.lab[1]} dy="0.35em" textAnchor={l.lab[2]}>{t(l.name)}</text>
                </g>
              );
            })}
          </svg>
          <div className="uae-list" role="tablist" aria-label={t("Places")}>
            {LOCATIONS.map((l) =>
              <button key={l.id} type="button" role="tab" aria-selected={l.id === sel} onClick={() => pick(l.id)}>{t(l.name)}</button>)}
          </div>
          <p className="uae-attr">{t("Map data")} © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a></p>
        </div>

        <article className="uae-card" role="tabpanel" aria-live="polite">
          <div className="uae-media">
            {tab === "photo"
              ? <img key={p.id} src={p.img} alt={t(p.name)} style={{ objectPosition: p.pos || "center" }} loading="lazy" />
              : <iframe key={p.id} title={`${t("Google map of")} ${t(p.name)}`} src={gmapsEmbed(p)} loading="lazy" referrerPolicy="no-referrer-when-downgrade" />}
            <div className="seg" role="group" aria-label={t("View")}>
              <button type="button" aria-pressed={tab === "photo"} onClick={() => setTab("photo")}>{t("Photo")}</button>
              <button type="button" aria-pressed={tab === "map"} onClick={() => setTab("map")}>{t("Map")}</button>
            </div>
          </div>
          <div className="uae-body">
            <small>{EMIRATE_NAMES[p.emirate] === p.name ? t("Emirate") : `${t("Emirate of")} ${t(EMIRATE_NAMES[p.emirate])}`}</small>
            <h3>{t(p.name)}</h3>
            <p>{t(p.text)}</p>
            <div className="uae-actions">
              <a className="btn sm" href="#plan">{t("Plan a trip here")}</a>
              <a className="btn sm alt" href={gmapsLink(p)} target="_blank" rel="noreferrer">{t("Open in Google Maps")}</a>
            </div>
            {p.credit && tab === "photo" && <p className="credit">{t("Photo")}: {p.credit.author}, <a href={p.credit.url} target="_blank" rel="noreferrer">{p.credit.license}</a>, Wikimedia Commons</p>}
          </div>
        </article>
      </div>
    </div></section>
  );
}
