// Skriver SAEM-farverne (lys og mørk) ind i public_html/saem.css mellem markørerne, ud fra tema-forvalg.js (kilden).
// Kør: node vaerktoej/saem_farver.mjs   (prøven saem_test.mjs kontrollerer, at saem.css er opdateret)
import fs from "node:fs";
const rod = new URL("..", import.meta.url).pathname;
const { TEMA_PRESETS } = await import(rod + "public_html/tema-forvalg.js");
const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const rgbHex = c => "#" + c.map(x => Math.max(0, Math.min(255, Math.round(x))).toString(16).padStart(2, "0")).join("");
const rel = h => { const c = hexRgb(h).map(x => x / 255).map(x => x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const kon = (a, b) => { const l1 = rel(a), l2 = rel(b); return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05); };
function lysPaa(hex, bg, min = 4.5){
  if (kon(hex, bg) >= min) return hex.toLowerCase();
  const a = hexRgb(hex);
  for (let t = 0.05; t <= 1.0001; t += 0.05){ const m = rgbHex(a.map(x => x + (255 - x) * t)); if (kon(m, bg) >= min) return m; }
  return "#ffffff";
}
function blok(vars){
  const ud = { ...vars };
  for (let n = 1; n <= 12; n++){ ud[`--pk-${n}`] = vars[`--p-${n}`].toLowerCase(); ud[`--pp-${n}`] = lysPaa(vars[`--p-${n}`], vars["--panel"]); }
  return Object.entries(ud).map(([k, v]) => `${k}:${v} !important`).join(";");
}
const A = "/* ── SAEM-farver (genereret af vaerktoej/saem_farver.mjs ud fra tema-forvalg.js: ret ikke i hånden) ── */", B = "/* ── Slut: SAEM-farver ── */";
const ny = `${A}\nhtml.saem{${blok(TEMA_PRESETS["SAEM"])}}\nhtml.saem.saem-moerk{${blok(TEMA_PRESETS["SAEM mørk"])}}\nhtml.saem.saem-groen{${blok(TEMA_PRESETS["SAEM grøn"])}}\nhtml.saem.saem-groen.saem-moerk{${blok(TEMA_PRESETS["SAEM grøn mørk"])}}\n${B}`;
const p = rod + "public_html/saem.css"; let s = fs.readFileSync(p, "utf8");
if (s.includes(A)) s = s.slice(0, s.indexOf(A)) + ny + s.slice(s.indexOf(B) + B.length);
else s = s.replace(/\/\* Sider uden egne temafarver[\s\S]*$/, ny + "\n");
fs.writeFileSync(p, s);
console.log("saem.css opdateret");
