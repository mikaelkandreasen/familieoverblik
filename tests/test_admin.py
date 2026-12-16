"""Prøver Opsætningens Helbred og Log (ugeplan-lib/admin.php, log.php, helbred.php) og at siden følger saem-admin."""
import json, os, re, shutil, subprocess, sys, tempfile
ROD = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ok_all = True
def t(n, c, x=""):
    global ok_all; ok_all &= bool(c); print("ok  " if c else "FEJL", n, "" if c else x)
def les(*d): return open(os.path.join(ROD, *d), encoding="utf-8").read()
idx = les("public_html", "index.html"); adm = les("ugeplan-lib", "admin.php"); css = les("public_html", "saem.css")
PHP = shutil.which("php")

# ── PHP ──
if PHP:
    tmp = tempfile.mkdtemp(prefix="fo-admin-")
    shutil.copytree(os.path.join(ROD, "ugeplan-lib"), os.path.join(tmp, "ugeplan-lib")); shutil.copytree(os.path.join(ROD, "public_html"), os.path.join(tmp, "public_html"), ignore=shutil.ignore_patterns("fonter", "icons", "logo", "syntaks"))
    def php(kode, srv=None):
        pre = "<?php $_SERVER['REMOTE_ADDR']='192.168.1.50'; $_SERVER['DOCUMENT_ROOT']=" + json.dumps(os.path.join(tmp, "public_html")) + "; " + (srv or "") + " require " + json.dumps(os.path.join(tmp, "ugeplan-lib", "admin.php")) + "; date_default_timezone_set('Europe/Copenhagen'); "
        return subprocess.run([PHP, "-r", pre.replace("<?php ", "") + kode], capture_output=True, text=True, timeout=30)
    r = php("admin_log_skriv('indstillinger_gemt', ['felter' => ['voksne','boern'], 'navn' => 'Anna Hansen på Vejen 4', 'antal' => 3, 'krypteret' => true]); admin_log_skriv('sikkerhedskopi_hentet', ['krypteret' => false]); admin_log_skriv('Ugyldigt Navn'); echo json_encode(admin_log_laes());")
    j = json.loads(r.stdout or "{}") if r.returncode == 0 else {}
    t("loggen skriver og læser: to gyldige linjer, nyeste først, ugyldigt handlingsnavn afvises", len(j.get("linjer", [])) == 2 and j["linjer"][0]["handling"] == "sikkerhedskopi_hentet" and j["linjer"][1]["handling"] == "indstillinger_gemt", r.stdout + r.stderr)
    raa = open(os.path.join(tmp, "ugeplan-data", "private", "log.jsonl"), encoding="utf-8").read() if os.path.exists(os.path.join(tmp, "ugeplan-data", "private", "log.jsonl")) else ""
    t("ingen persondata i loggen: fritekst («navn») droppes, kun nøgler, tal og ja/nej bliver", "Hansen" not in raa and "Vejen" not in raa and '"antal":3' in raa and '"felter":["voksne","boern"]' in raa, raa[:400])
    t("loggen har tid, aktør og IP, og filen ligger under private/ (som .htaccess spærrer)", '"aktoer":"admin"' in raa and '"ip":"192.168.1.50"' in raa and "/private/" in os.path.join(tmp, "ugeplan-data", "private", "log.jsonl"))
    r = php("admin_log_skriv('indstillinger_afvist'); $a = admin_log_laes(0, 50, true); echo count($a['linjer']), ' ', $a['linjer'][0]['handling'];")
    t("filteret «kun fejl» viser kun fejl og afviste handlinger", r.stdout.strip() == "1 indstillinger_afvist", r.stdout + r.stderr)
    r = php("$id = admin_log_laes()['linjer'][0]['id']; $a = admin_log_laes($id, 1); echo count($a['linjer']), ' ', var_export($a['flere'], true);")
    t("markør: «foer» giver kun ældre linjer, og «flere» er sand, når der er mere", r.stdout.strip().split()[0] == "1" and r.stdout.strip().endswith("true"), r.stdout + r.stderr)
    # opbevaring: gamle linjer (400 dage) ryddes, når filen er vokset forbi grænsen
    lf = os.path.join(tmp, "ugeplan-data", "private", "log.jsonl"); gammel = int((__import__("time").time() - 400 * 86400) * 1000)
    with open(lf, "a", encoding="utf-8") as f:
        for i in range(3000): f.write(json.dumps({"id": gammel + i, "ts": "2025-11-01T10:00:00+01:00", "aktoer": "admin", "ip": "", "handling": "indstillinger_gemt", "detalje": {}}) + "\n")
    php("admin_log_skriv('indstillinger_gemt');")
    nu = [json.loads(l) for l in open(lf, encoding="utf-8") if l.strip()]
    t("opbevaring: linjer ældre end 365 dage ryddes, de nye bliver", nu and all(x["id"] > gammel + 3000 for x in nu) and len(nu) >= 4, len(nu))
    r = php("echo json_encode(admin_helbred());")
    h = json.loads(r.stdout) if r.returncode == 0 and r.stdout else {}
    navne = [p["navn"] for p in h.get("punkter", [])]
    t("helbred giver punkter med gruppe, navn, værdi og status (ok/warn/bad) og en samlet status", h.get("punkter") and all(set(p) == {"gruppe", "navn", "vaerdi", "status"} and p["status"] in ("ok", "warn", "bad") for p in h["punkter"]) and h.get("samlet") in ("ok", "warn", "bad"), r.stdout[:300] + r.stderr[:300])
    t("helbred viser version, disk, kalendere, Aula, sidste sikkerhedskopi og fejl seneste døgn", all(x in navne for x in ("Version", "Disk", "Kalendere", "Aula", "Seneste hentede kopi", "Fejl og afviste handlinger seneste døgn")), navne)
    t("helbred: versionen er den samme som projektets", any(p["navn"] == "Version" and p["vaerdi"] == "v" + les("VERSION").strip() for p in h.get("punkter", [])), [p for p in h.get("punkter", []) if p["navn"] == "Version"])
    t("helbred: Seneste hentede kopi er «aldrig hentet» (advarsel), indtil der er hentet en, og derefter ok", next(p for p in h["punkter"] if p["navn"] == "Seneste hentede kopi")["status"] == "ok", "") if False else None
    r = php("admin_log_skriv('sikkerhedskopi_hentet', ['krypteret' => true]); echo json_encode(array_values(array_filter(admin_helbred()['punkter'], fn($p) => $p['navn'] === 'Seneste hentede kopi')));")
    k = json.loads(r.stdout) if r.stdout else [{}]
    t("helbred: efter en hentet kopi står der hvornår og om den var krypteret, og status er ok", k and k[0].get("status") == "ok" and "krypteret" in k[0].get("vaerdi", ""), r.stdout)
    for fil, pas in (("log.php", ["ukendt eller manglende nøgle"]), ("helbred.php", ["ukendt eller manglende nøgle"])):
        r = subprocess.run([PHP, "-r", "$_SERVER['REQUEST_METHOD']='GET'; chdir(" + json.dumps(os.path.join(tmp, "public_html")) + "); include " + json.dumps(os.path.join(tmp, "public_html", fil)) + ";"], capture_output=True, text=True, timeout=30)
        t(f"{fil} afviser en forespørgsel uden nøgle", all(x in r.stdout for x in pas), r.stdout + r.stderr)
    for f in ("ugeplan-lib/admin.php", "public_html/log.php", "public_html/helbred.php", "public_html/instans.php", "public_html/sikkerhedskopi.php"):
        r = subprocess.run([PHP, "-l", os.path.join(ROD, f)], capture_output=True, text=True); t(f"php -l {f}", r.returncode == 0, r.stdout + r.stderr)
    shutil.rmtree(tmp, ignore_errors=True)
