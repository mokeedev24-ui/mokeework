<?php
/**
 * Pont MokeeWork ↔ MokeePay (paiements via l'API partenaire MokeePay).
 *
 *   POST ?action=creer     → crée une session de paiement MokeePay, renvoie { id, checkout_url, test }
 *   POST ?action=webhook   → reçoit la notification signée de MokeePay (payment.succeeded / payment.failed)
 *   GET  ?action=statut&session=ID → { status: PENDING | SUCCESS | FAILED, amount, reference }
 *
 * La clé API et le secret du webhook ne sont JAMAIS dans le code ni dans GitHub.
 * Ils sont lus dans un fichier « mokeepay-config.php » placé sur Hostinger, EN DEHORS
 * du dossier public_html (voir README) :
 *
 *   <?php return ['api_key' => 'mk_test_…', 'webhook_secret' => 'whsec_…'];
 */
header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

const MOKEEPAY_API = 'https://mokeepay.shop/api/public/v1/checkout';

function repondre($data, $code = 200) { http_response_code($code); echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES); exit; }

function config() {
  $chemins = [
    dirname(__DIR__, 2) . '/mokeepay-config.php', // à côté de public_html (recommandé)
    dirname(__DIR__, 3) . '/mokeepay-config.php',
    __DIR__ . '/../../mokeepay-config.php',
    __DIR__ . '/donnees/mokeepay-config.php', // si le dossier parent n'est pas accessible en écriture
  ];
  foreach ($chemins as $c) {
    if (is_readable($c)) { $conf = include $c; if (is_array($conf) && !empty($conf['api_key'])) return $conf; }
  }
  return null;
}

// Stockage des statuts reçus par webhook (petit fichier JSON, protégé)
function dossierDonnees() {
  $d = dirname(__DIR__, 2) . '/mokeepay-donnees';
  if (!is_dir($d)) @mkdir($d, 0700, true);
  if (!is_dir($d) || !is_writable($d)) {
    $d = __DIR__ . '/donnees';
    if (!is_dir($d)) { @mkdir($d, 0700, true); @file_put_contents($d . '/.htaccess', "Require all denied\nDeny from all\n"); }
  }
  return $d;
}
function lireSessions() {
  $f = dossierDonnees() . '/sessions.json';
  if (!is_readable($f)) return [];
  $j = json_decode((string) file_get_contents($f), true);
  return is_array($j) ? $j : [];
}
function ecrireSession($id, $infos) {
  $f = dossierDonnees() . '/sessions.json';
  $h = fopen($f, 'c+');
  if (!$h) return false;
  flock($h, LOCK_EX);
  $j = json_decode(stream_get_contents($h) ?: '[]', true);
  if (!is_array($j)) $j = [];
  $j[$id] = array_merge($j[$id] ?? [], $infos, ['maj' => time()]);
  // On garde les 5 000 dernières sessions
  if (count($j) > 5000) { uasort($j, fn($a, $b) => ($b['maj'] ?? 0) <=> ($a['maj'] ?? 0)); $j = array_slice($j, 0, 5000, true); }
  ftruncate($h, 0); rewind($h); fwrite($h, json_encode($j)); fflush($h); flock($h, LOCK_UN); fclose($h);
  return true;
}

// Tolère un point ou un espace collé à la fin de l'adresse (ex. « ?action=webhook. »)
$action = rtrim((string) ($_GET['action'] ?? ''), ". \t/");
$conf = config();

