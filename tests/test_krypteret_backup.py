"""Krypteret sikkerhedskopi (bootstrap.py backup/gendan med kodeord i miljøet FO_KODEORD). Prøves som rigtige processer med egne mapper."""
import importlib.util, io, json, os, shutil, subprocess, sys, tempfile
ROD = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
BOOT = os.path.join(ROD, "docker", "web", "bootstrap.py")
ok_all = True
def t(n, c, x=""):
    global ok_all; ok_all &= bool(c); print("ok  " if c else "FEJL", n, "" if c else x)
spec = importlib.util.spec_from_file_location("b", BOOT); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
try: import cryptography  # noqa
except ImportError: print("springer over: pakken «cryptography» findes ikke her (den er i webbilledet som python3-cryptography)"); sys.exit(0)

def miljo():
    tmp = tempfile.mkdtemp(prefix="fo-kr-"); sk = os.path.join(tmp, "skabelon"); os.makedirs(sk)
    for a, b in (("public_html", "html"), ("ugeplan-lib", "lib"), ("ugeplan-data", "data")): shutil.copytree(os.path.join(ROD, a), os.path.join(sk, b))
    shutil.copyfile(os.path.join(ROD, "docker", "aula", "config-skabelon.py"), os.path.join(sk, "aula-config.py"))
    for f in ("CHANGELOG.md", "VERSION"): shutil.copyfile(os.path.join(ROD, f), os.path.join(sk, f))
    e = {**os.environ, "FO_SKABELON": sk, "FO_HTML": f"{tmp}/html", "FO_LIB": f"{tmp}/lib", "FO_DATA": f"{tmp}/data", "FO_AULA_CONFIG": f"{tmp}/data/private/aula-config"}
    e.pop("FO_KODEORD", None)
    return tmp, e
def kor(e, *a, stdin=None, kode=None):
    env = dict(e); 
    if kode is not None: env["FO_KODEORD"] = kode
    return subprocess.run([sys.executable, BOOT, *a], input=stdin, capture_output=True, env=env)

tmp, e = miljo(); D = f"{tmp}/data"
kor(e, "start"); k0 = json.load(open(f"{D}/private/instans.json"))["opsaetningskode"]
kor(e, "anvend", stdin=json.dumps({"kode": k0, "sv": {"voksne": ["Anna"], "boern": [{"navn": "Sofie"}]}, "pin": "482913"}).encode())
os.makedirs(f"{D}/billeder", exist_ok=True)
stor = os.urandom(2_600_000); open(f"{D}/billeder/stor.bin", "wb").write(stor)          # over to blokke på 1 MiB
inst = open(f"{D}/private/instans.json", "rb").read()

KODE = "et-langt-kodeord-123"
ur = kor(e, "backup"); kr = kor(e, "backup", kode=KODE)
t("uden kodeord er sikkerhedskopien en almindelig gzip, som før", ur.returncode == 0 and ur.stdout[:2] == b"\x1f\x8b")
t("med kodeord starter filen med FOKRYPT1 og er ikke gzip", kr.returncode == 0 and kr.stdout[:8] == b"FOKRYPT1", kr.stderr.decode()[-300:])
t("den krypterede fil indeholder hverken PIN, filnavne eller klartekst fra indstillingerne", b"482913" not in kr.stdout and b"instans" not in kr.stdout and b"ugeplan-data" not in kr.stdout and stor[:64] not in kr.stdout)
t("to sikkerhedskopier med samme kodeord er forskellige (frisk salt og nonce hver gang)", kr.stdout != kor(e, "backup", kode=KODE).stdout)
fil = os.path.join(tmp, "k.fokrypt"); open(fil, "wb").write(kr.stdout)

def ny_maskine():
    t2, e2 = miljo(); kor(e2, "start"); return t2, e2
