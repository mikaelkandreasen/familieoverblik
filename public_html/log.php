<?php
/**
 * log.php — log over ændringer i opsætningen (version 3.21).
 *   GET log.php?foer=<id>&grænse=50&fejl=1   nyeste først, markørbaseret. Kræver nøgle OG PIN-cookie. Ingen persondata i loggen.
 */
declare(strict_types=1);

$lib = null;
for ($d = __DIR__, $i = 0; $i < 5; $i++, $d = dirname($d)) {
    if (is_file($d . '/ugeplan-lib/feeds.php')) { $lib = $d . '/ugeplan-lib'; break; }
    if ($d === dirname($d)) break;
}
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
function lg_out(array $d, int $code = 200): never { http_response_code($code); echo json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE); exit; }
if ($lib === null || !is_file("$lib/gate.php") || !is_file("$lib/admin.php")) lg_out(['ok' => false, 'fejl' => 'ugeplan-lib mangler'], 500);
require_once "$lib/feeds.php";
require_once "$lib/gate.php";
require_once "$lib/admin.php";
$key = (string)($_SERVER['HTTP_X_UGEPLAN_KEY'] ?? '');
$ok  = ($key !== '' && WRITE_TOKEN !== 'UDFYLD' && hash_equals(WRITE_TOKEN, $key))
    || ($key !== '' && READ_TOKEN  !== 'UDFYLD' && hash_equals(READ_TOKEN,  $key));
if (!$ok)       lg_out(['ok' => false, 'fejl' => 'ukendt eller manglende nøgle'], 401);
if (!gate_ok()) lg_out(['ok' => false, 'fejl' => 'log ind med familiens kode først'], 403);
date_default_timezone_set(TIMEZONE);
if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') lg_out(['ok' => false, 'fejl' => 'kun GET'], 405);
$r = admin_log_laes((int)($_GET['foer'] ?? 0), (int)($_GET['graense'] ?? 50), ($_GET['fejl'] ?? '') === '1');
lg_out(['ok' => true] + $r);
