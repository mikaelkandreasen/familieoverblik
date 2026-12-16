<?php
/**
 * admin.php — fælles hjælp til Opsætningens Helbred og Log (version 3.21).
 *
 *   admin_krav()                 kræver nøgle OG PIN-cookie, som de øvrige opsætningssider (ellers svarer den og stopper)
 *   admin_log_skriv($handling, $detalje, $aktoer)   en linje i private/log.jsonl. Ingen persondata: kun nøgler, antal og id'er.
 *   admin_log_laes($foer, $grænse, $kun_fejl)       nyeste først, markørbaseret
 *   admin_helbred()              punkter til helbredssiden (disk, data, kalendere, Aula, sikkerhedskopi, log)
 *
 * Opbevaring: linjer ældre end 365 dage og alt ud over de nyeste 5000 ryddes, når filen er vokset forbi 256 KB.
 */

declare(strict_types=1);

require_once __DIR__ . '/config.php';

const ADMIN_LOG        = DATA_DIR . '/private/log.jsonl';
const ADMIN_LOG_DAGE   = 365;
const ADMIN_LOG_MAX    = 5000;
const ADMIN_LOG_RYD_AT = 262144;

function admin_ip(): string
{
    $ip = (string)($_SERVER['REMOTE_ADDR'] ?? '');
    return filter_var($ip, FILTER_VALIDATE_IP) ? $ip : '';
}

/** Rydder detaljerne, så der aldrig kommer navne, adresser eller tekst i loggen: kun tal, ja/nej og korte ord. */
function admin_log_rens(array $d): array
{
    $ud = [];
    foreach ($d as $k => $v) {
        if (!is_string($k) || !preg_match('/^[a-z_]{1,32}$/', $k)) continue;
        if (is_int($v) || is_float($v) || is_bool($v)) $ud[$k] = $v;
        elseif (is_string($v) && preg_match('/^[a-z0-9_.,-]{0,80}$/i', $v)) $ud[$k] = $v;
        elseif (is_array($v)) $ud[$k] = array_values(array_filter(array_map(fn($x) => is_string($x) && preg_match('/^[a-z0-9_.-]{1,32}$/i', $x) ? $x : null, array_slice($v, 0, 40))));
    }
    return $ud;
}

