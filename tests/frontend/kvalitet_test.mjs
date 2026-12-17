import fs from "fs";
const T=[]; const t=(n,ok,x="")=>{T.push(ok);console.log(ok?"ok  ":"FEJL",n,ok?"":x)};
const ROD = import.meta.dirname + "/../../public_html/";
const les = f => fs.readFileSync(ROD + f, "utf8");
const pre = (await import(ROD + "tema-forvalg.js")).TEMA_PRESETS;
const lum = h => { const c = [1,3,5].map(i => parseInt(h.slice(i,i+2),16)/255).map(x => x <= .03928 ? x/12.92 : Math.pow((x+.055)/1.055,2.4)); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
const kon = (a,b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
// 1. statusbåndet og spring-linket bruger fremhævning/kort og ink/papir: skal kunne læses i ALLE forvalg
for (const [n, p] of Object.entries(pre)) {
  t(`${n}: statusbåndets tekst (kortets farve på fremhævningen) og spring-linket (papir på tekstfarven) klarer 4,5 : 1`, kon(p["--accent"], p["--card"]) >= 4.5 && kon(p["--ink"], p["--paper"]) >= 4.5, `${kon(p["--accent"], p["--card"]).toFixed(2)} / ${kon(p["--ink"], p["--paper"]).toFixed(2)}`);
}
// 2. sidehovedets temablok er ens i alle seks sider (ellers blinker en side, eller SAEM virker kun nogle steder)
const blokke = new Map();
for (const f of ["index", "overblik", "backlog", "billeder", "gaest-wifi", "vaelger"]) {
  const s = les(f + ".html"), i = s.indexOf("(function(){var e=document.documentElement,m=false,g=false;"), j = s.indexOf("})();", i) + 5;
  blokke.set(f, s.slice(i, j));
}
t("sidehovedets temablok (farver og SAEM-klasse) er bogstavelig ens i alle seks sider", new Set(blokke.values()).size === 1 && [...blokke.values()][0].length > 200, [...blokke].map(([k, v]) => k + ":" + v.length).join(" "));
// 3. service workeren: hver fil i skallen findes (en manglende fil får hele installationen til at fejle, og siden mister offline-evnen)
const sw = les("sw.js"), skal = [...sw.slice(sw.indexOf("const SHELL"), sw.indexOf("];", sw.indexOf("const SHELL"))).matchAll(/"\.\/([^"]+)"/g)].map(m => m[1]);
t("alle filer i service workerens skal findes på disken", skal.length > 15 && skal.every(f => fs.existsSync(ROD + f)), skal.filter(f => !fs.existsSync(ROD + f)).join(", "));
t("skrifterne og stilarket til SAEM er i skallen, og cachenavnet er hævet (v7 eller nyere)", ["saem.css", "fonter/saem-normal-regular.woff", "fonter/saem-hand.woff"].every(f => skal.includes(f)) && /shell-v([7-9]|\d\d)/.test(sw));
// 4. spring til indhold på siderne med menuen
const kilde = les("sidemenu.js");
function laes(w){ w.FO_SIDEMENU_STILLE = true; new Function("window", kilde)(w); return w.FO_SIDEMENU; }
const S = laes({});
function dok(medMain = true){ const alle = [];
  const el = tag => { const e = { tag, children: [], attrs: {}, className: "", id: "", href: "", hidden: false, _lyt: {}, appendChild(c){ this.children.push(c); c.foraeldre = this; return c; }, setAttribute(k, v){ this.attrs[k] = String(v); }, addEventListener(){}, focus(){} }; alle.push(e); return e; };
  const body = el("body"); body.insertBefore = (n, ref) => { body.children.unshift(n); n.foraeldre = body; };
  const d = { createElement: el, createTextNode: x => ({ tekst: x }), head: el("head"), body, addEventListener(){}, getElementById(id){ return alle.find(x => x.id === id && x.foraeldre) || null; },
    querySelector(s){ return s === "header" ? this._h : s === "main" ? (medMain ? this._m : null) : null; } };
  d._h = el("header"); d._m = el("main"); return d; }
let d = dok(); S.monter({ d, sti: "/backlog.html" });
const sp = d.body.children[0];
t("en side med <main> får et skjult spring-til-indhold-link som første element i body, og main får et id", sp && sp.className === "fo-spring" && sp.href === "#fo-hoved" && d._m.id === "fo-hoved" && sp.children[0].tekst === "Spring til indhold");
d = dok(); d._m.id = "dage"; S.monter({ d, sti: "/index.html" });
t("har main allerede et id (fx «dage»), bruges det, og det ændres ikke", d.body.children[0].href === "#dage" && d._m.id === "dage");
d = dok(false); S.monter({ d, sti: "/x.html" });
t("en side uden <main> får intet spring-link og ingen fejl", d.body.children.length === 0);
t("linket er kun synligt ved fokus (stilen flytter det ud af skærmen og tilbage)", /\.fo-spring\{position:absolute;left:8px;top:-60px/.test(kilde) && /\.fo-spring:focus\{top:8px\}/.test(kilde));
const ov = les("overblik.html");
t("temaets panelfarve bliver til browserbjælkens farve (theme-color), og en fejl dér er uskadelig", /meta\[name="theme-color"\]/.test(ov) && /alle\["--panel"\]/.test(ov) && /kun pynt/.test(ov));
// 3. mørk tilstand: ingen hårdkodede hvide flader bag tekst (de gav lys tekst på hvid). QR-koder, tegneserie og print må være hvide.
for (const f of ["overblik", "index", "gaest-wifi"]) {
  const dårlige = les(f + ".html").split("\n").map((l, i) => [i + 1, l]).filter(([, l]) => /background:\s*#fff\b/i.test(l) && !/qr svg|@media print|\.tg-strip|<img|\.to-qr/.test(l));
  t(`${f}.html: ingen hårdkodet hvid baggrund bag tekst (brug var(--card))`, dårlige.length === 0, dårlige.map(x => x[0]).join(","));
}
t("felter og valg får tekstfarve og baggrund fra temaet i saem.css", /html\.saem select,html\.saem textarea\{color:var\(--ink\);background-color:var\(--card\)\}/.test(les("saem.css")));
t("aftenvægten (efter kl. 18) bruger kortets farve som flade, ikke fast hvid", /body\.aftenvaegt \.today\{\s*--panel:var\(--card/.test(les("overblik.html")));
t("knapreglerne (.now) udelukker dagkolonnen «I dag» (.d5.now) i både lys og mørk", /html\.saem \.now:not\(\.d5\),/.test(les("saem.css")) && /saem-moerk \.now:not\(\.d5\),/.test(les("saem.css")) && !/saem-moerk \.now[,{]/.test(les("saem.css")));
console.log(T.filter(Boolean).length + "/" + T.length); process.exit(T.every(Boolean) ? 0 : 1);
