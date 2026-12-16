// Udseende på enheden (forsiden): SAEM i lys eller mørk. «Følg enheden» (auto, standard), «saem» = lys, «saemmoerk» = mørk. Farverne ligger i saem.css.
import fs from "fs";
const T=[]; const t=(n,ok,x="")=>{T.push(ok);console.log(ok?"ok  ":"FEJL",n,ok?"":x)};
const kode0 = fs.readFileSync("/tmp/temaov3_block.js", "utf8");
function bygg({ gemt = {}, moerkt = false } = {}){
  const lager = { ...gemt }, els = {}; let dark = moerkt; const lyt = [], klasser = new Set(); let bjaelke = "";
  const el = id => (els[id] ??= { id, value: "", _h: {}, addEventListener(t, f){ (this._h[t] ??= []).push(f); } });
  el("temaValg");
  globalThis.localStorage = { getItem: k => (k in lager ? lager[k] : null), setItem: (k, v) => { lager[k] = v; }, removeItem: k => { delete lager[k]; } };
  globalThis.matchMedia = q => ({ get matches(){ return dark; }, addEventListener(t, f){ lyt.push(f); } });
  const document = { documentElement: { classList: { add: k => klasser.add(k), toggle: (k, p) => { if (p) klasser.add(k); else klasser.delete(k); } }, style: { setProperty(){}, removeProperty(){} } },
    querySelector: s => s.includes("theme-color") ? { setAttribute: (k, v) => { bjaelke = v; } } : null };
  const api = new Function("$", "document", "fetch", "HEAD", kode0 + "; return { temaValgAnvend, temaValgNorm, get valg(){ return temaValg; } };")(el, document, async () => ({ ok: false }), {});
  return { klasser, api, lager, els, bjaelke: () => bjaelke, skift: v => { els.temaValg.value = v; els.temaValg._h.change[0]({}); }, mork: v => { dark = v; lyt.forEach(f => f()); } };
}
let u = bygg();
t("uden valg følger siden enheden: lys enhed giver SAEM uden mørk", u.api.valg === "auto" && u.klasser.has("saem") && !u.klasser.has("saem-moerk") && u.bjaelke() === "#0b1f3a");
u.mork(true); t("…og når enheden bliver mørk, skifter siden til SAEM mørk af sig selv", u.klasser.has("saem-moerk") && u.bjaelke() === "#06142a");
u.mork(false); t("…og tilbage igen", !u.klasser.has("saem-moerk"));
u.skift("saemmoerk"); t("«mørk» låser mørk, uanset enheden, og gemmes", u.klasser.has("saem") && u.klasser.has("saem-moerk") && u.lager["familieoverblik-tema-valg"] === "saemmoerk" && u.api.valg === "saemmoerk");
u.mork(false); t("et låst valg skifter ikke med enheden", u.klasser.has("saem-moerk"));
u.skift("saem"); u.mork(true); t("«lys» låser lys, også på en mørk enhed", u.klasser.has("saem") && !u.klasser.has("saem-moerk") && u.lager["familieoverblik-tema-valg"] === "saem");
u.skift("auto"); t("«følg enheden» fjerner det gemte valg", !("familieoverblik-tema-valg" in u.lager) && u.klasser.has("saem-moerk"));
for (const v of ["standard", "varm", "moerk", "hoj", "constructor", "__proto__", "SAEM"]) t(`det gamle eller ugyldige valg «${v}» bliver til «følg enheden»`, u.api.temaValgNorm(v) === "auto");
let g = bygg({ gemt: { "familieoverblik-tema-valg": "varm" }, moerkt: true });
t("et gemt gammelt tema (varm) giver SAEM efter enheden, ikke et gammelt tema", g.api.valg === "auto" && g.klasser.has("saem") && g.klasser.has("saem-moerk"));
g = bygg({ gemt: { "familieoverblik-tema-valg": "saemmoerk" } }); t("et gemt «saemmoerk» huskes ved indlæsning", g.klasser.has("saem-moerk") && g.api.valg === "saemmoerk");
const html = fs.readFileSync(new URL("../../public_html/overblik.html", import.meta.url), "utf8");
const valg = [...html.slice(html.indexOf('id="temaValg"'), html.indexOf("</select>", html.indexOf('id="temaValg"'))).matchAll(/<option value="([^"]*)"/g)].map(m => m[1]);
t("forsidens liste har kun tre valg: følg enheden, lys og mørk", JSON.stringify(valg) === JSON.stringify(["auto", "saem", "saemmoerk"]), valg.join(","));
console.log(T.filter(Boolean).length + "/" + T.length); process.exit(T.every(Boolean) ? 0 : 1);