function admin_log_skriv(string $handling, array $detalje = [], string $aktoer = 'admin'): void
{
    try {
        if (!preg_match('/^[a-z_]{3,40}$/', $handling)) return;
        $dir = dirname(ADMIN_LOG);
        if (!is_dir($dir)) @mkdir($dir, 0770, true);
        $h = @fopen(ADMIN_LOG, 'c+');
        if (!$h) return;
        flock($h, LOCK_EX);
        $str = (int)fstat($h)['size'];                                  // id'et er et millisekundtal og altid højere end det forrige, så markøren aldrig springer en linje over
        $sidst = 0;
        if ($str > 0) { fseek($h, max(0, $str - 4096)); if (preg_match_all('/"id":(\d+)/', (string)stream_get_contents($h), $m)) $sidst = (int)end($m[1]); }
        $id = max((int)round(microtime(true) * 1000), $sidst + 1);
        $linje = json_encode([
            'id' => $id, 'ts' => date('c'), 'aktoer' => $aktoer === 'system' ? 'system' : 'admin',
            'ip' => admin_ip(), 'handling' => $handling, 'detalje' => (object)admin_log_rens($detalje),
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        fseek($h, 0, SEEK_END);
        fwrite($h, $linje . "\n");
        if (ftell($h) > ADMIN_LOG_RYD_AT) {
            rewind($h);
            $alle = array_filter(explode("\n", (string)stream_get_contents($h)), fn($l) => $l !== '');
            $graense = (time() - ADMIN_LOG_DAGE * 86400) * 1000;
            $behold = array_values(array_filter($alle, function ($l) use ($graense) { $j = json_decode($l, true); return is_array($j) && ($j['id'] ?? 0) >= $graense; }));
            $behold = array_slice($behold, -ADMIN_LOG_MAX);
            ftruncate($h, 0); rewind($h);
            fwrite($h, implode("\n", $behold) . "\n");
        }
        flock($h, LOCK_UN); fclose($h);
    } catch (Throwable) { /* loggen må aldrig vælte selve handlingen */ }
}

/** @return list<array<string,mixed>> */
function admin_log_alle(): array
{
    $t = @file_get_contents(ADMIN_LOG);
    if ($t === false || $t === '') return [];
    $ud = [];
    foreach (explode("\n", $t) as $l) {
        if ($l === '') continue;
        $j = json_decode($l, true);
        if (is_array($j) && isset($j['id'], $j['handling'])) $ud[] = $j;
    }
    return $ud;
}

/** @return array{linjer:list<array<string,mixed>>, flere:bool} */
function admin_log_laes(int $foer = 0, int $graense = 50, bool $kun_fejl = false): array
{
    $graense = max(1, min(200, $graense));
    $alle = array_reverse(admin_log_alle());
    if ($foer > 0) $alle = array_values(array_filter($alle, fn($j) => (int)$j['id'] < $foer));
    if ($kun_fejl) $alle = array_values(array_filter($alle, fn($j) => preg_match('/fejl|afvist|mislykket/', (string)$j['handling']) === 1));
    return ['linjer' => array_slice($alle, 0, $graense), 'flere' => count($alle) > $graense];
}

function admin_status_for(float $pct): string { return $pct > 95 ? 'bad' : ($pct > 85 ? 'warn' : 'ok'); }
function admin_stoerrelse(float $b): string
{
    foreach (['B', 'KB', 'MB', 'GB', 'TB'] as $i => $u) { if ($b < 1024 || $u === 'TB') return ($i ? number_format($b, 1, ',', '.') : (string)(int)$b) . ' ' . $u; $b /= 1024; }
    return '';
}
function admin_alder(int $ts): string
{
    $s = max(0, time() - $ts);
    if ($s < 3600) return 'for ' . max(1, intdiv($s, 60)) . ' min. siden';
    if ($s < 86400) return 'for ' . intdiv($s, 3600) . ' t siden';
    return 'for ' . intdiv($s, 86400) . ' dage siden';
}

/** @return array{ok:bool, opdateret:string, punkter:list<array<string,string>>} */
function admin_helbred(): array
{
    $p = [];
    $add = function (string $gruppe, string $navn, string $vaerdi, string $status) use (&$p) { $p[] = ['gruppe' => $gruppe, 'navn' => $navn, 'vaerdi' => $vaerdi, 'status' => $status]; };

    $v = null;
    foreach ([(string)($_SERVER['DOCUMENT_ROOT'] ?? '') . '/version.json', __DIR__ . '/../public_html/version.json', __DIR__ . '/../version.json'] as $f) {
        $v = json_decode((string)@file_get_contents($f), true);
        if (is_array($v)) break;
    }
    $add('System', 'Version', is_array($v) && isset($v['version']) ? 'v' . $v['version'] : 'ukendt', is_array($v) ? 'ok' : 'warn');
    $add('System', 'PHP', PHP_VERSION, 'ok');
    $add('System', 'Tid på serveren', date('d.m.Y H.i') . ' (' . date_default_timezone_get() . ')', 'ok');
    $l = function_exists('sys_getloadavg') ? @sys_getloadavg() : false;
    if (is_array($l)) $add('System', 'Belastning (1 / 5 / 15 min.)', implode(' / ', array_map(fn($x) => number_format($x, 2, ',', '.'), $l)), 'ok');

    $dir = DATA_DIR;
    $fri = @disk_free_space(is_dir($dir) ? $dir : dirname($dir)); $tot = @disk_total_space(is_dir($dir) ? $dir : dirname($dir));
    if ($fri !== false && $tot) {
        $pct = round(100 * (1 - $fri / $tot), 1);
        $add('Data', 'Disk', number_format($pct, 0, ',', '.') . ' % brugt, ' . admin_stoerrelse((float)$fri) . ' fri af ' . admin_stoerrelse((float)$tot), admin_status_for($pct));
    }
    $add('Data', 'Datamappen kan skrives til', is_dir($dir) && is_writable($dir) ? 'ja' : 'nej', is_dir($dir) && is_writable($dir) ? 'ok' : 'bad');

    require_once __DIR__ . '/store.php';
    $ks = store_read('settings/kalenderstatus');
    if ($ks && isset($ks->opdateret)) {
        $ts = strtotime((string)$ks->opdateret) ?: 0;
        $fejl = isset($ks->fejl) && is_array($ks->fejl) ? $ks->fejl : [];
        $add('Kilder', 'Kalendere', ($fejl ? count($fejl) . ' fejler (' . implode(', ', array_map('strval', array_slice($fejl, 0, 5))) . '), ' : 'ingen fejl, ') . 'hentet ' . admin_alder($ts), $fejl ? 'bad' : (time() - $ts > 10800 ? 'warn' : 'ok'));
    } else $add('Kilder', 'Kalendere', 'ingen status endnu. Den kommer ved næste hentning.', 'warn');

    $nyeste = 0; foreach (glob($dir . '/aula/*.json') ?: [] as $f) $nyeste = max($nyeste, (int)@filemtime($f));
    $add('Kilder', 'Aula', $nyeste ? 'opdateret ' . admin_alder($nyeste) : 'ingen data endnu', $nyeste ? (time() - $nyeste > 129600 ? 'warn' : 'ok') : 'warn');

    $alle = admin_log_alle();
    $sidste = null; foreach (array_reverse($alle) as $j) { if (($j['handling'] ?? '') === 'sikkerhedskopi_hentet') { $sidste = $j; break; } }
    $bts = $sidste ? (int)floor(((int)$sidste['id']) / 1000) : 0;
    $add('Sikkerhedskopi', 'Seneste hentede kopi', $bts ? admin_alder($bts) . (!empty($sidste['detalje']['krypteret']) ? ', krypteret' : '') : 'aldrig hentet', $bts ? (time() - $bts > 30 * 86400 ? 'warn' : 'ok') : 'warn');

    $grænse = (time() - 86400) * 1000; $f24 = 0;
    foreach ($alle as $j) if ((int)$j['id'] >= $grænse && preg_match('/fejl|afvist|mislykket/', (string)$j['handling'])) $f24++;
    $add('Log', 'Fejl og afviste handlinger seneste døgn', (string)$f24, $f24 >= 3 ? 'bad' : ($f24 ? 'warn' : 'ok'));
    $add('Log', 'Linjer i loggen', (string)count($alle), 'ok');

    $vaerst = 'ok'; foreach ($p as $x) { if ($x['status'] === 'bad') { $vaerst = 'bad'; break; } if ($x['status'] === 'warn') $vaerst = 'warn'; }
    return ['ok' => $vaerst !== 'bad', 'samlet' => $vaerst, 'opdateret' => date('c'), 'punkter' => $p];
}