// ---------- Créer une session de paiement ----------
if ($action === 'creer') {
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') repondre(['error' => 'Méthode non autorisée.'], 405);
  if (!$conf) repondre(['error' => 'MokeePay n’est pas encore branché sur MokeeWork.', 'code' => 'NON_CONFIGURE'], 503);
  $in = json_decode((string) file_get_contents('php://input'), true);
  if (!is_array($in)) repondre(['error' => 'Requête invalide.'], 400);
  $montant = (int) ($in['amount'] ?? 0);
  $reference = (string) ($in['reference'] ?? '');
  $description = trim((string) ($in['description'] ?? 'Paiement MokeeWork'));
  $tel = (string) ($in['customer_phone'] ?? '');
  if ($montant < 100 || $montant > 50000000) repondre(['error' => 'Montant invalide (minimum 100 CDF).'], 400);
  if (!preg_match('/^[A-Za-z0-9_.:-]{1,80}$/', $reference)) repondre(['error' => 'Référence invalide.'], 400);
  $corps = ['amount' => $montant, 'currency' => 'CDF', 'description' => mb_substr($description, 0, 200), 'reference' => 'MW-' . $reference];
  if (preg_match('/^\+243\d{9}$/', $tel)) $corps['customer_phone'] = $tel;

  $ch = curl_init(MOKEEPAY_API);
  curl_setopt_array($ch, [
    CURLOPT_POST => true, CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 20,
    CURLOPT_HTTPHEADER => ['Content-Type: application/json', 'Authorization: Bearer ' . $conf['api_key']],
    CURLOPT_POSTFIELDS => json_encode($corps),
  ]);
  $rep = curl_exec($ch);
  $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
  curl_close($ch);
  $j = json_decode((string) $rep, true);
  if ($code < 200 || $code >= 300 || empty($j['id']) || empty($j['checkout_url'])) {
    repondre(['error' => $j['error'] ?? 'MokeePay ne répond pas. Réessaie dans un instant.'], 502);
  }
  // Ne renvoyer vers MokeePay que son adresse officielle
  if (strpos($j['checkout_url'], 'https://mokeepay.shop/') !== 0) repondre(['error' => 'Adresse de paiement inattendue.'], 502);
  ecrireSession($j['id'], ['status' => $j['status'] ?? 'PENDING', 'reference' => $corps['reference'], 'amount' => $montant, 'test' => !empty($j['test'])]);
  repondre(['id' => $j['id'], 'checkout_url' => $j['checkout_url'], 'test' => !empty($j['test'])]);
}

// ---------- Notification signée envoyée par MokeePay ----------
if ($action === 'webhook') {
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') repondre(['error' => 'Méthode non autorisée.'], 405);
  if (!$conf || empty($conf['webhook_secret'])) repondre(['error' => 'Non configuré.'], 503);
  $corps = (string) file_get_contents('php://input');
  $sig = $_SERVER['HTTP_X_MOKEEPAY_SIGNATURE'] ?? '';
  if (!preg_match('/^t=(\d+),v1=([a-f0-9]{64})$/', $sig, $m)) repondre(['error' => 'Signature absente.'], 401);
  if (abs(time() - (int) $m[1]) > 600) repondre(['error' => 'Notification trop ancienne.'], 401);
  $attendu = hash_hmac('sha256', $m[1] . '.' . $corps, $conf['webhook_secret']);
  if (!hash_equals($attendu, $m[2])) repondre(['error' => 'Signature invalide.'], 401);
  $e = json_decode($corps, true);
  // MokeePay annonce son passage en mode réel (ou retour en test) : MokeeWork devient payant tout seul
  if (is_array($e) && in_array($e['type'] ?? '', ['mode.live', 'mode.test'], true)) {
    $live = ($e['type'] === 'mode.live');
    file_put_contents(dossierDonnees() . '/mode.json', json_encode(['mode' => $live ? 'live' : 'test', 'at' => time()]), LOCK_EX);
    @chmod(dossierDonnees() . '/mode.json', 0600);
    if ($live) @mail('contact@mokeework.com', '=?UTF-8?B?' . base64_encode('MokeePay est passé en mode réel') . '?=',
      "MokeePay vient d'annoncer son passage en mode réel.\nMokeeWork est maintenant payant pour toutes les nouvelles publications.\n\nPense à installer la clé mk_live_ dans Administration > Réglages si MokeePay t'en a donné une nouvelle.",
      "From: MokeeWork <no-reply@mokeework.com>\r\nContent-Type: text/plain; charset=UTF-8");
    repondre(['ok' => true, 'mode' => $live ? 'live' : 'test']);
  }
  if (!is_array($e) || empty($e['session_id'])) repondre(['error' => 'Contenu invalide.'], 400);
  $statut = ($e['type'] ?? '') === 'payment.succeeded' ? 'SUCCESS' : (($e['type'] ?? '') === 'payment.failed' ? 'FAILED' : null);
  if (!$statut) repondre(['ok' => true]);
  ecrireSession((string) $e['session_id'], ['status' => $statut, 'reference' => (string) ($e['reference'] ?? ''), 'amount' => (int) ($e['amount'] ?? 0), 'test' => !empty($e['test'])]);
  repondre(['ok' => true]);
}