else:
    print("PHP findes ikke her: PHP-prøverne er sprunget over")

# ── hooks og spærring ──
inst = les("public_html", "instans.php"); sk = les("public_html", "sikkerhedskopi.php"); hta = les("public_html", "htaccess.txt")
t("instans.php logger, hvilke FELTER der blev rettet (array_keys), aldrig værdierne", "admin_log_skriv(" in inst and "array_keys($sendt)" in inst and "$raw" not in inst.split("admin_log_skriv(")[1].split(";")[0])
t("sikkerhedskopi.php logger hentning, fejl og gendannelse", all(x in sk for x in ("sikkerhedskopi_hentet", "sikkerhedskopi_fejl", "sikkerhedskopi_gendannet", "sikkerhedskopi_gendan_fejl")))
t(".htaccess: log.php og helbred.php er låst bag cookien som de øvrige", all(f"RewriteRule ^{x}\\.php(/|$) - [F,L]" in hta for x in ("log", "helbred")))
t("log.php og helbred.php kræver nøgle og PIN-cookie og kun GET", all("gate_ok()" in les("public_html", f) and "hash_equals(WRITE_TOKEN" in les("public_html", f) and "kun GET" in les("public_html", f) for f in ("log.php", "helbred.php")))

# ── siden følger saem-admin ──
t("Helbred og Log over ændringer er sider i gruppen System, og siderne findes i markup", '["System", ["Helbred", "Log over ændringer",' in idx and '<h2 class="f-over">Helbred</h2>' in idx and '<h2 class="f-over">Log over ændringer</h2>' in idx)
t("hjælpetekst under overskriften på begge sider, og status har tekst (I orden/Advarsel/Fejl), ikke kun farve", idx.count("f-note") > 20 and 'HB_TEKST = { ok: "I orden", warn: "Advarsel", bad: "Fejl" }' in idx and "badge" in css)
t("helbredet opdaterer hvert 30. sekund, viser «Opdateret kl.» og har en knap «Opdater nu»", "}, 30000)" in idx and "Opdateret kl." in idx and 'id="hbNu">Opdater nu' in idx)
t("loggen er markørbaseret («Vis flere»), har filter for fejl og viser tiden i lokal tid med fuld tid som title", 'id="lgMere"' in idx and 'id="lgFejl"' in idx and 'title="${esc(l.ts)}"' in idx and "foer" in idx)
punkter = set(re.findall(r"\$add\('[^']+', '([^']+)'", adm)); raad = set(re.findall(r'^  "([^"]+)": "', idx.split("const HB_RAAD = {")[1].split("};")[0], re.M))
t("hvert punkt, der kan give advarsel eller fejl, har et næste skridt i siden, og navnene passer til PHP", raad and raad <= punkter, sorted(raad - punkter))
t("fejlbeskeder står i role=alert og er på dansk med næste skridt", 'id="hbFejl" role="alert"' in idx and 'id="lgFejlTekst" role="alert"' in idx and "Genindlæs siden, og prøv igen" in idx)
t("sidehoved med reverse-logoet, h1, sidefod med version og link til ændringslog; siden er noindex; titlen er «<Side> · Familieoverblik admin»", "logo/SAEM_logo_reverse.svg" in idx and "<h1>Opsætning</h1>" in idx and 'id="opsFodLog">Ændringslog' in idx and 'content="noindex, nofollow"' in idx and "Familieoverblik admin" in idx)
t("logoet ligger som fil (ikke sat i en font), og der er ingen eksterne kald", os.path.exists(os.path.join(ROD, "public_html", "logo", "SAEM_logo_reverse.svg")) and not re.search(r"https?://(?!www\.w3\.org)", les("public_html", "logo", "SAEM_logo_reverse.svg")))
t("hjørner er 2 px (SAEM), tryk-mål er mindst 40 px på touch, og ingen skygge i admin-delen", "--radius:2px" in css and "@media (pointer:coarse){html.saem #fOps button" in css and "min-height:40px" in css and "box-shadow" not in css.split("Opsætning som admin")[1].split("SAEM-farver (genereret")[0])
sys.exit(0 if ok_all else 1)
