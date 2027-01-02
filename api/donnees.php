<?php
/**
 * MokeeWork – base de données partagée (SQLite, fichier privé hors de public_html).
 *
 * Tout ce que le site enregistrait dans le téléphone est maintenant gardé ici :
 * comptes, artisans, offres, candidatures, messages, formations, paiements…
 * Le serveur applique les règles : chacun ne lit que ce qui le concerne et ne modifie
 * que ce qui lui appartient. Une publication n'est acceptée qu'après un paiement confirmé.
 *
 *   GET  ?action=etat                     → contrôle (base OK, nombre d'enregistrements)
 *   POST ?action=auth_google              { credential, uidLocal? }
 *   POST ?action=auth_creer               { email, mdp }
 *   POST ?action=auth_mdp                 { email, mdp }
 *   POST ?action=auth_migrer              { email, mdp, sel, hash, uid }   (ancien compte du téléphone)
 *   POST ?action=auth_mdp_changer         { ancien, nouveau }
 *   POST ?action=deconnexion
 *   GET  ?action=lire&depuis=N            → enregistrements visibles modifiés depuis N
 *   POST ?action=ecrire                   { changements: [{ col, id, data|null }] }
 *   POST ?action=fichier_envoyer (multipart: cle, genre=image|cv, fichier)
 *   GET  ?action=fichier&cle=…            → image publique, ou CV réservé aux personnes concernées
 *   POST ?action=admin_compte             { email, mdp }   (admin : activer un autre administrateur)
 *   GET  ?action=sauvegarde               (tâche quotidienne, déclenchée automatiquement)
 */
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

const GOOGLE_CLIENT_ID = '421518971187-0090upe6ukeol3089cmdm4e8bark35kf.apps.googleusercontent.com';
const ADMINS = ['mokeedev24@gmail.com', 'contact@mokeework.com'];
const DUREE_SESSION = 60 * 86400;
// Collections synchronisées : tableaux (id) et dictionnaires (clé)
const COLS = ['users', 'artisansCustom', 'emploisCustom', 'entreprises', 'formations', 'produits', 'jaimes', 'commentaires', 'paiements', 'demandes', 'avis', 'conversations', 'messages',
  'candidatures', 'inscriptionsFormation', 'notifications', 'alertes', 'signalements', 'devis',
  'artisanPatch', 'emploiPatch', 'favoris', 'favorisEmplois', 'blocages', 'parametres', 'stats'];
const PUBLIQUES = ['artisansCustom', 'emploisCustom', 'entreprises', 'formations', 'produits', 'jaimes', 'commentaires', 'avis', 'artisanPatch', 'emploiPatch', 'parametres', 'stats', 'users'];
const TESTS = [
  'u_test_client' => 'test.client@mokeework.com', 'u_test_candidat' => 'test.candidat@mokeework.com', 'u_test_entreprise' => 'test.entreprise@mokeework.com',
  'u_test_artisan' => 'test.artisan@mokeework.com', 'u_test_formateur' => 'test.formateur@mokeework.com', 'u_test_apprenant' => 'test.apprenant@mokeework.com',
];

