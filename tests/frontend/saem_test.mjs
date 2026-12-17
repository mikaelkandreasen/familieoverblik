import fs from "fs";
const T=[]; const t=(n,ok,x="")=>{T.push(ok);console.log(ok?"ok  ":"FEJL",n,ok?"":x)};
const ROD = import.meta.dirname + "/../../public_html/";
const les = f => fs.readFileSync(ROD + f, "utf8");
const kilde = les("sidemenu.js"), css = les("saem.css");
function laes(w){ w.FO_SIDEMENU_STILLE = true; new Function("window", kilde)(w); return w.FO_SIDEMENU; }
const S = laes({});
const lager = (start = {}) => { const m = { ...start }; return { m, getItem: k => (k in m ? m[k] : null), setItem(k, v){ m[k] = String(v); }, removeItem(k){ delete m[k]; } }; };
const pre = (await import(ROD + "tema-forvalg.js")).TEMA_PRESETS;

// temaerne
t("forvalgene har «SAEM» og «SAEM mørk» med alle 28 farver som #rrggbb", ["SAEM", "SAEM mørk"].every(n => pre[n] && Object.keys(pre.Standard).every(k => /^#[0-9a-f]{6}$/.test(pre[n][k]))));
t("SAEM har brandguidens farver: navy tekst, sten baggrund, mørk guld som fremhævning, navy panel", pre.SAEM["--ink"] === "#0b1f3a" && pre.SAEM["--paper"] === "#f7f6f2" && pre.SAEM["--panel"] === "#0b1f3a" && pre.SAEM["--card-weekend"] === "#edebe3");
t("SAEM mørk har navy baggrund og guld (#c9a66b) som fremhævning", pre["SAEM mørk"]["--paper"] === "#0b1f3a" && pre["SAEM mørk"]["--accent"] === "#c9a66b");
const lum = h => { const c = [1,3,5].map(i => parseInt(h.slice(i,i+2),16)/255).map(x => x <= .03928 ? x/12.92 : Math.pow((x+.055)/1.055,2.4)); return .2126*c[0]+.7152*c[1]+.0722*c[2]; };
const kon = (a,b) => { const x = lum(a), y = lum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); };
for (const n of ["SAEM", "SAEM mørk"]) {
  const p = pre[n], par = [["--ink","--paper"],["--ink","--card"],["--ink-soft","--card"],["--ink-faint","--card"],["--panel-ink","--panel"],["--panel-soft","--panel"],["--accent","--card"],["--ink","--tint-blue"],["--ink","--tint-pink"],["--ink","--tint-yellow"],["--accent","--tint-pink"],["--ink-faint","--tint-pink"],["--ink-faint","--card-weekend"],
    ...Array.from({length:12},(_,i)=>[`--p-${i+1}`,"--card"]), ...Array.from({length:12},(_,i)=>[`--p-${i+1}`,"--tint-pink"])];
  const lave = par.filter(([f,b]) => kon(p[f],p[b]) < 4.5);
  t(`${n}: alle farvepar klarer 4,5 : 1`, lave.length === 0, JSON.stringify(lave));
}
// stilarket
t("saem.css har de fire skrifter fra SAEM (Normal i tre udgaver og Hand), og filerne findes", ["saem-normal-regular", "saem-normal-italic", "saem-normal-bold", "saem-hand"].every(f => css.includes(`fonter/${f}.woff`) && fs.existsSync(ROD + `fonter/${f}.woff`)) && fs.existsSync(ROD + "fonter/OFL.txt"));
t("alt i saem.css (undtagen skrifterne) gælder kun under html.saem, så Standard ikke ændres", css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@media[^{]*\{/g, "").replace(/@font-face\{[^}]*\}/g, "").split("}").map(r => r.split("{")[0].trim()).filter(Boolean).every(s => s.split(",").every(x => x.trim().startsWith("html.saem"))));
t("brandguiden følges: Hand kun til «I dag»-titlen, overskrifter i SAEM Normal, ingen eval", /\.today h2\{font-family:var\(--saem-hand\)/.test(css) && /\.card-head h2/.test(css) && !/eval|expression\(/.test(css));
t("serverens regler tillader skrifter fra egen server (font-src 'self') og kender .woff", /font-src 'self'/.test(les("htaccess.txt")) && /AddType font\/woff \.woff/.test(les("htaccess.txt")));
for (const f of ["index", "overblik", "backlog", "billeder", "gaest-wifi", "vaelger"]) {
  const s = les(f + ".html");
  t(`${f}.html henter saem.css og sætter klassen i sidehovedet (før første tegning)`, s.includes('<link rel="stylesheet" href="saem.css">') && s.includes('v==="saemmoerk"||(v!=="saem"') && s.indexOf('v==="saemmoerk"') < s.indexOf("<style>"));
}
// hovedet: kør blokken i en falsk browser (klassen «saem» er altid med; «saem-moerk» efter valget eller enheden)
function hoved(valg, moerkEnhed = false){
  const s = les("backlog.html"), start = s.indexOf("(function(){var e=document.documentElement"), blok = s.slice(start, s.indexOf("})();", start) + 5);
  const doc = { documentElement: { className: "" } }, ls = lager(valg ? { "familieoverblik-tema-valg": valg } : {});
  new Function("localStorage", "document", "matchMedia", blok)(ls, doc, q => ({ matches: moerkEnhed })); return doc.documentElement.className.trim();
}
t("sidehovedet: SAEM altid; «saem» = lys, «saemmoerk» = mørk, ellers efter enheden (også for gamle og ugyldige valg som «constructor»)",
  hoved("saem") === "saem" && hoved("saem", true) === "saem" && hoved("saemmoerk") === "saem saem-moerk" && hoved("") === "saem" && hoved("", true) === "saem saem-moerk"
  && hoved("varm", true) === "saem saem-moerk" && hoved("constructor") === "saem");
t("sidehovedet kan ikke gå i stykker uden matchMedia eller med et lager, der kaster", (() => { const doc = { documentElement: { className: "" } }; const s = les("backlog.html"), st = s.indexOf("(function(){var e=document.documentElement"), blok = s.slice(st, s.indexOf("})();", st) + 5);
  new Function("localStorage", "document", "matchMedia", blok)({ getItem(){ throw new Error("x"); } }, doc, undefined); return doc.documentElement.className.trim() === "saem"; })());
// Sider-menuen
// menuen i en falsk side, med tryk
function dok(){ const alle = []; const el = tag => { const e = { tag, children: [], attrs: {}, className: "", id: "", hidden: false, _lyt: {}, appendChild(c){ this.children.push(c); c.foraeldre = this; return c; }, setAttribute(k, v){ this.attrs[k] = String(v); }, addEventListener(a, f){ (this._lyt[a] ??= []).push(f); }, focus(){} }; alle.push(e); return e; };
  const d = { createElement: el, createTextNode: x => ({ tekst: x }), head: el("head"), documentElement: el("html"), addEventListener(){}, getElementById(id){ return alle.find(x => x.id === id && x.foraeldre) || null; }, querySelector(s){ return s === "header" ? this._h : null; } }; d._h = el("header"); return d; }
const ls = lager(); const d = dok(); let genindlaest = 0;
const boks = S.monter({ d, sti: "/backlog.html", lager: ls, genindlaes: false, hentForvalg: () => Promise.resolve({ TEMA_PRESETS: pre }) });
const punkter = boks.children[1].children;
t("menuen har ingen udseende-knapper mere, kun ét link til Opsætning → Denne enhed", punkter.filter(x => x.tag === "button").length === 0 && punkter.filter(x => x.attrs["data-udseende-link"]).length === 1 && punkter.find(x => x.attrs["data-udseende-link"]).href === "index.html#ops");
// Opsætning → Denne enhed
const ix = les("index.html");
const enhedsValg = [...ix.slice(ix.indexOf('id="enhedUdseende"'), ix.indexOf("</select>", ix.indexOf('id="enhedUdseende"'))).matchAll(/<option value="([^"]*)"/g)].map(m => m[1]);
t("opsætningen har valget Udseende: følg enheden, lys og mørk", JSON.stringify(enhedsValg) === JSON.stringify(["", "saem", "saemmoerk"]), enhedsValg.join(","));
t("opsætningens valg gemmer under de samme nøgler som forsiden", ix.includes('"familieoverblik-tema-valg"') && ix.includes("function udseendeGem") && ix.includes("UDS_GYLDIGE"));
// forsiden
const ov = les("overblik.html");
t("forsiden: designAnvend sætter altid saem og skifter saem-moerk efter valget og enheden", /function designAnvend/.test(ov) && /cl\.add\("saem"\)/.test(ov) && /designAnvend\(temaValg\)/.test(ov));
// farverne i saem.css er genereret ud fra tema-forvalg.js (kør: node vaerktoej/saem_farver.mjs)
{
  const gen = css.slice(css.indexOf("/* ── SAEM-farver"), css.indexOf("/* ── Slut: SAEM-farver"));
  const lys = gen.match(/html\.saem\{([^}]*)\}/)[1], moerk = gen.match(/html\.saem\.saem-moerk\{([^}]*)\}/)[1];
  const har = (blok, p) => Object.entries(p).every(([k, v]) => blok.includes(`${k}:${v} !important`));
  t("saem.css har alle SAEM-farverne for lys og mørk med !important, ens med tema-forvalg.js (ellers kør vaerktoej/saem_farver.mjs)", har(lys, pre.SAEM) && har(moerk, pre["SAEM mørk"]) && /--pp-1:#[0-9a-f]{6} !important/.test(moerk) && /--pk-12:#[0-9a-f]{6} !important/.test(lys));
  t("alle SAEM-farvepar klarer 4,5 : 1 (tekst på papir og kort, accent på kort)", [pre.SAEM, pre["SAEM mørk"]].every(p => kon(p["--ink"], p["--paper"]) >= 4.5 && kon(p["--ink"], p["--card"]) >= 4.5 && kon(p["--accent"], p["--card"]) >= 4.5 && kon(p["--ink-faint"], p["--paper"]) >= 4.5));
}
t("brandguiden: ingen skygger, ingen gradienter og ingen eksterne skrifter i saem.css, sidemenu.js og siderne", ![css, kilde].some(x => /box-shadow|gradient\(/.test(x.replace(/\/\*[\s\S]*?\*\//g, ""))) && ["index", "overblik", "backlog", "billeder", "gaest-wifi", "vaelger"].every(f => !/fonts\.g(oogleapis|static)/.test(les(f + ".html"))) && !/fonts\.g/.test(les("htaccess.txt")));
t("designlicensen er på plads: LICENSE-DESIGN.md, henvisning i LICENSE og README, og copyright i saem.css", fs.existsSync(ROD + "../LICENSE-DESIGN.md") && /LICENSE-DESIGN\.md/.test(fs.readFileSync(ROD + "../LICENSE", "utf8")) && /LICENSE-DESIGN\.md/.test(fs.readFileSync(ROD + "../README.md", "utf8")) && /LICENSE-DESIGN\.md/.test(css.slice(0, 600)));
t("service workeren har saem.css i skallen, og cachen er hævet", les("sw.js").includes('"./saem.css"') && /shell-v([6-9]|\d\d)/.test(les("sw.js")));

// ── grøn palette (valgfri): klassen saem-groen, valget gemmes i familieoverblik-palette ──
function hovedPal(pal, valg = "", moerkEnhed = false){
  const s = les("backlog.html"), start = s.indexOf("(function(){var e=document.documentElement"), blok = s.slice(start, s.indexOf("})();", start) + 5);
  const doc = { documentElement: { className: "" } }, d = {}; if (valg) d["familieoverblik-tema-valg"] = valg; if (pal) d["familieoverblik-palette"] = pal;
  new Function("localStorage", "document", "matchMedia", blok)(lager(d), doc, q => ({ matches: moerkEnhed })); return doc.documentElement.className.trim();
}
t("sidehovedet: «groen» giver saem-groen i lys og mørk, alt andet (tom, «navy», «constructor») giver navy",
  hovedPal("groen") === "saem saem-groen" && hovedPal("groen", "saemmoerk") === "saem saem-moerk saem-groen" && hovedPal("groen", "", true) === "saem saem-moerk saem-groen"
  && hovedPal("") === "saem" && hovedPal("navy") === "saem" && hovedPal("constructor") === "saem");
{
  const gen = css.slice(css.indexOf("/* ── SAEM-farver"), css.indexOf("/* ── Slut: SAEM-farver"));
  const gl = gen.match(/html\.saem\.saem-groen\{([^}]*)\}/)[1], gm = gen.match(/html\.saem\.saem-groen\.saem-moerk\{([^}]*)\}/)[1];
  const har = (blok, p) => Object.entries(p).every(([k, v]) => blok.includes(`${k}:${v} !important`));
  t("saem.css har SAEM grøn i lys og mørk, ens med tema-forvalg.js, og grøn står efter navy (ellers vinder navy i mørk)", har(gl, pre["SAEM grøn"]) && har(gm, pre["SAEM grøn mørk"]) && gen.indexOf("saem-groen{") > gen.indexOf("saem-moerk{"));
  t("SAEM grøn klarer 4,5 : 1 (tekst på papir og kort, accent på kort, dæmpet tekst) i lys og mørk", [pre["SAEM grøn"], pre["SAEM grøn mørk"]].every(p => kon(p["--ink"], p["--paper"]) >= 4.5 && kon(p["--ink"], p["--card"]) >= 4.5 && kon(p["--accent"], p["--card"]) >= 4.5 && kon(p["--ink-faint"], p["--paper"]) >= 4.5 && kon(p["--ink-faint"], p["--card"]) >= 4.5 && kon(p["--panel-ink"], p["--panel"]) >= 4.5));
  t("RAL 6020 (#37422f) er den dybe farve, og grønt indeholder ingen navy-farver", /#37422f/.test(gl) && !/#(0b1f3a|122b4d|0e2645|081729|06142a)/i.test(gl + gm));
  t("RAL 6018 (#57a639) bruges kun som flade med mørk tekst (#14230c, mindst 4,5 : 1), aldrig som tekstfarve", kon("#14230c", "#57a639") >= 4.5 && /\.fo-sider-knap\{background:#57a639;color:#14230c/.test(css) && !/[^-]color:#57a639/.test(css));
}
const palV = ["", "groen"], inS = les("index.html"), ovS = les("overblik.html");
t("opsætningen og forsiden har valget Farve: navy eller grøn, og forsiden skifter klassen og browserbjælkens farve", /id="enhedPalette"/.test(inS) && /<option value="groen">SAEM grøn/.test(inS) && /id="paletteValg"/.test(ovS) && /cl\.toggle\("saem-groen", palette === "groen"\)/.test(ovS) && /#1f271b/.test(ovS));
console.log(T.filter(Boolean).length + "/" + T.length); process.exit(T.every(Boolean) ? 0 : 1);