t2, e2 = ny_maskine()
r = kor(e2, "gendan", fil, kode=KODE); d = json.loads(r.stdout.decode().strip().splitlines()[-1])
t("gendannelse med det rigtige kodeord lægger alt ind igen, også den store fil (flere blokke)", r.returncode == 0 and d.get("ok") and open(f"{t2}/data/billeder/stor.bin", "rb").read() == stor and open(f"{t2}/data/private/instans.json", "rb").read() == inst, r.stdout.decode()[-300:] + r.stderr.decode()[-300:])
t3, e3 = ny_maskine()
r = kor(e3, "gendan", fil, kode="forkert-kodeord"); d = json.loads(r.stdout.decode().strip().splitlines()[-1])
t("forkert kodeord afvises med en forklaring, og intet lægges ind", r.returncode == 1 and "Forkert kodeord" in d["fejl"] and not os.path.exists(f"{t3}/data/billeder/stor.bin"))
r = kor(e3, "gendan", fil); d = json.loads(r.stdout.decode().strip().splitlines()[-1])
t("intet kodeord til en krypteret fil giver en klar besked", r.returncode == 1 and "krypteret" in d["fejl"])
raa = bytearray(kr.stdout); raa[len(raa) // 2] ^= 1; ae = os.path.join(tmp, "aendret.fokrypt"); open(ae, "wb").write(raa)
r = kor(e3, "gendan", ae, kode=KODE); d = json.loads(r.stdout.decode().strip().splitlines()[-1])
t("en ændret byte opdages, og intet lægges ind", r.returncode == 1 and "ændret" in d["fejl"] and not os.path.exists(f"{t3}/data/billeder/stor.bin"), d)
for navn, data in (("afkortet-blok", kr.stdout[:-50]), ("afkortet-hel-blok", None)):
    if data is None:                                                   # skær den sidste blok helt af: kun «sidste blok»-mærket afslører det
        b = kr.stdout; pos = 32; blokke = []
        while pos < len(b): n = int.from_bytes(b[pos:pos + 4], "big"); blokke.append((pos, pos + 4 + n)); pos += 4 + n
        data = b[:blokke[-1][0]]
    p = os.path.join(tmp, navn + ".fokrypt"); open(p, "wb").write(data)
    r = kor(e3, "gendan", p, kode=KODE); d = json.loads(r.stdout.decode().strip().splitlines()[-1])
    t(f"en {navn} fil opdages (hentningen blev afbrudt), og intet lægges ind", r.returncode == 1 and not os.path.exists(f"{t3}/data/billeder/stor.bin"), d)
r = kor(e, "backup", kode="kort")
t("et for kort kodeord giver en fejl og ingen fil", r.returncode == 1 and r.stdout == b"" and "mindst 8" in r.stderr.decode())
r = kor(e2, "gendan", ae.replace("aendret", "findes-ikke"), kode=KODE)
t("en almindelig tar.gz kan stadig gendannes (også når der er sat et kodeord, som så ikke bruges)", (lambda t4: (lambda r4: r4.returncode == 0 and json.loads(r4.stdout.decode().strip().splitlines()[-1]).get("ok"))(kor(t4[1], "gendan", (open(os.path.join(tmp, "ur.tgz"), "wb").write(ur.stdout), os.path.join(tmp, "ur.tgz"))[1], kode="x")))(ny_maskine()))
# direkte på klassen: tomme data og flere blokke
for n in (0, 1, B.KRYPT_BLOK, B.KRYPT_BLOK + 1, 3 * B.KRYPT_BLOK):
    ud = io.BytesIO(); sk = B.KrypterSkriver(ud, KODE); data = os.urandom(n); sk.write(data); sk.close()
    p = os.path.join(tmp, f"d{n}"); open(p, "wb").write(ud.getvalue()); o = io.BytesIO(); B.afkrypter(p, KODE, o)
    t(f"rundtur med {n} bytes giver præcis de samme bytes", o.getvalue() == data)
src = open(os.path.join(ROD, "public_html", "sikkerhedskopi.php"), encoding="utf-8").read(); dk = open(os.path.join(ROD, "docker", "web", "Dockerfile")).read()
t("PHP giver kodeordet videre i miljøet (FO_KODEORD), ikke som argument eller i adressen, og læser det kun fra POST", "'FO_KODEORD' => $kode" in src and "$_POST['kode']" in src and "$_GET['kode']" not in src and "$_REQUEST" not in src)
t("webbilledet installerer python3-cryptography", "python3-cryptography" in dk)
shutil.rmtree(tmp, ignore_errors=True)
sys.exit(0 if ok_all else 1)