function repondre($data, $code = 200) {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function erreur($msg, $code = 400) { repondre(['error' => $msg], $code); }
function corps() { $j = json_decode((string) file_get_contents('php://input'), true); return is_array($j) ? $j : []; }
function ipHash() { return substr(hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|mw'), 0, 24); }

// ---------- Dossier privé + base ----------
function dossierPrive($nom) {
  $d = dirname(__DIR__, 2) . '/' . $nom;
  if (!is_dir($d)) @mkdir($d, 0700, true);
  if (!is_dir($d) || !is_writable($d)) {
    $base = __DIR__ . '/donnees';
    if (!is_dir($base)) @mkdir($base, 0700, true);
    @file_put_contents($base . '/.htaccess', "Require all denied\nDeny from all\n");
    $d = $base . '/' . $nom;
    if (!is_dir($d)) @mkdir($d, 0700, true);
    @file_put_contents($d . '/.htaccess', "Require all denied\nDeny from all\n");
  }
  if (!is_dir($d) || !is_writable($d)) erreur('Stockage indisponible sur le serveur.', 500);
  return $d;
}
function base() {
  static $pdo = null;
  if ($pdo) return $pdo;
  if (!in_array('sqlite', PDO::getAvailableDrivers(), true)) erreur('SQLite n’est pas disponible sur ce serveur.', 500);
  $f = dossierPrive('mokeework-base') . '/mokeework.sqlite';
  $pdo = new PDO('sqlite:' . $f, null, null, [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION, PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]);
  @chmod($f, 0600);
  $pdo->exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=5000; PRAGMA foreign_keys=OFF;');
  $pdo->exec('CREATE TABLE IF NOT EXISTS enreg (col TEXT NOT NULL, id TEXT NOT NULL, data TEXT, proprio TEXT, maj INTEGER NOT NULL, PRIMARY KEY (col, id))');
  $pdo->exec('CREATE INDEX IF NOT EXISTS enreg_maj ON enreg (maj)');
  $pdo->exec('CREATE TABLE IF NOT EXISTS journal (n INTEGER PRIMARY KEY AUTOINCREMENT, col TEXT, id TEXT, uid TEXT, at INTEGER)');
  $pdo->exec('CREATE TABLE IF NOT EXISTS comptes (uid TEXT PRIMARY KEY, email TEXT UNIQUE, google_sub TEXT, mdp TEXT, admin INTEGER DEFAULT 0, test INTEGER DEFAULT 0, banni INTEGER DEFAULT 0, cree INTEGER)');
  $pdo->exec('CREATE TABLE IF NOT EXISTS sessions (jeton TEXT PRIMARY KEY, uid TEXT, cree INTEGER, vu INTEGER)');
  $pdo->exec('CREATE TABLE IF NOT EXISTS fichiers (cle TEXT PRIMARY KEY, genre TEXT, mime TEXT, nom TEXT, taille INTEGER, proprio TEXT, at INTEGER)');
  $pdo->exec('CREATE TABLE IF NOT EXISTS essais (k TEXT, at INTEGER)');
  // 1re publication offerte : trace permanente (même si l'annonce est supprimée)
  // Journal des écritures refusées (pour comprendre et débloquer une publication)
  $pdo->exec('CREATE TABLE IF NOT EXISTS refus (n INTEGER PRIMARY KEY AUTOINCREMENT, uid TEXT, col TEXT, id TEXT, raison TEXT, data TEXT, at INTEGER)');
  $pdo->exec('CREATE TABLE IF NOT EXISTS contacts (n INTEGER PRIMARY KEY AUTOINCREMENT, type TEXT, pub TEXT, titre TEXT, pro_uid TEXT, pro_nom TEXT, pro_tel TEXT, client_uid TEXT, nom TEXT, tel TEXT, commune TEXT, besoin TEXT, date_souhaitee TEXT, message TEXT, message_pro TEXT, at INTEGER, traite INTEGER DEFAULT 0)');
  $pdo->exec('CREATE TABLE IF NOT EXISTS gratuites (uid TEXT, objet TEXT, refId TEXT, at INTEGER, PRIMARY KEY (uid, objet))');
  // Comptes TEST (mot de passe commun MokeeTest2026)
  $n = (int) $pdo->query('SELECT COUNT(*) FROM comptes WHERE test = 1')->fetchColumn();
  if ($n < count(TESTS)) {
    $h = password_hash('MokeeTest2026', PASSWORD_DEFAULT);
    $st = $pdo->prepare('INSERT OR IGNORE INTO comptes (uid, email, mdp, test, cree) VALUES (?, ?, ?, 1, ?)');
    foreach (TESTS as $uid => $email) $st->execute([$uid, $email, $h, time()]);
  }
  return $pdo;
}
function limiter($cle, $max, $fenetre) {
  $db = base();
  $k = $cle . ':' . ipHash();
  $db->prepare('DELETE FROM essais WHERE at < ?')->execute([time() - 86400]);
  $st = $db->prepare('SELECT COUNT(*) FROM essais WHERE k = ? AND at > ?');
  $st->execute([$k, time() - $fenetre]);
  if ((int) $st->fetchColumn() >= $max) erreur('Trop de tentatives. Réessaie dans quelques minutes.', 429);
  $db->prepare('INSERT INTO essais (k, at) VALUES (?, ?)')->execute([$k, time()]);
}

// ---------- Sessions ----------
function nouvelleSession($uid) {
  $j = bin2hex(random_bytes(32));
  base()->prepare('INSERT INTO sessions (jeton, uid, cree, vu) VALUES (?, ?, ?, ?)')->execute([hash('sha256', $j), $uid, time(), time()]);
  return $j;
}
function compte($uid) {
  $st = base()->prepare('SELECT * FROM comptes WHERE uid = ?');
  $st->execute([$uid]);
  return $st->fetch() ?: null;
}
function compteParEmail($email) {
  $st = base()->prepare('SELECT * FROM comptes WHERE email = ?');
  $st->execute([strtolower(trim($email))]);
  return $st->fetch() ?: null;
}
// Utilisateur connecté (ou null pour un visiteur)
function moi() {
  static $m = false;
  if ($m !== false) return $m;
  $m = null;
  $h = (string) ($_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? $_SERVER['HTTP_X_MW_SESSION'] ?? '');
  if (preg_match('/^Bearer\s+([a-f0-9]{64})$/', trim($h), $x) || preg_match('/^([a-f0-9]{64})$/', trim($h), $x)) {
    $st = base()->prepare('SELECT * FROM sessions WHERE jeton = ?');
    $st->execute([hash('sha256', $x[1])]);
    $s = $st->fetch();
    if ($s && $s['vu'] > time() - DUREE_SESSION) {
      $c = compte($s['uid']);
      if ($c && !$c['banni']) {
        if ($s['vu'] < time() - 3600) base()->prepare('UPDATE sessions SET vu = ? WHERE jeton = ?')->execute([time(), $s['jeton']]);
        $m = ['uid' => $c['uid'], 'admin' => (bool) $c['admin'] || in_array($c['email'], ADMINS, true), 'test' => (bool) $c['test'], 'email' => $c['email']];
      }
    }
  }
  return $m;
}
function reponseSession($c, $nouveau = false) {
  repondre(['jeton' => nouvelleSession($c['uid']), 'uid' => $c['uid'], 'email' => $c['email'], 'admin' => (bool) $c['admin'], 'test' => (bool) $c['test'], 'nouveau' => $nouveau,
    'existe' => (bool) lire('users', $c['uid'])]);
}
function uidLibre($uid) {
  if (!is_string($uid) || !preg_match('/^u_[A-Za-z0-9_]{3,40}$/', $uid) || str_starts_with($uid, 'u_test_')) return false;
  return !compte($uid) && !lire('users', $uid);
}
function creerCompte($email, $mdp, $sub, $uidVoulu = null, $force = false) {
  $libre = $force ? (is_string($uidVoulu) && preg_match('/^u_[A-Za-z0-9_]{3,40}$/', $uidVoulu) && !compte($uidVoulu)) : uidLibre($uidVoulu);
  $uid = ($uidVoulu && $libre) ? $uidVoulu : 'u_' . base_convert((string) time(), 10, 36) . bin2hex(random_bytes(3));
  $email = $email ? strtolower(trim($email)) : null;
  base()->prepare('INSERT INTO comptes (uid, email, google_sub, mdp, admin, cree) VALUES (?, ?, ?, ?, ?, ?)')
    ->execute([$uid, $email, $sub, $mdp ? password_hash($mdp, PASSWORD_DEFAULT) : null, in_array($email, ADMINS, true) ? 1 : 0, time()]);
  return compte($uid);
}

// ---------- Enregistrements ----------
function lire($col, $id) {
  $st = base()->prepare('SELECT data FROM enreg WHERE col = ? AND id = ?');
  $st->execute([$col, (string) $id]);
  $d = $st->fetchColumn();
  return $d ? json_decode($d, true) : null;
}
function chercher($col, $champ, $valeur) {
  $st = base()->prepare("SELECT data FROM enreg WHERE col = ? AND data IS NOT NULL AND json_extract(data, ?) = ?");
  $st->execute([$col, '$.' . $champ, (string) $valeur]);
  return array_map(fn($r) => json_decode($r['data'], true), $st->fetchAll());
}
function ecrireEnreg($col, $id, $data, $proprio, $uid) {
  $db = base();
  $db->prepare('INSERT INTO journal (col, id, uid, at) VALUES (?, ?, ?, ?)')->execute([$col, (string) $id, $uid, time()]);
  $n = (int) $db->lastInsertId();
  $db->prepare('INSERT INTO enreg (col, id, data, proprio, maj) VALUES (?, ?, ?, ?, ?) ON CONFLICT(col, id) DO UPDATE SET data = excluded.data, proprio = excluded.proprio, maj = excluded.maj')
    ->execute([$col, (string) $id, $data === null ? null : json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), $proprio, $n]);
}
function eq($a, $b) { return $a !== null && $b !== null && (string) $a === (string) $b; }

// Propriétaire(s) d'un enregistrement : ceux qui peuvent le modifier
function proprietaires($col, $id, $d) {
  if (!$d) return [];
  switch ($col) {
    case 'users': return [$id];
    case 'artisansCustom':
      $p = $d['proprietaireId'] ?? null;
      if ($p) return [$p];
      $u = chercher('users', 'artisanId', $id);
      return $u ? [$u[0]['id']] : [];
    case 'emploisCustom': case 'produits': return [$d['entrepriseUserId'] ?? null];
    case 'entreprises': return [$d['proprietaireId'] ?? null];
    case 'formations': return [$d['formateurUserId'] ?? null];
    case 'paiements': case 'alertes': case 'devis': case 'notifications': case 'jaimes': case 'commentaires': return [$d['userId'] ?? null];
    case 'signalements': return [$d['userId'] ?? null];
    case 'demandes': case 'conversations': return [$d['clientId'] ?? null, $d['artisanUserId'] ?? null];
    case 'avis':
      $a = lire('artisansCustom', $d['artisanId'] ?? '');
      return [$d['userId'] ?? null, $a ? (proprietaires('artisansCustom', $d['artisanId'], $a)[0] ?? null) : null];
    case 'messages':
      $c = lire('conversations', $d['convId'] ?? '');
      return $c ? [$c['clientId'] ?? null, $c['artisanUserId'] ?? null] : [$d['from'] ?? null];
    case 'candidatures':
      $e = lire('emploisCustom', $d['emploiId'] ?? '');
      return [$d['userId'] ?? null, $e['entrepriseUserId'] ?? ($d['entrepriseUserId'] ?? null)];
    case 'inscriptionsFormation':
      $f = lire('formations', $d['formationId'] ?? '');
      return [$d['userId'] ?? null, $f['formateurUserId'] ?? ($d['formateurUserId'] ?? null)];
    case 'favoris': case 'favorisEmplois': case 'blocages': return [$id];
    case 'artisanPatch':
      $a = lire('artisansCustom', $id);
      return $a ? proprietaires('artisansCustom', $id, $a) : [];
    default: return [];
  }
}
function concerne($col, $id, $d, $m) { return $m && in_array($m['uid'], array_filter(proprietaires($col, $id, $d)), true); }

function peutLire($col, $id, $d, $m) {
  if ($m && $m['admin']) return true;
  if ($col === 'signalements') return $m && eq($d['userId'] ?? null, $m['uid']);
  if (in_array($col, PUBLIQUES, true)) return true;
  return concerne($col, $id, $d, $m);
}
// Champs privés d'un utilisateur, retirés pour les autres
function versionVisible($col, $id, $d, $m) {
  if ($col !== 'users' || !$d) return $d;
  unset($d['mdpHash'], $d['mdpSel']);
  if ($m && ($m['admin'] || $m['uid'] === $id)) return $d;
  unset($d['verifications'], $d['email'], $d['preferences'], $d['identite'], $d['adresse'], $d['dateNaissance'], $d['pieceIdentite'], $d['googleSub']);
  if (!in_array($d['role'] ?? '', ['artisan', 'entreprise', 'formateur'], true)) unset($d['telephone']);
  return $d;
}

// ---------- Vérification et paiements (contrôlés par le serveur) ----------
function dossierExistant($nom) {
  foreach ([dirname(__DIR__, 2) . '/' . $nom, __DIR__ . '/donnees/' . $nom] as $d) if (is_dir($d)) return $d;
  return null;
}
function verificationApprouvee($u, $cle) {
  $v = $u['verifications'][$cle] ?? null;
  if (!$v || !preg_match('/^[a-f0-9]{20}$/', (string) ($v['id'] ?? ''))) return false;
  $d = dossierExistant('mokeework-verifications') ?: dossierExistant('verifications');
  if (!$d) return false;
  $f = $d . '/demandes/' . $v['id'] . '/demande.json';
  if (!is_readable($f)) return false;
  $j = json_decode((string) file_get_contents($f), true);
  return is_array($j) && ($j['statut'] ?? '') === 'approuvee' && hash_equals((string) ($j['jeton'] ?? ''), hash('sha256', (string) ($v['jeton'] ?? '')));
}
// Statut réel des demandes de vérification (jamais celui envoyé par le téléphone)
function corrigerVerifications($vs) {
  if (!is_array($vs)) return $vs;
  $d = dossierExistant('mokeework-verifications') ?: dossierExistant('verifications');
  foreach ($vs as $k => $v) {
    $statut = 'en_attente'; $msg = '';
    if ($d && preg_match('/^[a-f0-9]{20}$/', (string) ($v['id'] ?? '')) && is_readable($d . '/demandes/' . $v['id'] . '/demande.json')) {
      $j = json_decode((string) file_get_contents($d . '/demandes/' . $v['id'] . '/demande.json'), true);
      if (is_array($j) && hash_equals((string) ($j['jeton'] ?? ''), hash('sha256', (string) ($v['jeton'] ?? '')))) { $statut = $j['statut']; $msg = $j['message'] ?? ''; }
      else $statut = 'invalide';
    }
    $vs[$k]['statut'] = $statut; $vs[$k]['message'] = $msg;
  }
  return $vs;
}
function dispense($m) {
  if (!$m) return false;
  if ($m['admin'] || $m['test']) return true;
  return false;
}
function cleVerif($objet, $refId, $u) {
  if ($objet === 'metier') return 'artisan';
  if ($objet === 'formation') return 'formation';
  if ($objet === 'offre') { $e = lire('emploisCustom', $refId); return 'entreprise:' . (($e['entrepriseId'] ?? '') ?: 'principale'); }
  return null;
}
function sessionMokeePay($id) {
  $d = dossierExistant('mokeepay-donnees') ?: (is_readable(__DIR__ . '/donnees/sessions.json') ? __DIR__ . '/donnees' : null);
  if (!$d || !is_readable($d . '/sessions.json')) return null;
  $j = json_decode((string) file_get_contents($d . '/sessions.json'), true);
  return is_array($j) ? ($j[$id] ?? null) : null;
}
// MokeeWork devient payant seulement quand MokeePay a annoncé son passage en mode réel (notification signée « mode.live »)
function modePayant() {
  static $p = null;
  if ($p !== null) return $p;
  foreach ([dirname(__DIR__, 2) . '/mokeepay-donnees/mode.json', __DIR__ . '/donnees/mode.json'] as $f) {
    if (is_readable($f)) { $j = json_decode((string) file_get_contents($f), true); return $p = (($j['mode'] ?? '') === 'live'); }
  }
  return $p = false;
}
// Lancement (MokeePay en test) : le serveur met lui-même en ligne les publications « en attente de paiement »
// des comptes vérifiés, sans attendre que la personne rouvre MokeeWork (au plus une fois toutes les 2 minutes)
function publierEnAttenteLancement($force = false) {
  if (modePayant()) return 0;
  $marque = dossierPrive('mokeework-base') . '/dernier-lancement.txt';
  if (!$force && is_readable($marque) && (int) file_get_contents($marque) > time() - 120) return 0;
  @file_put_contents($marque, (string) time());
  $enLigne = ['artisansCustom' => 'validee', 'emploisCustom' => 'publiee', 'formations' => 'publiee', 'produits' => 'publiee'];
  $st = base()->query("SELECT col, id, data, proprio FROM enreg WHERE col IN ('artisansCustom','emploisCustom','formations','produits') AND json_extract(data, '$.statut') = 'attente_paiement'");
  $n = 0;
  foreach ($st->fetchAll() as $r) {
    $d = json_decode($r['data'], true);
    if (!is_array($d)) continue;
    $uid = explode(',', (string) $r['proprio'])[0] ?: (proprietaires($r['col'], $r['id'], $d)[0] ?? '');
    $u = $uid ? lire('users', $uid) : null;
    if (!$u) continue;
    $cleV = $r['col'] === 'artisansCustom' ? 'artisan' : ($r['col'] === 'formations' ? 'formation' : 'entreprise:' . (($d['entrepriseId'] ?? '') ?: 'principale'));
    if (!verificationApprouvee($u, $cleV) && !verificationApprouvee($u, preg_replace('/:.*/', ':principale', $cleV))) continue;
    $d['statut'] = $enLigne[$r['col']];
    $d['publieLe'] = $d['publieLe'] ?? (int) (microtime(true) * 1000);
    if (in_array($r['col'], ['emploisCustom', 'produits'], true) && empty($d['expireLe'])) $d['expireLe'] = (int) (microtime(true) * 1000) + 30 * 86400000;
    $d['publieGratuitLancement'] = true;
    $db = base();
    $db->beginTransaction();
    ecrireEnreg($r['col'], $r['id'], $d, $r['proprio'], $uid);
    $db->commit();
    $n++;
  }
  return $n;
}
// Réponse automatique au nom de l'artisan / de l'entreprise / du centre quand il n'a pas encore répondu
function reponseAuto($msgId) {
  $msg = lire('messages', $msgId);
  if (!$msg || !empty($msg['auto'])) return;
  $c = lire('conversations', $msg['convId'] ?? '');
  if (!$c || !eq($msg['from'] ?? null, $c['clientId'] ?? null) || empty($c['artisanUserId'])) return;
  $now = (int) (microtime(true) * 1000);
  if ($now - (int) ($msg['at'] ?? 0) > 300000) return;
  $st = base()->prepare("SELECT data FROM enreg WHERE col = 'messages' AND json_extract(data, '$.convId') = ? AND data IS NOT NULL");
  $st->execute([$c['id'] ?? $msg['convId']]);
  $dernierPro = 0; $autos = []; 
  foreach ($st->fetchAll() as $r) {
    $x = json_decode($r['data'], true);
    if (!is_array($x) || !eq($x['from'] ?? null, $c['artisanUserId'])) continue;
    if (!empty($x['auto'])) $autos[] = (int) ($x['at'] ?? 0); else $dernierPro = max($dernierPro, (int) ($x['at'] ?? 0));
  }
  // Le professionnel a répondu lui-même il y a moins de 30 min : pas de réponse automatique
  if ($now - $dernierPro < 30 * 60000) return;
  $recents = array_filter($autos, fn($t) => $t > $dernierPro);
  if ($recents && $now - max($recents) < 15 * 60000) return;
  if (count(array_filter($autos, fn($t) => $t > $now - 86400000)) >= 3) return;
  $client = trim(explode(' ', (string) ($c['clientNom'] ?? ''))[0]);
  $pro = (string) ($c['artisanNom'] ?? '');
  $sujet = (string) ($c['sujet'] ?? '');
  $genre = $c['genre'] ?? 'artisan';
  $bonjour = 'Bonjour' . ($client ? ' ' . $client : '');
  if (!$recents) {
    $texte = [
      'artisan' => "$bonjour, merci pour votre message ! Ici " . ($pro ?: 'l’artisan') . ". Votre demande est bien reçue, je vous réponds dès que possible. Pour préparer votre devis, précisez-moi le travail à faire, votre commune ou quartier et le moment qui vous arrange. Vous pouvez aussi me joindre sur WhatsApp avec le bouton du profil.",
      'entreprise' => "$bonjour, merci d’avoir contacté " . ($pro ?: 'notre entreprise') . " sur MokeeWork. Votre message est bien reçu et notre équipe vous répond très vite. Dites-nous le produit ou le service souhaité" . ($sujet ? " ($sujet)" : '') . ", la quantité et votre commune. Pour aller plus vite, écrivez-nous sur WhatsApp avec le bouton de l’annonce.",
      'formation' => "$bonjour, merci pour votre intérêt" . ($sujet ? " pour la formation « $sujet »" : '') . ". Votre message est bien reçu, " . ($pro ?: 'le centre') . " vous répond dès que possible avec les dates, le programme et les conditions d’inscription. Vous pouvez déjà vous inscrire depuis la page de la formation.",
    ][$genre] ?? null;
  } else {
    $texte = "Merci" . ($client ? " $client" : '') . ", votre message est bien noté. " . ($pro ?: 'Votre interlocuteur') . " n’est pas disponible pour le moment et vous répondra dès son retour. En attendant, vous pouvez appeler ou écrire sur WhatsApp depuis " . ($genre === 'artisan' ? 'le profil' : ($genre === 'formation' ? 'la page de la formation' : 'l’annonce')) . ".";
  }
  if (!$texte) return;
  $id = 'm_auto_' . bin2hex(random_bytes(6));
  $d = ['id' => $id, 'convId' => $msg['convId'], 'from' => $c['artisanUserId'], 'texte' => $texte, 'photo' => null, 'at' => $now + 1, 'vu' => false, 'auto' => true];
  $db = base();
  $db->beginTransaction();
  ecrireEnreg('messages', $id, $d, implode(',', array_filter(proprietaires('messages', $id, $d))), $c['artisanUserId']);
  $c['updatedAt'] = $now + 1;
  ecrireEnreg('conversations', $c['id'] ?? $msg['convId'], $c, implode(',', array_filter(proprietaires('conversations', $c['id'] ?? $msg['convId'], $c))), $c['artisanUserId']);
  $db->commit();
}
// ---------- « Contacter » : le client écrit à la Direction MokeeWork, qui transmet au professionnel ----------
const UID_DIRECTION = 'mokeework';
function proDeLaPublication($type, $id) {
  if ($type === 'artisan') {
    if (str_starts_with($id, 'r_')) {
      $d = dossierExistant('mokeework-verifications') ?: dossierExistant('verifications');
      $p = $d && is_readable($d . '/publics.json') ? json_decode((string) file_get_contents($d . '/publics.json'), true) : [];
      foreach (($p['profils'] ?? []) as $x) if (($x['id'] ?? '') === $id) return ['uid' => $x['userId'] ?? '', 'nom' => $x['nom'] ?? '', 'titre' => $x['metier'] ?? 'Artisan', 'tel' => $x['telephone'] ?? ''];
      return null;
    }
    $a = lire('artisansCustom', $id);
    if (!$a || !empty($a['demo'])) return null;
    $uid = proprietaires('artisansCustom', $id, $a)[0] ?? '';
    return ['uid' => $uid, 'nom' => $a['nom'] ?? '', 'titre' => $a['metier'] ?? 'Artisan', 'tel' => $a['telephone'] ?? ''];
  }
  if ($type === 'produit') {
    $p = lire('produits', $id);
    return $p ? ['uid' => $p['entrepriseUserId'] ?? '', 'nom' => $p['entrepriseNom'] ?? '', 'titre' => $p['titre'] ?? '', 'tel' => $p['whatsapp'] ?? ''] : null;
  }
  if ($type === 'offre') {
    $e = lire('emploisCustom', $id);
    return $e ? ['uid' => $e['entrepriseUserId'] ?? '', 'nom' => $e['entreprise'] ?? '', 'titre' => $e['titre'] ?? '', 'tel' => $e['telephone'] ?? ''] : null;
  }
  if ($type === 'formation') {
    $f = lire('formations', $id);
    return $f && empty($f['demo']) ? ['uid' => $f['formateurUserId'] ?? '', 'nom' => $f['organisme'] ?? '', 'titre' => $f['titre'] ?? '', 'tel' => $f['telephone'] ?? ''] : null;
  }
  return null;
}
function messagePourLePro($pro, $type, $c) {
  $genre = ['artisan' => 'votre profil', 'produit' => 'votre annonce', 'offre' => 'votre offre', 'formation' => 'votre formation'][$type] ?? 'votre publication';
  $l = [];
  $l[] = 'Bonjour ' . ($pro['nom'] ?: '') . ',';
  $l[] = '';
  $l[] = 'La Direction MokeeWork vous met en contact avec un client intéressé par ' . $genre . ' « ' . $pro['titre'] . ' ».';
  $l[] = '';
  $l[] = 'Client : ' . $c['nom'];
  $l[] = 'Téléphone : ' . $c['tel'];
  if ($c['commune']) $l[] = 'Commune / quartier : ' . $c['commune'];
  $l[] = 'Besoin : ' . $c['besoin'];
  if ($c['date']) $l[] = 'Date souhaitée : ' . $c['date'];
  $l[] = '';
  $l[] = 'Êtes-vous disponible ? Nous vous mettons en contact avec ce client : appelez-le ou écrivez-lui directement pour convenir des détails du travail.';
  $l[] = '';
  $l[] = 'En cas de marché conclu, merci de prévoir 5 % du montant pour MokeeWork. En attendant que notre plateforme de paiement soit opérationnelle, nous vous prions de verser ces 5 % après chaque réalisation réussie au +243 83 550 32 35.';
  $l[] = 'Cette contribution nous permet de mettre en avant, de mettre à jour et de booster votre profil : c’est à l’avantage de tous les utilisateurs.';
  $l[] = '';
  $l[] = 'Travaillons dans la franchise et l’honnêteté : les résultats seront meilleurs.';
  $l[] = 'Merci pour votre collaboration.';
  $l[] = '';
  $l[] = 'La Direction MokeeWork';
  return implode("\n", $l);
}
function taux() { $p = lire('parametres', 'global'); return (float) (($p['tauxUSD'] ?? 0) ?: 2300); }
// Un paiement peut passer à « confirmé » : par l'admin, par MokeePay (SUCCESS, bon montant) ou en compte TEST
function confirmationValide($p, $m) {
  if ($m['admin']) return true;
  $u = lire('users', $m['uid']);
  $cle = cleVerif($p['objet'] ?? '', $p['refId'] ?? '', $u);
  if ($cle && !dispense($m) && !verificationApprouvee($u ?: [], $cle)) return 'Ton compte doit d’abord être vérifié par MokeeWork.';
  // 1re publication offerte : une seule fois par compte et par type, pour toujours
  if (($p['methode'] ?? '') === 'gratuit') {
    if (!in_array($p['objet'] ?? '', ['metier', 'offre', 'produit', 'formation'], true) || (float) ($p['montant'] ?? 1) != 0) return 'Publication gratuite impossible.';
    if (modePayant() && !$m['test'] && in_array($p['objet'], gratuitesDe($m['uid']), true)) return 'Ta publication gratuite a déjà été utilisée. Les suivantes sont payantes.';
    base()->prepare('INSERT OR IGNORE INTO gratuites (uid, objet, refId, at) VALUES (?, ?, ?, ?)')->execute([$m['uid'], $p['objet'], (string) ($p['refId'] ?? ''), time()]);
    // Le compte garde la trace (visible sur tous ses téléphones)
    $u2 = lire('users', $m['uid']);
    if ($u2) { $u2['gratuites'] = gratuitesDe($m['uid']); ecrireEnreg('users', $m['uid'], $u2, $m['uid'], $m['uid']); }
    return true;
  }
  if ($m['test']) return true;
  $s = sessionMokeePay((string) ($p['mokeepay']['session'] ?? ''));
  if (!$s || ($s['status'] ?? '') !== 'SUCCESS') return 'MokeePay n’a pas confirmé ce paiement.';
  if (($s['reference'] ?? '') !== 'MW-' . ($p['reference'] ?? '')) return 'Référence de paiement incorrecte.';
  $attendu = round(($p['devise'] ?? 'USD') === 'CDF' ? (float) $p['montant'] : (float) $p['montant'] * taux());
  if (abs((float) ($s['amount'] ?? 0) - $attendu) > max(1, $attendu * 0.02)) return 'Le montant reçu ne correspond pas.';
  if (!empty($s['test']) && empty($p['test']) && modePayant()) return 'Paiement TEST : il ne peut pas valider une vraie publication.';
  return true;
}
function gratuitesDe($uid) {
  $st = base()->prepare('SELECT objet FROM gratuites WHERE uid = ?');
  $st->execute([$uid]);
  return array_column($st->fetchAll(), 'objet');
}
function paiementConfirme($objet, $refId) {
  $st = base()->prepare("SELECT COUNT(*) FROM enreg WHERE col = 'paiements' AND json_extract(data, '$.objet') = ? AND json_extract(data, '$.refId') = ? AND json_extract(data, '$.statut') = 'confirme'");
  $st->execute([$objet, (string) $refId]);
  return (int) $st->fetchColumn() > 0;
}

// ---------- Règles d'écriture ----------
// Retourne la version à enregistrer, ou une chaîne (raison du refus)
function regle($col, $id, $ancien, $nouveau, $m) {
  if (!in_array($col, COLS, true)) return 'Collection inconnue.';
  if ($nouveau !== null && !empty($nouveau['demo'])) return 'Exemple : reste sur le téléphone.';
  if ($nouveau !== null && strlen(json_encode($nouveau)) > 2500000) return 'Trop lourd.';
  $admin = $m['admin'];
  $siens = fn($d) => concerne($col, $id, $d, $m);

  // Suppression
  if ($nouveau === null) {
    if (!$ancien) return true;
    if ($admin) return true;
    // Un compte ne se supprime qu'avec l'accord de l'administrateur
    if (in_array($col, ['users', 'paiements', 'parametres', 'signalements'], true)) return $col === 'users' ? 'La suppression du compte doit être approuvée par MokeeWork.' : 'Suppression non autorisée.';
    if (!$siens($ancien)) return 'Ce n’est pas à toi.';
    // Une publication déjà faite ne se supprime qu'avec l'accord de l'administrateur (brouillons : libre)
    if (in_array($col, ['emploisCustom', 'formations', 'produits', 'artisansCustom', 'entreprises'], true)) {
      $brouillon = in_array($ancien['statut'] ?? '', ['attente_paiement', 'brouillon', 'en_attente', 'attente_validation'], true) && empty($ancien['publieLe']);
      if (!$brouillon) return 'La suppression d’une publication doit être approuvée par MokeeWork. Tu peux la casser pour la cacher aux visiteurs.';
    }
    return true;
  }

  switch ($col) {
    case 'users':
      if (!$admin && $id !== $m['uid']) return 'Tu ne peux modifier que ton propre compte.';
      unset($nouveau['mdpHash'], $nouveau['mdpSel']);
      if (!$admin) {
        foreach (['banni', 'compteTest', 'demo'] as $k) { if ($ancien && array_key_exists($k, $ancien)) $nouveau[$k] = $ancien[$k]; else unset($nouveau[$k]); }
        if (($nouveau['role'] ?? '') === 'admin' && !$m['admin']) return 'Rôle refusé.';
        $c = compte($m['uid']);
        if ($c && $c['email']) $nouveau['email'] = $c['email'];
        if ($c && $c['test']) $nouveau['compteTest'] = true;
      }
      if (isset($nouveau['verifications'])) $nouveau['verifications'] = corrigerVerifications($nouveau['verifications']);
      // Gratuités déjà utilisées : décidées par le serveur uniquement
      $g = gratuitesDe($id);
      if ($g || isset($nouveau['gratuites'])) $nouveau['gratuites'] = (compte($id)['test'] ?? 0) ? ($nouveau['gratuites'] ?? []) : $g;
      return $nouveau;

    case 'parametres':
      return $admin ? $nouveau : 'Réservé à l’administrateur.';

    case 'stats':
      return $nouveau; // compteurs de vues (sans données personnelles)

    case 'emploiPatch':
      return $admin ? $nouveau : 'Réservé à l’administrateur.';

    case 'artisanPatch':
      if ($admin) return $nouveau;
      if (!concerne('artisansCustom', $id, lire('artisansCustom', $id), $m)) return 'Ce n’est pas ton profil.';
      // L'artisan ne change que sa disponibilité ; Premium seulement après un paiement confirmé
      $a = $ancien ?: [];
      foreach (['verifieAdmin', 'banni'] as $k) { if (array_key_exists($k, $a)) $nouveau[$k] = $a[$k]; else unset($nouveau[$k]); }
      if (($nouveau['premiumJusquau'] ?? 0) != ($a['premiumJusquau'] ?? 0) && !paiementConfirme('abonnement', $id) && !$m['test']) $nouveau['premiumJusquau'] = $a['premiumJusquau'] ?? null;
      return $nouveau;

    case 'favoris': case 'favorisEmplois': case 'blocages':
      return ($admin || $id === $m['uid']) ? $nouveau : 'Ce n’est pas à toi.';

    case 'notifications':
      // N'importe quel membre peut prévenir quelqu'un ; seul le destinataire la modifie ensuite
      if (!$ancien) return $nouveau;
      return ($admin || eq($ancien['userId'] ?? null, $m['uid'])) ? array_merge($ancien, ['lu' => !empty($nouveau['lu'])]) : 'Ce n’est pas à toi.';

    case 'signalements':
      if ($ancien && !$admin) return 'Réservé à l’administrateur.';
      if (!$ancien) $nouveau['userId'] = $m['uid'];
      return $nouveau;

    case 'paiements':
      if (!$admin && !eq($nouveau['userId'] ?? null, $m['uid'])) return 'Ce paiement n’est pas à toi.';
      if ($ancien && !$admin && !eq($ancien['userId'] ?? null, $m['uid'])) return 'Ce paiement n’est pas à toi.';
      if (!$admin) {
        // Montant, objet, référence : non modifiables après création
        if ($ancien) foreach (['montant', 'devise', 'objet', 'refId', 'reference', 'userId'] as $k) $nouveau[$k] = $ancien[$k] ?? null;
        $nouveau['test'] = $m['test'] ? true : (!empty($ancien['test']) || !empty($nouveau['mokeepay']['test']));
        $avant = $ancien['statut'] ?? 'en_attente';
        if ($avant === 'confirme' && ($nouveau['statut'] ?? '') !== 'confirme') return 'Un paiement confirmé ne peut pas être modifié.';
        // Un seul contrôle : confirmation (ou création directement dans un autre état que « en attente »)
        $statut = $nouveau['statut'] ?? 'en_attente';
        if ($statut !== $avant && $statut !== 'en_attente' && $statut !== 'refuse') {
          $ok = confirmationValide($nouveau, $m);
          if ($ok !== true) return $ok;
        }
        if ($statut === 'refuse' && $avant !== 'refuse' && !$admin) return 'Seul l’administrateur peut refuser un paiement.';
      }
      return $nouveau;

    case 'emploisCustom': case 'artisansCustom': case 'formations': case 'entreprises': case 'produits':
      if (!$admin) {
        if ($ancien && !$siens($ancien)) return 'Ce n’est pas à toi.';
        if (!$siens($nouveau)) return 'Propriétaire incorrect.';
        // Mise en ligne seulement après un paiement confirmé (ou compte TEST)
        $enLigne = ['emploisCustom' => ['publiee', 'pause', 'cloturee', 'expiree'], 'artisansCustom' => ['validee'], 'formations' => ['publiee', 'pause', 'terminee'], 'entreprises' => ['validee'], 'produits' => ['publiee', 'pause', 'expiree']][$col];
        $objet = ['emploisCustom' => 'offre', 'artisansCustom' => 'metier', 'formations' => 'formation', 'entreprises' => null, 'produits' => 'produit'][$col];
        $etaitEnLigne = $ancien && in_array($ancien['statut'] ?? '', $enLigne, true);
        // Lancement (MokeePay en test) : une publication restée « en attente de paiement » d'un compte vérifié passe en ligne d'elle-même
        if (!$m['test'] && !modePayant() && $col !== 'entreprises' && ($nouveau['statut'] ?? '') === 'attente_paiement' && !($ancien && ($ancien['statut'] ?? '') === 'cassee')) {
          $u0 = lire('users', $m['uid']) ?: [];
          $cleV = $col === 'artisansCustom' ? 'artisan' : ($col === 'formations' ? 'formation' : 'entreprise:' . (($nouveau['entrepriseId'] ?? '') ?: 'principale'));
          if ($col === 'produits') $cleV = 'entreprise:principale';
          if (verificationApprouvee($u0, $cleV) || verificationApprouvee($u0, preg_replace('/:.*/', ':principale', $cleV))) {
            $nouveau['statut'] = $enLigne[0];
            $nouveau['publieLe'] = $nouveau['publieLe'] ?? (int) (microtime(true) * 1000);
            if (in_array($col, ['emploisCustom', 'produits'], true) && empty($nouveau['expireLe'])) $nouveau['expireLe'] = (int) (microtime(true) * 1000) + 30 * 86400000;
            $nouveau['publieGratuitLancement'] = true;
          }
        }
        // Pendant le lancement (MokeePay en test) : publication gratuite et illimitée pour les comptes vérifiés
        if (in_array($nouveau['statut'] ?? '', $enLigne, true) && !$etaitEnLigne && !$m['test'] && !modePayant()) {
          $u0 = lire('users', $m['uid']) ?: [];
          $cleV = $col === 'artisansCustom' ? 'artisan' : ($col === 'formations' ? 'formation' : 'entreprise:' . (($nouveau['entrepriseId'] ?? '') ?: 'principale'));
          if ($col !== 'entreprises' && !verificationApprouvee($u0, $cleV) && !verificationApprouvee($u0, preg_replace('/:.*/', ':principale', $cleV))) return 'Ton compte doit d’abord être vérifié par MokeeWork.';
        } elseif (in_array($nouveau['statut'] ?? '', $enLigne, true) && !$etaitEnLigne && !$m['test']) {
          if ($col === 'entreprises') {
            // Entreprise validée par sa 1re offre payée
            $st = base()->prepare("SELECT data FROM enreg WHERE col = 'emploisCustom' AND json_extract(data, '$.entrepriseId') = ?");
            $st->execute([$id]);
            $ok = false;
            foreach ($st->fetchAll() as $r) { $e = json_decode($r['data'], true); if (paiementConfirme('offre', $e['id'] ?? '')) { $ok = true; break; } }
            if (!$ok) return 'L’entreprise est validée après sa première offre payée.';
          } elseif (!paiementConfirme($objet, $id)) {
            return 'Publication refusée : le paiement n’est pas confirmé.';
          }
        }
        if ($col === 'produits') { if ($ancien && array_key_exists('retireAdmin', $ancien)) $nouveau['retireAdmin'] = $ancien['retireAdmin']; else unset($nouveau['retireAdmin']); }
        // Publication cassée : plus jamais visible (seul l'administrateur peut la rétablir)
        if ($ancien && ($ancien['statut'] ?? '') === 'cassee' && ($nouveau['statut'] ?? '') !== 'cassee') return 'Une publication cassée ne peut plus être remise en ligne.';
        if ($col === 'artisansCustom') foreach (['verifieAdmin', 'banni'] as $k) { if ($ancien && array_key_exists($k, $ancien)) $nouveau[$k] = $ancien[$k]; else unset($nouveau[$k]); }
      }
      return $nouveau;

    case 'candidatures': case 'inscriptionsFormation':
      if ($admin) return $nouveau;
      if (!$ancien) return eq($nouveau['userId'] ?? null, $m['uid']) ? $nouveau : 'Tu ne peux postuler que pour toi.';
      return $siens($ancien) ? $nouveau : 'Ce n’est pas à toi.';

    case 'demandes':
      if ($admin) return $nouveau;
      if (!$ancien) return eq($nouveau['clientId'] ?? null, $m['uid']) ? $nouveau : 'Demande refusée.';
      return $siens($ancien) ? $nouveau : 'Ce n’est pas à toi.';

    case 'conversations':
      if ($admin) return $nouveau;
      if (!$ancien) return eq($nouveau['clientId'] ?? null, $m['uid']) || eq($nouveau['artisanUserId'] ?? null, $m['uid']) ? $nouveau : 'Conversation refusée.';
      return $siens($ancien) ? $nouveau : 'Ce n’est pas à toi.';

    case 'messages':
      if ($admin) return $nouveau;
      if (!$ancien) return (eq($nouveau['from'] ?? null, $m['uid']) && $siens($nouveau)) ? $nouveau : 'Message refusé.';
      if (!$siens($ancien)) return 'Ce n’est pas à toi.';
      return array_merge($ancien, ['vu' => !empty($nouveau['vu'])]);

    case 'avis':
      if ($admin) return $nouveau;
      if (!$ancien) {
        if (!eq($nouveau['userId'] ?? null, $m['uid'])) return 'Avis refusé.';
        $dem = lire('demandes', $nouveau['demandeId'] ?? '');
        if (!$dem || !eq($dem['clientId'] ?? null, $m['uid'])) return 'Tu peux noter uniquement après une commande.';
        return $nouveau;
      }
      return $siens($ancien) ? $nouveau : 'Ce n’est pas à toi.';

    case 'jaimes': case 'commentaires':
      // Chacun aime ou commente en son nom ; un commentaire court, sans lien
      if ($admin) return $nouveau;
      if ($ancien && !eq($ancien['userId'] ?? null, $m['uid'])) return 'Ce n’est pas à toi.';
      if (!eq($nouveau['userId'] ?? null, $m['uid'])) return 'Refusé.';
      if ($col === 'commentaires') {
        $t = trim((string) ($nouveau['texte'] ?? ''));
        if ($t === '' || mb_strlen($t) > 1000) return 'Commentaire vide ou trop long.';
        $nouveau['texte'] = strip_tags($t);
      }
      return $nouveau;

    case 'alertes': case 'devis':
      if ($admin) return $nouveau;
      if ($ancien && !$siens($ancien)) return 'Ce n’est pas à toi.';
      return eq($nouveau['userId'] ?? null, $m['uid']) ? $nouveau : 'Ce n’est pas à toi.';
  }
  return 'Non autorisé.';
}
// Ordre de traitement : le compte, puis les paiements, puis ce qui en dépend
function ordre($col) { $o = array_flip(['users', 'paiements', 'entreprises', 'emploisCustom', 'artisansCustom', 'formations', 'produits', 'artisanPatch']); return $o[$col] ?? 50; }

function sauvegardeAuto() {
  $dir = dossierPrive('mokeework-base');
  $jour = date('Y-m-d');
  $f = $dir . '/sauvegarde-' . $jour . '.sqlite';
  if (is_file($f)) return;
  try { base()->exec("VACUUM INTO " . base()->quote($f)); @chmod($f, 0600); } catch (Throwable $e) { @copy($dir . '/mokeework.sqlite', $f); }
  // On garde 14 jours
  $liste = glob($dir . '/sauvegarde-*.sqlite') ?: [];
  sort($liste);
  while (count($liste) > 14) @unlink(array_shift($liste));
}

function ecrireUn($x, $m) {
  $db = base();
  $col = (string) ($x['col'] ?? ''); $id = (string) ($x['id'] ?? '');
  if ($id === '' || strlen($id) > 120) return ['col' => $col, 'id' => $id, 'ok' => false, 'raison' => 'Identifiant invalide.', 'definitif' => true];
  $nouveau = array_key_exists('data', $x) ? $x['data'] : null;
  if ($nouveau !== null && !is_array($nouveau)) $nouveau = ['v' => $nouveau];
  $db->beginTransaction();
  try {
    $ancien = lire($col, $id);
    $r = regle($col, $id, $ancien, $nouveau, $m);
    if (is_string($r)) { $db->rollBack(); return ['col' => $col, 'id' => $id, 'ok' => false, 'raison' => $r, 'data' => $ancien && peutLire($col, $id, $ancien, $m) ? versionVisible($col, $id, $ancien, $m) : null]; }
    $final = $r === true ? null : $r;
    if ($final !== null && !in_array($col, ['favoris', 'favorisEmplois', 'blocages', 'artisanPatch', 'emploiPatch', 'parametres', 'stats'], true)) $final['id'] = $final['id'] ?? $id;
    if ($final === null && !$ancien) { $db->rollBack(); return ['col' => $col, 'id' => $id, 'ok' => true]; }
    if ($ancien !== null && $final !== null && json_encode($ancien) === json_encode($final)) { $db->rollBack(); return ['col' => $col, 'id' => $id, 'ok' => true]; }
    $pr = $final ? implode(',', array_filter(proprietaires($col, $id, $final))) : null;
    ecrireEnreg($col, $id, $final, $pr, $m['uid']);
    $db->commit();
    return ['col' => $col, 'id' => $id, 'ok' => true, 'data' => $final === null ? null : versionVisible($col, $id, $final, $m)];
  } catch (Throwable $e) { if ($db->inTransaction()) $db->rollBack(); return ['col' => $col, 'id' => $id, 'ok' => false, 'raison' => 'Erreur serveur.', 'definitif' => true]; }
}

$action = rtrim((string) ($_GET['action'] ?? ''), ". \t/");
$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($methode !== 'GET' && $methode !== 'POST') erreur('Méthode non autorisée.', 405);

try {
switch ($action) {
  case 'etat': {
    $db = base();
    repondre(['ok' => true, 'base' => 'SQLite ' . $db->query('select sqlite_version()')->fetchColumn(), 'enregistrements' => (int) $db->query('SELECT COUNT(*) FROM enreg WHERE data IS NOT NULL')->fetchColumn(),
      'comptes' => (int) $db->query('SELECT COUNT(*) FROM comptes')->fetchColumn(), 'php' => PHP_VERSION, 'payant' => modePayant(), 'prive' => !str_contains(dossierPrive('mokeework-base'), '/api/donnees')]);
  }

  // ===== Connexion =====
  case 'auth_google': {
    limiter('auth', 30, 900);
    $b = corps();
    $cred = (string) ($b['credential'] ?? '');
    if (!preg_match('/^[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+$/', $cred)) erreur('Jeton Google invalide.');
    $ch = curl_init('https://oauth2.googleapis.com/tokeninfo?id_token=' . rawurlencode($cred));
    curl_setopt_array($ch, [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 12]);
    $r = curl_exec($ch); $code = curl_getinfo($ch, CURLINFO_HTTP_CODE); curl_close($ch);
    $g = json_decode((string) $r, true);
    if ($code !== 200 || !is_array($g) || ($g['aud'] ?? '') !== GOOGLE_CLIENT_ID || !in_array($g['iss'] ?? '', ['accounts.google.com', 'https://accounts.google.com'], true)
      || (string) ($g['email_verified'] ?? '') !== 'true' || (int) ($g['exp'] ?? 0) < time()) erreur('Connexion Google refusée. Réessaie.', 401);
    $email = strtolower($g['email']);
    $st = base()->prepare('SELECT * FROM comptes WHERE google_sub = ? OR email = ?');
    $st->execute([$g['sub'], $email]);
    $c = $st->fetch();
    if ($c) {
      if ($c['banni']) erreur('Ce compte a été suspendu. Contacte contact@mokeework.com.', 403);
      if (!$c['google_sub']) base()->prepare('UPDATE comptes SET google_sub = ? WHERE uid = ?')->execute([$g['sub'], $c['uid']]);
      reponseSession($c);
    }
    $c = creerCompte($email, null, $g['sub'], $b['uidLocal'] ?? null);
    repondre(['jeton' => nouvelleSession($c['uid']), 'uid' => $c['uid'], 'email' => $email, 'admin' => (bool) $c['admin'], 'test' => false, 'nouveau' => true, 'existe' => (bool) lire('users', $c['uid']),
      'profil' => ['sub' => $g['sub'], 'email' => $email, 'nom' => $g['name'] ?? '', 'photo' => $g['picture'] ?? null]]);
  }
  case 'auth_creer': {
    limiter('auth_creer', 10, 3600);
    $b = corps();
    $email = strtolower(trim((string) ($b['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) erreur('Adresse e-mail invalide.');
    if (mb_strlen((string) ($b['mdp'] ?? '')) < 8) erreur('Le mot de passe doit avoir au moins 8 caractères.');
    if (in_array($email, ADMINS, true)) erreur('Cette adresse est réservée à l’administration de MokeeWork.');
    if (compteParEmail($email)) erreur('Un compte existe déjà avec cet e-mail. Connecte-toi.');
    $c = creerCompte($email, (string) $b['mdp'], null, $b['uidLocal'] ?? null);
    reponseSession($c, true);
  }
  case 'auth_mdp': {
    limiter('auth', 30, 900);
    $b = corps();
    $c = compteParEmail((string) ($b['email'] ?? ''));
    if (!$c) erreur('Aucun compte avec cet e-mail.', 404);
    if (!$c['mdp']) erreur('Ce compte utilise Google. Appuie sur « Continuer avec Google ».', 400);
    if (!password_verify((string) ($b['mdp'] ?? ''), $c['mdp'])) { usleep(300000); erreur('Mot de passe incorrect.', 401); }
    if ($c['banni']) erreur('Ce compte a été suspendu. Contacte contact@mokeework.com.', 403);
    reponseSession($c);
  }
  case 'auth_migrer': {
    // Compte créé sur un téléphone avant la base de données : on vérifie le mot de passe avec l'empreinte gardée par le téléphone
    limiter('auth', 30, 900);
    $b = corps();
    $email = strtolower(trim((string) ($b['email'] ?? '')));
    if (!filter_var($email, FILTER_VALIDATE_EMAIL) || in_array($email, ADMINS, true) || str_ends_with($email, '@demo.mokeework.com')) erreur('Migration impossible pour ce compte.', 400);
    if (compteParEmail($email)) erreur('Ce compte existe déjà. Connecte-toi normalement.', 409);
    $mdp = (string) ($b['mdp'] ?? '');
    if (!hash_equals((string) ($b['hash'] ?? ''), hash('sha256', ($b['sel'] ?? '') . ':' . $mdp))) erreur('Mot de passe incorrect.', 401);
    $c = creerCompte($email, $mdp, null, $b['uid'] ?? null);
    reponseSession($c, true);
  }
  case 'auth_mdp_changer': {
    $m = moi() ?: erreur('Connecte-toi.', 401);
    $b = corps();
    $c = compte($m['uid']);
    // Compte Google sans mot de passe : il peut en créer un
    if ($c['mdp'] && !password_verify((string) ($b['ancien'] ?? ''), $c['mdp'])) erreur('Ancien mot de passe incorrect.', 401);
    if (mb_strlen((string) ($b['nouveau'] ?? '')) < 8) erreur('Le nouveau mot de passe doit avoir au moins 8 caractères.');
    base()->prepare('UPDATE comptes SET mdp = ? WHERE uid = ?')->execute([password_hash((string) $b['nouveau'], PASSWORD_DEFAULT), $m['uid']]);
    repondre(['ok' => true]);
  }
  case 'admin_compte': {
    // L'administrateur active le mot de passe de contact@mokeework.com (ou d'un autre admin)
    $m = moi() ?: erreur('Connecte-toi.', 401);
    if (!$m['admin']) erreur('Réservé à l’administrateur.', 403);
    $b = corps();
    $email = strtolower(trim((string) ($b['email'] ?? '')));
    if (!in_array($email, ADMINS, true)) erreur('Adresse non autorisée.');
    if (mb_strlen((string) ($b['mdp'] ?? '')) < 8) erreur('8 caractères minimum.');
    $c = compteParEmail($email);
    if ($c) base()->prepare('UPDATE comptes SET mdp = ?, admin = 1 WHERE uid = ?')->execute([password_hash((string) $b['mdp'], PASSWORD_DEFAULT), $c['uid']]);
    else creerCompte($email, (string) $b['mdp'], null, $b['uid'] ?? null, true);
    repondre(['ok' => true]);
  }
  case 'admin_refus': {
    $m = moi() ?: erreur('Connecte-toi.', 401);
    if (!$m['admin']) erreur('Réservé à l’administrateur.', 403);
    $l = base()->query('SELECT r.n, r.uid, r.col, r.id, r.raison, r.at, c.email, (SELECT json_extract(data, \'$.statut\') FROM enreg e WHERE e.col = r.col AND e.id = r.id) AS statut_serveur, (r.data IS NOT NULL) AS a_donnees FROM refus r LEFT JOIN comptes c ON c.uid = r.uid ORDER BY r.n DESC LIMIT 300')->fetchAll();
    repondre(['refus' => $l]);
  }
  case 'contact_client': {
    if ($methode !== 'POST') erreur('Méthode non autorisée.', 405);
    limiter('contact', 12, 3600);
    $b = corps();
    $type = (string) ($b['type'] ?? ''); $id = (string) ($b['id'] ?? '');
    $txt = fn($k, $max) => mb_substr(trim(strip_tags((string) ($b[$k] ?? ''))), 0, $max);
    $c = ['nom' => $txt('nom', 80), 'tel' => preg_replace('/[^\d+ ]/', '', $txt('telephone', 30)), 'commune' => $txt('commune', 80), 'besoin' => $txt('besoin', 1500), 'date' => $txt('date', 40), 'message' => $txt('message', 2500)];
    if (mb_strlen($c['nom']) < 2 || strlen(preg_replace('/\D/', '', $c['tel'])) < 9 || mb_strlen($c['besoin']) < 5) erreur('Remplis ton nom, ton numéro et ton besoin.');
    $pro = proDeLaPublication($type, $id);
    if (!$pro || !$pro['uid']) erreur('Cette publication est momentanément indisponible.', 404);
    $m = moi();
    $now = (int) (microtime(true) * 1000);
    $texte = messagePourLePro($pro, $type, $c);
    $db = base();
    $db->prepare('INSERT INTO contacts (type, pub, titre, pro_uid, pro_nom, pro_tel, client_uid, nom, tel, commune, besoin, date_souhaitee, message, message_pro, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      ->execute([$type, $id, $pro['titre'], $pro['uid'], $pro['nom'], $pro['tel'], $m['uid'] ?? null, $c['nom'], $c['tel'], $c['commune'], $c['besoin'], $c['date'], $c['message'], $texte, time()]);
    // Message de la Direction dans la boîte Messages du professionnel (+ notification)
    $convId = 'c_mw_' . substr(hash('sha256', $pro['uid']), 0, 16);
    $conv = lire('conversations', $convId) ?: ['id' => $convId, 'genre' => 'direction', 'clientId' => UID_DIRECTION, 'clientNom' => 'Direction MokeeWork', 'artisanId' => null, 'artisanUserId' => $pro['uid'], 'artisanNom' => $pro['nom'], 'sujet' => 'Clients envoyés par MokeeWork'];
    $conv['updatedAt'] = $now;
    $mid = 'm_mw_' . bin2hex(random_bytes(6));
    $msg = ['id' => $mid, 'convId' => $convId, 'from' => UID_DIRECTION, 'texte' => $texte, 'photo' => null, 'at' => $now, 'vu' => false, 'direction' => true];
    $nid = 'n_mw_' . bin2hex(random_bytes(6));
    $notif = ['id' => $nid, 'userId' => $pro['uid'], 'type' => 'message', 'titre' => 'Nouveau client envoyé par MokeeWork', 'texte' => $c['nom'] . ' : ' . mb_substr($c['besoin'], 0, 80), 'lien' => '/messages/' . $convId, 'lu' => false, 'at' => $now];
    $db->beginTransaction();
    ecrireEnreg('conversations', $convId, $conv, $pro['uid'], UID_DIRECTION);
    ecrireEnreg('messages', $mid, $msg, $pro['uid'], UID_DIRECTION);
    ecrireEnreg('notifications', $nid, $notif, $pro['uid'], UID_DIRECTION);
    $db->commit();
    // E-mails : au professionnel (s'il a une adresse) et à la Direction
    $entetes = "From: MokeeWork <no-reply@mokeework.com>\r\nReply-To: contact@mokeework.com\r\nContent-Type: text/plain; charset=UTF-8";
    $cp = compte($pro['uid']);
    if ($cp && filter_var($cp['email'] ?? '', FILTER_VALIDATE_EMAIL)) @mail($cp['email'], '=?UTF-8?B?' . base64_encode('Nouveau client envoyé par MokeeWork') . '?=', $texte, $entetes);
    @mail('contact@mokeework.com', '=?UTF-8?B?' . base64_encode('Contact client – ' . $pro['titre'] . ' (' . $pro['nom'] . ')') . '?=', "Message du client :\n" . $c['message'] . "\n\n---\nMessage envoyé au professionnel :\n" . $texte, $entetes);
    repondre(['ok' => true]);
  }
  case 'admin_contacts': {
    $m = moi() ?: erreur('Connecte-toi.', 401);
    if (!$m['admin']) erreur('Réservé à l’administrateur.', 403);
    $b = corps();
    if (!empty($b['traite'])) base()->prepare('UPDATE contacts SET traite = 1 WHERE n = ?')->execute([(int) $b['traite']]);
    repondre(['contacts' => base()->query('SELECT * FROM contacts ORDER BY n DESC LIMIT 300')->fetchAll()]);
  }
  case 'admin_publications': {
    // Toutes les publications réelles enregistrées sur le serveur, avec leur statut et leur auteur
    $m = moi() ?: erreur('Connecte-toi.', 401);
    if (!$m['admin']) erreur('Réservé à l’administrateur.', 403);
    $l = base()->query("SELECT e.col, e.id, json_extract(e.data, '$.statut') AS statut, COALESCE(json_extract(e.data, '$.metier'), json_extract(e.data, '$.titre'), json_extract(e.data, '$.nom')) AS titre, COALESCE(json_extract(e.data, '$.nom'), json_extract(e.data, '$.entrepriseNom'), json_extract(e.data, '$.formateurNom')) AS auteur, e.proprio, c.email, e.maj FROM enreg e LEFT JOIN comptes c ON c.uid = e.proprio WHERE e.col IN ('artisansCustom','emploisCustom','produits','formations') AND e.data IS NOT NULL ORDER BY e.maj DESC LIMIT 500")->fetchAll();
    $comptes = base()->query("SELECT c.uid, c.email, (SELECT COUNT(*) FROM enreg e WHERE e.proprio = c.uid AND e.col IN ('artisansCustom','emploisCustom','produits','formations') AND e.data IS NOT NULL) AS publications, (SELECT MAX(s.vu) FROM sessions s WHERE s.uid = c.uid) AS derniere_session FROM comptes c ORDER BY c.cree DESC LIMIT 300")->fetchAll();
    repondre(['publications' => $l, 'comptes' => $comptes]);
  }
  case 'admin_publier': {
    // L'administrateur met en ligne une publication bloquée (artisan, offre, produit, formation)
    $m = moi() ?: erreur('Connecte-toi.', 401);
    if (!$m['admin']) erreur('Réservé à l’administrateur.', 403);
    $b = corps();
    $col = (string) ($b['col'] ?? ''); $id = (string) ($b['id'] ?? '');
    $statuts = ['artisansCustom' => 'validee', 'emploisCustom' => 'publiee', 'produits' => 'publiee', 'formations' => 'publiee'];
    if (!isset($statuts[$col])) erreur('Type de publication inconnu.');
    $d = lire($col, $id);
    if (!$d) {
      $st = base()->prepare('SELECT data FROM refus WHERE col = ? AND id = ? AND data IS NOT NULL ORDER BY n DESC LIMIT 1');
      $st->execute([$col, $id]);
      $d = json_decode((string) $st->fetchColumn(), true);
    }
    if (!is_array($d)) erreur('Publication introuvable : la personne doit rouvrir MokeeWork sur son téléphone.', 404);
    $d['id'] = $id; $d['statut'] = $statuts[$col]; $d['publieLe'] = $d['publieLe'] ?? (int) (microtime(true) * 1000);
    if (in_array($col, ['emploisCustom', 'produits'], true)) $d['expireLe'] = (int) (microtime(true) * 1000) + 30 * 86400000;
    $d['misEnLigneParAdmin'] = time();
    unset($d['demo']);
    $db = base();
    $db->beginTransaction();
    ecrireEnreg($col, $id, $d, implode(',', array_filter(proprietaires($col, $id, $d))), $m['uid']);
    $db->commit();
    repondre(['ok' => true, 'data' => $d]);
  }
  case 'admin_supprimer_compte': {
    // Suppression d'un compte approuvée par l'administrateur : il ne peut plus se connecter
    $m = moi() ?: erreur('Connecte-toi.', 401);
    if (!$m['admin']) erreur('Réservé à l’administrateur.', 403);
    $uid = (string) (corps()['uid'] ?? '');
    $c = compte($uid) ?: erreur('Compte introuvable.', 404);
    if ($c['admin'] || in_array($c['email'], ADMINS, true)) erreur('Un compte administrateur ne peut pas être supprimé ici.');
    $db = base();
    $db->prepare('DELETE FROM sessions WHERE uid = ?')->execute([$uid]);
    $db->prepare('DELETE FROM comptes WHERE uid = ?')->execute([$uid]);
    if (lire('users', $uid)) ecrireEnreg('users', $uid, null, null, $m['uid']);
    repondre(['ok' => true]);
  }
  case 'deconnexion': {
    $h = (string) ($_SERVER['HTTP_X_MW_SESSION'] ?? '');
    if (preg_match('/^[a-f0-9]{64}$/', $h)) base()->prepare('DELETE FROM sessions WHERE jeton = ?')->execute([hash('sha256', $h)]);
    repondre(['ok' => true]);
  }
  case 'moi': {
    $m = moi();
    repondre(['connecte' => (bool) $m, 'uid' => $m['uid'] ?? null, 'admin' => $m['admin'] ?? false]);
  }

  // ===== Synchronisation =====
  case 'lire': {
    try { publierEnAttenteLancement(); } catch (Throwable $e) { /* jamais bloquant */ }
    $m = moi();
    $depuis = max(0, (int) ($_GET['depuis'] ?? 0));
    $max = (int) base()->query('SELECT COALESCE(MAX(maj), 0) FROM enreg')->fetchColumn();
    $st = base()->prepare('SELECT col, id, data FROM enreg WHERE maj > ? ORDER BY maj LIMIT 5000');
    $st->execute([$depuis]);
    $out = []; $dernier = $depuis;
    $lignes = $st->fetchAll();
    foreach ($lignes as $r) {
      $d = $r['data'] === null ? null : json_decode($r['data'], true);
      if ($d === null) { $out[] = ['c' => $r['col'], 'i' => $r['id'], 'd' => null]; continue; }
      if (!peutLire($r['col'], $r['id'], $d, $m)) { if ($depuis > 0) $out[] = ['c' => $r['col'], 'i' => $r['id'], 'd' => null, 'cache' => true]; continue; }
      $out[] = ['c' => $r['col'], 'i' => $r['id'], 'd' => versionVisible($r['col'], $r['id'], $d, $m)];
    }
    // Curseur : dernière modification lue (ou le maximum si tout a été lu)
    $curseur = count($lignes) >= 5000 ? (int) base()->query('SELECT maj FROM enreg WHERE maj > ' . $depuis . ' ORDER BY maj LIMIT 1 OFFSET 4999')->fetchColumn() : $max;
    if (rand(1, 50) === 1) sauvegardeAuto();
    repondre(['enreg' => $out, 'curseur' => $curseur, 'suite' => count($lignes) >= 5000, 'uid' => $m['uid'] ?? null]);
  }
  case 'ecrire': {
    if ($methode !== 'POST') erreur('Méthode non autorisée.', 405);
    $m = moi() ?: erreur('Ta session a expiré. Reconnecte-toi.', 401);
    limiter('ecrire', 600, 600);
    $b = corps();
    $ch = is_array($b['changements'] ?? null) ? array_slice($b['changements'], 0, 300) : [];
    usort($ch, fn($a, $c) => ordre($a['col'] ?? '') <=> ordre($c['col'] ?? ''));
    $db = base();
    // Deux passages : un élément refusé au 1er passage (ex. paiement avant son annonce) est réessayé une fois
    $res = [];
    $aRefaire = $ch;
    for ($passe = 0; $passe < 2 && $aRefaire; $passe++) {
      $suivants = [];
      foreach ($aRefaire as $x) {
        $r1 = ecrireUn($x, $m);
        if (!$r1['ok'] && $passe === 0 && empty($r1['definitif'])) { $suivants[] = $x; continue; }
        unset($r1['definitif']);
        $res[] = $r1;
      }
      $aRefaire = $suivants;
    }
    foreach ($aRefaire as $x) { $r1 = ecrireUn($x, $m); unset($r1['definitif']); $res[] = $r1; }
    // Refus définitifs : gardés dans le journal de l'administrateur (sauf les exemples)
    $st = $db->prepare('INSERT INTO refus (uid, col, id, raison, data, at) VALUES (?, ?, ?, ?, ?, ?)');
    $donnees = [];
    foreach ($ch as $x) $donnees[($x['col'] ?? '') . '|' . ($x['id'] ?? '')] = $x['data'] ?? null;
    foreach ($res as $r1) {
      if ($r1['ok'] || str_starts_with((string) ($r1['raison'] ?? ''), 'Exemple')) continue;
      $d1 = $donnees[$r1['col'] . '|' . $r1['id']] ?? null;
      $st->execute([$m['uid'], $r1['col'], $r1['id'], $r1['raison'] ?? '', $d1 === null ? null : mb_substr(json_encode($d1, JSON_UNESCAPED_UNICODE), 0, 200000), time()]);
    }
    if (rand(1, 20) === 1) $db->exec('DELETE FROM refus WHERE n NOT IN (SELECT n FROM refus ORDER BY n DESC LIMIT 2000)');
    foreach ($res as $r1) if ($r1['ok'] && $r1['col'] === 'messages' && ($r1['data'] ?? null) && eq($r1['data']['from'] ?? null, $m['uid'])) { try { reponseAuto($r1['id']); } catch (Throwable $e) { /* jamais bloquant */ } }
    repondre(['resultats' => $res]);
  }

  // ===== Fichiers (photos, CV) =====
  case 'fichier_envoyer': {
    $m = moi() ?: erreur('Connecte-toi.', 401);
    limiter('fichier', 300, 3600);
    $cle = (string) ($_POST['cle'] ?? '');
    $genre = ($_POST['genre'] ?? '') === 'cv' ? 'cv' : 'image';
    if (!preg_match('/^[A-Za-z0-9_\-.:]{3,120}$/', $cle)) erreur('Clé invalide.');
    $f = $_FILES['fichier'] ?? null;
    if (!$f || $f['error'] !== UPLOAD_ERR_OK) erreur('Fichier manquant.');
    $mime = (new finfo(FILEINFO_MIME_TYPE))->file($f['tmp_name']);
    $video = in_array($mime, ['video/mp4', 'video/webm', 'video/quicktime', 'video/3gpp'], true);
    if ($f['size'] > ($video ? 30 : 8) * 1024 * 1024) erreur($video ? 'Vidéo trop lourde (30 Mo maximum).' : 'Fichier trop lourd (8 Mo maximum).');
    $ok = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'application/zip', 'text/plain', 'video/mp4', 'video/webm', 'video/quicktime', 'video/3gpp'];
    if (!in_array($mime, $ok, true)) erreur('Format non accepté.');
    $st = base()->prepare('SELECT proprio FROM fichiers WHERE cle = ?');
    $st->execute([$cle]);
    $p = $st->fetchColumn();
    if ($p && $p !== $m['uid'] && !$m['admin']) erreur('Ce fichier n’est pas à toi.', 403);
    $dir = dossierPrive('mokeework-base') . '/fichiers';
    if (!is_dir($dir)) @mkdir($dir, 0700, true);
    move_uploaded_file($f['tmp_name'], $dir . '/' . hash('sha256', $cle)) || erreur('Enregistrement impossible.', 500);
    base()->prepare('INSERT OR REPLACE INTO fichiers (cle, genre, mime, nom, taille, proprio, at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      ->execute([$cle, $genre, $mime, mb_substr((string) ($_POST['nom'] ?? $f['name']), 0, 120), (int) $f['size'], $m['uid'], time()]);
    repondre(['ok' => true]);
  }
  case 'fichier': {
    $cle = (string) ($_GET['cle'] ?? '');
    $st = base()->prepare('SELECT * FROM fichiers WHERE cle = ?');
    $st->execute([$cle]);
    $f = $st->fetch() ?: erreur('Fichier introuvable.', 404);
    if ($f['genre'] === 'cv') {
      // CV : le candidat, l'administrateur, ou l'entreprise qui a reçu sa candidature
      $m = moi() ?: erreur('Connecte-toi.', 401);
      $permis = $m['admin'] || $m['uid'] === $f['proprio'];
      if (!$permis) {
        $q = base()->prepare("SELECT id, data FROM enreg WHERE col = 'candidatures' AND json_extract(data, '$.userId') = ?");
        $q->execute([$f['proprio']]);
        foreach ($q->fetchAll() as $r) { if (concerne('candidatures', $r['id'], json_decode($r['data'], true), $m)) { $permis = true; break; } }
      }
      if (!$permis) erreur('Accès refusé.', 403);
    }
    $chemin = dossierPrive('mokeework-base') . '/fichiers/' . hash('sha256', $cle);
    if (!is_readable($chemin)) erreur('Fichier introuvable.', 404);
    header('Content-Type: ' . $f['mime']);
    header('Content-Length: ' . filesize($chemin));
    header('X-Nom-Fichier: ' . rawurlencode($f['nom']));
    header($f['genre'] === 'cv' ? 'Cache-Control: private, no-store' : 'Cache-Control: public, max-age=604800');
    readfile($chemin);
    exit;
  }
}
} catch (PDOException $e) {
  erreur('Base de données momentanément indisponible. Réessaie.', 503);
}
erreur('Action inconnue.', 404);
