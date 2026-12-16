import fs from "fs";
const T=[]; const t=(n,ok,x="")=>{T.push(ok);console.log(ok?"ok  ":"FEJL",n,ok?"":x)};
const ROD = import.meta.dirname + "/../../public_html/";
// Kontrol mod stored XSS: tekster, der kan komme udefra (kalendere, Aula, tegneserie, joke, noter), må aldrig sættes ind i en HTML-skabelon uden esc().
// Grænsen er et mønster på feltnavne, ikke en fuld analyse: en ny kilde med et nyt feltnavn skal tilføjes her.
const RISIKO = /\.(title|summary|text|where|location|desc|description|notes?|msg|subject|kilde|src|hint|service|label|body|quote|joke|setup|delivery|sted|tekst|navn|html|menu|dish|meal|ret)\b|\b(title|summary|where|location|msg|kilde|hint|quote|tekst|html)\b/;
const SIKKER = /esc\(|escA|Esc\(|HTML\(|Html\(|\.length|toFixed|String\(\w+\)\.replace\(/;
// Kendte, interne værdier (aldrig tekst udefra): en hash-nøgle, og et af to faste ord.
const TILLADT = new Set(['remKey(k, r.child, r.text)', 'remKey(k, x.child, x.text)', 's.kilde === "frisk" ? "frisk fra bilen" : "gemt hos Hyundai"']);
function find(kilde){
  const ud = [];
  for (const m of kilde.matchAll(/`([^`]*<[a-zA-Z][^`]*)`/g)) {
    for (const e of m[1].matchAll(/\$\{((?:[^{}]|\{[^{}]*\})*)\}/g)) {
      const x = e[1].trim();
      if (RISIKO.test(x) && !SIKKER.test(x) && !TILLADT.has(x)) ud.push(x);
    }
  }
  return ud;
}
for (const f of ["overblik.html", "index.html", "backlog.html", "billeder.html", "vaelger.html", "gaest-wifi.html"]) {
  const k = fs.readFileSync(ROD + f, "utf8"), fund = find(k);
  t(`${f}: ingen tekst, der kan komme udefra, sættes i en HTML-skabelon uden esc()`, fund.length === 0, fund.join(" | "));
}
t("selve prøven virker: et planlagt hul (en kalendertitel uden esc) findes, og en med esc() gør ikke", find('x.innerHTML = `<b>${a.title}</b>`').length === 1 && find('x.innerHTML = `<b>${esc(a.title)}</b>`').length === 0);
for (const f of ["overblik.html", "index.html"]) {
  const k = fs.readFileSync(ROD + f, "utf8");
  t(`${f}: esc() erstatter &, <, > og citationstegn`, /(const|function) esc\b[\s\S]{0,400}&amp;[\s\S]{0,200}&lt;[\s\S]{0,200}&gt;[\s\S]{0,200}&quot;/.test(k));
}
// esc() skriver ikke ' om, så en attribut med enkelte anførselstegn og en indsat værdi ville være et hul.
for (const f of ["overblik.html", "index.html"]) {
  const k = fs.readFileSync(ROD + f, "utf8");
  t(`${f}: ingen attribut i skabeloner bruger enkelte anførselstegn om en indsat værdi (esc() skriver ikke ' om)`, !/=\\?'\$\{/.test(k));
}
console.log(T.filter(Boolean).length + "/" + T.length); process.exit(T.every(Boolean) ? 0 : 1);