// ---------- Statut d'une session ----------
if ($action === 'statut') {
  $id = (string) ($_GET['session'] ?? '');
  if (!preg_match('/^[0-9a-f-]{36}$/', $id)) repondre(['error' => 'Session invalide.'], 400);
  $s = lireSessions()[$id] ?? null;
  if (!$s) repondre(['status' => 'PENDING']);
  repondre(['status' => $s['status'] ?? 'PENDING', 'amount' => $s['amount'] ?? null, 'reference' => $s['reference'] ?? null, 'test' => !empty($s['test'])]);
}

// ---------- Boîte secrète : l'administrateur colle la clé et le secret depuis /admin ----------
// Première installation : libre. Ensuite, toute modification exige l'ancienne clé API (preuve de propriété).
if ($action === 'installer') {
  if ($_SERVER['REQUEST_METHOD'] !== 'POST') repondre(['error' => 'Méthode non autorisée.'], 405);
  $in = json_decode((string) file_get_contents('php://input'), true);
  if (!is_array($in)) repondre(['error' => 'Requête invalide.'], 400);
  $cle = trim((string) ($in['api_key'] ?? ''));
  $secret = trim((string) ($in['webhook_secret'] ?? ''));
  if (!preg_match('/^mk_(test|live)_[a-f0-9]{48}$/', $cle)) repondre(['error' => 'Clé API invalide : elle commence par mk_test_ ou mk_live_.'], 400);
  if (!preg_match('/^whsec_[a-f0-9]{20,}$/', $secret)) repondre(['error' => 'Secret du webhook invalide : il commence par whsec_.'], 400);
  if ($conf) {
    $ancienne = trim((string) ($in['ancienne_cle'] ?? ''));
    if ($ancienne === '' || !hash_equals((string) $conf['api_key'], $ancienne)) repondre(['error' => 'MokeePay est déjà branché. Pour changer les clés, colle aussi l’ancienne clé API.'], 403);
  }
  $contenu = "<?php\n// Écrit par MokeeWork (Administration > Réglages). Ne pas partager.\nreturn " . var_export(['api_key' => $cle, 'webhook_secret' => $secret], true) . ";\n";
  $cibles = [dirname(__DIR__, 2) . '/mokeepay-config.php'];
  $d = __DIR__ . '/donnees';
  $cibles[] = $d . '/mokeepay-config.php';
  foreach ($cibles as $i => $c) {
    if ($i === 1) { if (!is_dir($d)) @mkdir($d, 0700, true); @file_put_contents($d . '/.htaccess', "Require all denied\nDeny from all\n"); }
    if (@file_put_contents($c, $contenu, LOCK_EX) !== false) { @chmod($c, 0600); repondre(['ok' => true, 'mode' => strpos($cle, 'mk_live_') === 0 ? 'live' : 'test']); }
  }
  repondre(['error' => 'Impossible d’enregistrer sur le serveur (droits d’écriture).'], 500);
}

function modeMokeePay() { $f = dossierDonnees() . '/mode.json'; $j = is_readable($f) ? json_decode((string) file_get_contents($f), true) : null; return is_array($j) ? $j : ['mode' => 'test', 'at' => null]; }
if ($action === 'etat') { $mm = modeMokeePay(); repondre(['configure' => (bool) $conf, 'webhook' => (bool) ($conf['webhook_secret'] ?? false), 'mode' => $conf ? (strpos((string) $conf['api_key'], 'mk_live_') === 0 ? 'live' : 'test') : null, 'payant' => $mm['mode'] === 'live', 'payant_depuis' => $mm['at']]); }

repondre(['error' => 'Action inconnue.'], 404);
