<?php
/**
 * MokeeWork – vérification des entreprises, artisans et centres de formation.
 *
 * Les documents (carte d'électeur, selfie, CV, statuts…) sont rangés dans un dossier
 * PRIVÉ, en dehors de public_html quand c'est possible. Personne ne peut les ouvrir
 * depuis Internet : seul l'administrateur, avec son code d'accès, les voit.
 *
 * Public :
 *   GET  ?action=etat                       → { admin_installe, whatsapp }
 *   POST ?action=soumettre (multipart)      → { id, jeton, code }
 *   GET  ?action=statut&id=…&jeton=…        → { statut, message, code, maj }
 *   GET  ?action=publics                    → profils approuvés, offres, formations, éléments masqués
 *   GET  ?action=photo&d=…&f=…              → photo publique (réalisations / locaux) d'un profil approuvé
 *   POST ?action=publier / retirer          → offre ou formation d'un compte approuvé (id + jeton)
 *   POST ?action=signaler                   → signalement (3 signalements = masqué en attendant l'admin)
 *   POST ?action=candidature                → transmet une candidature par e-mail à l'entreprise
 * Admin (en-tête X-MW-Admin: code) :
 *   admin_installer, admin_liste, admin_demande, admin_fichier, admin_decider,
 *   admin_signalements, admin_signalement, admin_reglages
 */
header('X-Content-Type-Options: nosniff');
header('Cache-Control: no-store');

const TAILLE_MAX = 8 * 1024 * 1024;
const DOCS = ['carte_recto', 'carte_verso', 'selfie', 'cv', 'statuts', 'rccm_doc', 'idnat_doc', 'nif_doc', 'diplome', 'agrement_doc'];
const NB_PHOTOS = 8;
const TYPES = ['artisan', 'entreprise', 'formation'];

function repondre($data, $code = 200) {
  http_response_code($code);
  header('Content-Type: application/json; charset=utf-8');
  echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
  exit;
}
function erreur($msg, $code = 400) { repondre(['error' => $msg], $code); }

// ---------- Dossier privé ----------
function dossier() {
  static $d = null;
  if ($d) return $d;
  $d = dirname(__DIR__, 2) . '/mokeework-verifications';
  if (!is_dir($d)) @mkdir($d, 0700, true);
  if (!is_dir($d) || !is_writable($d)) {
    $base = __DIR__ . '/donnees';
    if (!is_dir($base)) @mkdir($base, 0700, true);
    @file_put_contents($base . '/.htaccess', "Require all denied\nDeny from all\n");
    $d = $base . '/verifications';
    if (!is_dir($d)) @mkdir($d, 0700, true);
    @file_put_contents($d . '/.htaccess', "Require all denied\nDeny from all\n");
  }
  if (!is_dir($d) || !is_writable($d)) erreur('Stockage indisponible sur le serveur.', 500);
  return $d;
}
function lireJson($nom, $defaut = []) {
  $f = dossier() . '/' . $nom;
  if (!is_readable($f)) return $defaut;
  $j = json_decode((string) file_get_contents($f), true);
  return is_array($j) ? $j : $defaut;
}
// Modifie un fichier JSON sous verrou (deux envois en même temps ne s'écrasent pas)
function modifierJson($nom, callable $fn) {
  $f = dossier() . '/' . $nom;
  $h = fopen($f, 'c+');
  if (!$h) erreur('Écriture impossible.', 500);
  flock($h, LOCK_EX);
  $j = json_decode(stream_get_contents($h) ?: '[]', true);
  if (!is_array($j)) $j = [];
  $r = $fn($j);
  ftruncate($h, 0); rewind($h);
  fwrite($h, json_encode($j, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES));
  fflush($h); flock($h, LOCK_UN); fclose($h);
  @chmod($f, 0600);
  return $r;
}
function idValide($id) { return is_string($id) && preg_match('/^[a-f0-9]{20}$/', $id); }
function cheminDemande($id) { return dossier() . '/demandes/' . $id; }
function lireDemande($id) {
  if (!idValide($id)) return null;
  $f = cheminDemande($id) . '/demande.json';
  if (!is_readable($f)) return null;
  $j = json_decode((string) file_get_contents($f), true);
  return is_array($j) ? $j : null;
}
function ecrireDemande($d) {
  $dir = cheminDemande($d['id']);
  if (!is_dir($dir)) @mkdir($dir, 0700, true);
  file_put_contents($dir . '/demande.json', json_encode($d, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
  @chmod($dir . '/demande.json', 0600);
  // Résumé pour la liste de l'admin
  modifierJson('index.json', function (&$idx) use ($d) {
    $idx[$d['id']] = [
      'id' => $d['id'], 'type' => $d['type'], 'cle' => $d['cle'], 'statut' => $d['statut'], 'at' => $d['at'], 'maj' => $d['maj'],
      'nom' => $d['resume']['nom'] ?? '', 'titre' => $d['resume']['titre'] ?? '', 'telephone' => $d['resume']['telephone'] ?? '',
      'manquants' => $d['resume']['manquants'] ?? 0, 'email' => $d['compte']['email'] ?? '',
    ];
  });
}

function ipHash() { return substr(hash('sha256', ($_SERVER['REMOTE_ADDR'] ?? '') . '|mw'), 0, 24); }
// Limite le nombre d'actions par adresse IP
function limiter($cle, $max, $fenetre) {
  $ok = modifierJson('limites.json', function (&$l) use ($cle, $max, $fenetre) {
    $k = $cle . ':' . ipHash();
    $now = time();
    foreach ($l as $kk => $v) { $l[$kk] = array_values(array_filter($v, fn($t) => $t > $now - 86400)); if (!$l[$kk]) unset($l[$kk]); }
    $liste = array_values(array_filter($l[$k] ?? [], fn($t) => $t > $now - $fenetre));
    if (count($liste) >= $max) return false;
    $liste[] = $now; $l[$k] = $liste;
    return true;
  });
  if (!$ok) erreur('Trop de tentatives. Réessaie un peu plus tard.', 429);
}
function texte($v, $max = 2000) {
  if (is_array($v) || is_object($v)) return '';
  $v = trim(str_replace("\0", '', (string) $v));
  return mb_substr(strip_tags($v), 0, $max);
}
// Nettoie un objet reçu : uniquement du texte, des nombres, des booléens et des listes courtes
function nettoyer($v, $prof = 0) {
  if ($prof > 4) return null;
  if (is_array($v)) {
    $r = []; $i = 0;
    foreach ($v as $k => $x) { if (++$i > 80) break; $kk = is_int($k) ? $k : preg_replace('/[^A-Za-z0-9_]/', '', (string) $k); if ($kk === '') continue; $r[$kk] = nettoyer($x, $prof + 1); }
    return $r;
  }
  if (is_bool($v) || is_int($v) || is_float($v) || $v === null) return $v;
  return texte($v, 6000);
}
function corpsJson() {
  $j = json_decode((string) file_get_contents('php://input'), true);
  return is_array($j) ? $j : [];
}

// ---------- Réglages (code admin, numéro WhatsApp) ----------
function reglages() { return lireJson('reglages.json', []); }
function exigerAdmin() {
  $r = reglages();
  if (empty($r['admin_hash'])) erreur('Crée d’abord le code d’accès administrateur.', 403);
  $code = (string) ($_SERVER['HTTP_X_MW_ADMIN'] ?? '');
  // 10 essais ratés par quart d'heure au maximum
  $echecs = lireJson('echecs.json', []);
  $k = ipHash();
  $recents = array_filter($echecs[$k] ?? [], fn($t) => $t > time() - 900);
  if (count($recents) >= 10) erreur('Trop d’essais. Attends 15 minutes.', 429);
  if ($code === '' || !password_verify($code, $r['admin_hash'])) {
    modifierJson('echecs.json', function (&$e) use ($k) { $e[$k] = array_values(array_filter($e[$k] ?? [], fn($t) => $t > time() - 900)); $e[$k][] = time(); });
    usleep(400000);
    erreur('Code d’accès incorrect.', 401);
  }
}

// ---------- Fichiers ----------
function typeFichier($tmp) {
  $f = new finfo(FILEINFO_MIME_TYPE);
  return (string) $f->file($tmp);
}
const MIMES = [
  'image/jpeg' => 'jpg', 'image/png' => 'png', 'image/webp' => 'webp', 'application/pdf' => 'pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document' => 'docx', 'application/msword' => 'doc',
];
function rangerFichier($champ, $dir) {
  if (empty($_FILES[$champ]) || ($_FILES[$champ]['error'] ?? UPLOAD_ERR_NO_FILE) === UPLOAD_ERR_NO_FILE) return null;
  $f = $_FILES[$champ];
  if ($f['error'] !== UPLOAD_ERR_OK) erreur('Un fichier n’a pas pu être envoyé (' . $champ . ').');
  if ($f['size'] > TAILLE_MAX) erreur('Fichier trop lourd (8 Mo maximum) : ' . $champ . '.');
  $mime = typeFichier($f['tmp_name']);
  if ($mime === 'application/zip' && preg_match('/\.docx$/i', $f['name'] ?? '')) $mime = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
  if (!isset(MIMES[$mime])) erreur('Format non accepté pour ' . $champ . ' (photo JPG/PNG, PDF ou Word).');
  $estPhoto = str_starts_with($champ, 'photo_') || in_array($champ, ['carte_recto', 'carte_verso', 'selfie'], true);
  if ($estPhoto && !str_starts_with($mime, 'image/') && $mime !== 'application/pdf') erreur('Envoie une photo pour ' . $champ . '.');
  if (str_starts_with($champ, 'photo_') && !str_starts_with($mime, 'image/')) erreur('Les photos doivent être des images.');
  $nom = $champ . '.' . MIMES[$mime];
  if (!move_uploaded_file($f['tmp_name'], $dir . '/' . $nom)) erreur('Enregistrement du fichier impossible.', 500);
  @chmod($dir . '/' . $nom, 0600);
  return ['fichier' => $nom, 'mime' => $mime, 'taille' => (int) $f['size']];
}
function envoyerFichier($chemin, $mime, $telechargement = false) {
  if (!is_readable($chemin)) erreur('Fichier introuvable.', 404);
  header('Content-Type: ' . $mime);
  header('Content-Length: ' . filesize($chemin));
  header('Content-Disposition: ' . ($telechargement ? 'attachment' : 'inline') . '; filename="' . basename($chemin) . '"');
  readfile($chemin);
  exit;
}

// ---------- Profil public (jamais de pièce d'identité, de selfie ni de CV) ----------
function carteePublique($d) {
  $x = $d['donnees'];
  $id = $x['identite'] ?? []; $ad = $x['adresse'] ?? []; $pro = $x['pro'] ?? [];
  $photos = [];
  foreach ($d['photos'] ?? [] as $p) $photos[] = 'api/verification.php?action=photo&d=' . $d['id'] . '&f=' . rawurlencode($p['fichier']);
  $base = [
    'id' => 'r_' . $d['id'], 'demande' => $d['id'], 'type' => $d['type'], 'cle' => $d['cle'], 'approuveLe' => $d['maj'],
    'province' => $ad['province'] ?? '', 'ville' => $ad['ville'] ?? '', 'commune' => $ad['commune'] ?? '', 'quartier' => $ad['quartier'] ?? '',
    'experience' => (int) ($pro['experience'] ?? 0), 'telephone' => preg_replace('/\D/', '', (string) ($pro['telephonePublic'] ?? $id['telephone'] ?? '')),
    'photos' => $photos, 'userId' => $d['compte']['userId'] ?? '',
  ];
  if ($d['type'] === 'artisan') {
    return $base + [
      'nom' => trim(($id['prenom'] ?? '') . ' ' . ($id['nom'] ?? '')), 'prenom' => $id['prenom'] ?? '', 'metier' => $pro['metier'] ?? '',
      'specialites' => $pro['specialites'] ?? '', 'description' => $pro['presentation'] ?? '', 'langues' => $pro['langues'] ?? '',
    ];
  }
  return $base + [
    'nom' => $pro['raisonSociale'] ?? '', 'secteur' => $pro['secteur'] ?? ($pro['domaines'] ?? ''), 'description' => $pro['presentation'] ?? '',
    'taille' => $pro['employes'] ?? '', 'site' => $pro['site'] ?? '', 'adresse' => trim(($ad['avenue'] ?? '') . ', ' . ($ad['commune'] ?? ''), ', '),
  ];
}

$action = rtrim((string) ($_GET['action'] ?? ''), ". \t/");
$methode = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// ================= PUBLIC =================
if ($action === 'etat') {
  $r = reglages();
  repondre(['admin_installe' => !empty($r['admin_hash']), 'whatsapp' => $r['whatsapp'] ?? '']);
}

if ($action === 'soumettre') {
  if ($methode !== 'POST') erreur('Méthode non autorisée.', 405);
  limiter('soumettre', 8, 86400);
  $donnees = json_decode((string) ($_POST['donnees'] ?? ''), true);
  if (!is_array($donnees)) erreur('Formulaire incomplet.');
  $donnees = nettoyer($donnees);
  $type = $donnees['type'] ?? '';
  if (!in_array($type, TYPES, true)) erreur('Type de demande inconnu.');
  $cle = preg_replace('/[^A-Za-z0-9_:\-]/', '', (string) ($donnees['cle'] ?? $type));
  $idt = $donnees['identite'] ?? [];
  foreach (['nom' => 'ton nom', 'prenom' => 'ton prénom', 'telephone' => 'ton téléphone'] as $k => $lib) if (texte($idt[$k] ?? '') === '') erreur('Indique ' . $lib . '.');
  $tel = preg_replace('/\D/', '', (string) $idt['telephone']);
  if (strlen($tel) < 9 || strlen($tel) > 15) erreur('Numéro de téléphone invalide.');
  if (!isset($donnees['engagement']) || $donnees['engagement'] !== true) erreur('Coche la déclaration sur l’honneur.');

  $id = bin2hex(random_bytes(10));
  $jeton = bin2hex(random_bytes(24));
  $dir = cheminDemande($id);
  @mkdir($dir, 0700, true);
  $docs = []; $manquants = 0;
  $absents = is_array($donnees['absents'] ?? null) ? $donnees['absents'] : [];
  foreach (DOCS as $champ) {
    $r = rangerFichier($champ, $dir);
    if ($r) $docs[$champ] = $r;
    elseif (!empty($absents[$champ])) { $docs[$champ] = ['absent' => true, 'raison' => texte($absents[$champ], 2000)]; $manquants++; }
  }
  $photos = [];
  for ($i = 0; $i < NB_PHOTOS; $i++) { $r = rangerFichier('photo_' . $i, $dir); if ($r) $photos[] = $r; }
  // Pièces obligatoires : fournies, ou absence expliquée
  $oblig = ['carte_recto', 'carte_verso', 'selfie'];
  if ($type === 'artisan') $oblig[] = 'cv';
  if ($type !== 'artisan') array_push($oblig, 'statuts', 'rccm_doc', 'idnat_doc', 'nif_doc');
  foreach ($oblig as $o) {
    if (empty($docs[$o])) { array_map('unlink', glob($dir . '/*') ?: []); @rmdir($dir); erreur('Il manque un document (' . $o . ') : ajoute-le ou explique pourquoi tu ne l’as pas.'); }
    if (!empty($docs[$o]['absent']) && mb_strlen($docs[$o]['raison']) < 15) { array_map('unlink', glob($dir . '/*') ?: []); @rmdir($dir); erreur('Explique en quelques mots pourquoi tu n’as pas ce document (' . $o . ').'); }
  }
  if (count($photos) < 2 && empty($donnees['photosAbsentes'])) { array_map('unlink', glob($dir . '/*') ?: []); @rmdir($dir); erreur('Ajoute au moins 2 photos (lieu de travail, locaux ou réalisations).'); }

  $pro = $donnees['pro'] ?? [];
  $demande = [
    'id' => $id, 'type' => $type, 'cle' => $cle, 'statut' => 'en_attente', 'message' => '', 'at' => time(), 'maj' => time(),
    'jeton' => hash('sha256', $jeton), 'code' => (string) random_int(100000, 999999),
    'compte' => nettoyer($donnees['compte'] ?? []), 'donnees' => $donnees, 'documents' => $docs, 'photos' => $photos,
    'controle' => ['appel' => false, 'whatsapp' => false, 'note' => ''], 'ip' => ipHash(), 'precedente' => idValide($donnees['precedente'] ?? '') ? $donnees['precedente'] : null,
    'resume' => [
      'nom' => trim(texte($idt['prenom'] ?? '') . ' ' . texte($idt['nom'] ?? '') . ' ' . texte($idt['postnom'] ?? '')),
      'titre' => $type === 'artisan' ? texte($pro['metier'] ?? '') : texte($pro['raisonSociale'] ?? ''),
      'telephone' => $tel, 'manquants' => $manquants,
    ],
    'historique' => [['statut' => 'en_attente', 'at' => time()]],
  ];
  unset($demande['donnees']['absents']);
  ecrireDemande($demande);
  // L'ancienne demande (complément demandé) est remplacée
  if ($demande['precedente'] && ($old = lireDemande($demande['precedente'])) && ($old['compte']['userId'] ?? '') === ($demande['compte']['userId'] ?? '-')) {
    $old['statut'] = 'remplacee'; $old['maj'] = time(); ecrireDemande($old);
  }
  // Prévenir l'administrateur par e-mail (sans aucun document)
  @mail('contact@mokeework.com', '=?UTF-8?B?' . base64_encode('Nouvelle demande de vérification – ' . $demande['resume']['titre']) . '?=',
    "Une nouvelle demande de vérification attend ton approbation.\n\nType : $type\nNom : {$demande['resume']['nom']}\nTitre : {$demande['resume']['titre']}\n\nOuvre MokeeWork > Administration > Vérifications.",
    "From: MokeeWork <no-reply@mokeework.com>\r\nContent-Type: text/plain; charset=UTF-8");
  repondre(['id' => $id, 'jeton' => $jeton, 'code' => $demande['code']]);
}

if ($action === 'statut') {
  $d = lireDemande($_GET['id'] ?? '');
  if (!$d || !hash_equals($d['jeton'], hash('sha256', (string) ($_GET['jeton'] ?? '')))) erreur('Demande introuvable.', 404);
  repondre(['statut' => $d['statut'], 'message' => $d['message'] ?? '', 'code' => $d['code'], 'maj' => $d['maj'], 'type' => $d['type'], 'cle' => $d['cle']]);
}

if ($action === 'publics') {
  header('Cache-Control: public, max-age=60');
  $p = lireJson('publics.json', []);
  $s = lireJson('signalements.json', []);
  $masques = [];
  foreach ($s as $k => $v) if (!empty($v['masque'])) $masques[] = $k;
  repondre([
    'profils' => array_values($p['profils'] ?? []), 'offres' => array_values($p['offres'] ?? []),
    'formations' => array_values($p['formations'] ?? []), 'masques' => $masques,
  ]);
}

if ($action === 'photo') {
  $d = lireDemande($_GET['d'] ?? '');
  $f = (string) ($_GET['f'] ?? '');
  if (!$d || $d['statut'] !== 'approuvee') erreur('Photo introuvable.', 404);
  foreach ($d['photos'] ?? [] as $p) {
    if ($p['fichier'] === $f) { header('Cache-Control: public, max-age=86400'); envoyerFichier(cheminDemande($d['id']) . '/' . $p['fichier'], $p['mime']); }
  }
  erreur('Photo introuvable.', 404);
}

// Une offre ou une formation publiée par un compte APPROUVÉ devient visible pour tout le monde
function demandeAutorisee($b, $typeAttendu) {
  $d = lireDemande($b['demande'] ?? '');
  if (!$d || !hash_equals($d['jeton'], hash('sha256', (string) ($b['jeton'] ?? '')))) erreur('Compte non vérifié.', 403);
  if ($d['statut'] !== 'approuvee') erreur('Ton compte doit d’abord être approuvé.', 403);
  if ($d['type'] !== $typeAttendu) erreur('Ce compte ne peut pas publier cela.', 403);
  return $d;
}
if ($action === 'publier' || $action === 'retirer') {
  if ($methode !== 'POST') erreur('Méthode non autorisée.', 405);
  limiter('publier', 60, 3600);
  $b = corpsJson();
  $genre = ($b['genre'] ?? '') === 'formation' ? 'formation' : 'offre';
  $d = demandeAutorisee($b, $genre === 'formation' ? 'formation' : 'entreprise');
  $locId = preg_replace('/[^A-Za-z0-9_\-]/', '', (string) ($b['id'] ?? ''));
  if ($locId === '') erreur('Identifiant manquant.');
  $cle = 'r_' . substr($d['id'], 0, 8) . '_' . $locId;
  $champ = $genre === 'formation' ? 'formations' : 'offres';
  modifierJson('publics.json', function (&$p) use ($action, $champ, $cle, $b, $d) {
    if ($action === 'retirer') { unset($p[$champ][$cle]); return; }
    $mien = array_filter($p[$champ] ?? [], fn($x) => ($x['demande'] ?? '') === $d['id']);
    if (count($mien) >= 60 && !isset($p[$champ][$cle])) erreur('Trop d’éléments publiés.');
    $item = nettoyer($b['item'] ?? []);
    unset($item['candidats'], $item['email'], $item['proprietaireId']);
    $item['id'] = $cle; $item['demande'] = $d['id']; $item['reel'] = true; $item['verifie'] = true; $item['majServeur'] = time();
    $item['entrepriseReelle'] = 'r_' . $d['id'];
    $p[$champ][$cle] = $item;
  });
  repondre(['ok' => true, 'id' => $cle]);
}

if ($action === 'signaler') {
  if ($methode !== 'POST') erreur('Méthode non autorisée.', 405);
  limiter('signaler', 20, 86400);
  $b = corpsJson();
  $cible = preg_replace('/[^A-Za-z0-9_:\-]/', '', (string) ($b['cible'] ?? ''));
  if ($cible === '' || strlen($cible) > 80) erreur('Élément inconnu.');
  $ip = ipHash();
  $etat = modifierJson('signalements.json', function (&$s) use ($cible, $b, $ip) {
    $x = $s[$cible] ?? ['n' => 0, 'ips' => [], 'raisons' => [], 'masque' => false, 'retabli' => false, 'at' => time()];
    if (in_array($ip, $x['ips'], true)) return 'deja';
    $x['ips'][] = $ip; $x['n']++;
    $x['raisons'][] = ['raison' => texte($b['raison'] ?? '', 120), 'details' => texte($b['details'] ?? '', 800), 'titre' => texte($b['titre'] ?? '', 160), 'at' => time()];
    $x['raisons'] = array_slice($x['raisons'], -30);
    if ($x['n'] >= 3 && !$x['retabli']) $x['masque'] = true;
    $x['maj'] = time();
    $s[$cible] = $x;
    return $x['masque'] ? 'masque' : 'ok';
  });
  repondre(['ok' => true, 'etat' => $etat]);
}

if ($action === 'candidature') {
  if ($methode !== 'POST') erreur('Méthode non autorisée.', 405);
  limiter('candidature', 10, 3600);
  $b = corpsJson();
  $p = lireJson('publics.json', []);
  $genre = ($b['genre'] ?? '') === 'formation' ? 'formation' : 'offre';
  $o = $p[$genre === 'formation' ? 'formations' : 'offres'][(string) ($b['offre'] ?? '')] ?? null;
  if (!$o) erreur($genre === 'formation' ? 'Formation introuvable.' : 'Offre introuvable.', 404);
  $d = lireDemande($o['demande']);
  $dest = filter_var($d['donnees']['pro']['emailPro'] ?? ($d['compte']['email'] ?? ''), FILTER_VALIDATE_EMAIL);
  if (!$d || !$dest) erreur('Entreprise injoignable.', 404);
  $nom = texte($b['nom'] ?? '', 120); $tel = texte($b['telephone'] ?? '', 30); $mail = filter_var($b['email'] ?? '', FILTER_VALIDATE_EMAIL) ?: '';
  if ($nom === '' || $tel === '') erreur('Indique ton nom et ton téléphone.');
  $corps = ($genre === 'formation' ? "Nouvelle inscription reçue sur MokeeWork pour votre formation « " : "Nouvelle candidature reçue sur MokeeWork pour votre offre « ") . texte($o['titre'] ?? '', 160) . " ».\n\n"
    . "Nom : $nom\nTéléphone : $tel\nE-mail : $mail\n\nMessage :\n" . texte($b['message'] ?? '', 3000) . "\n\n"
    . "Répondez directement au candidat. MokeeWork rappelle qu'aucun argent ne doit être demandé à un candidat.";
  $entetes = "From: MokeeWork <no-reply@mokeework.com>\r\nContent-Type: text/plain; charset=UTF-8" . ($mail ? "\r\nReply-To: $mail" : '');
  @mail($dest, '=?UTF-8?B?' . base64_encode(($genre === 'formation' ? 'Inscription : ' : 'Candidature : ') . texte($o['titre'] ?? '', 120)) . '?=', $corps, $entetes);
  repondre(['ok' => true]);
}

// ================= ADMIN =================
if ($action === 'admin_installer') {
  if ($methode !== 'POST') erreur('Méthode non autorisée.', 405);
  limiter('admin_installer', 10, 3600);
  $b = corpsJson();
  $nouveau = (string) ($b['nouveau'] ?? '');
  if (mb_strlen($nouveau) < 8) erreur('Le code doit avoir au moins 8 caractères.');
  $r = reglages();
  if (!empty($r['admin_hash']) && !password_verify((string) ($b['ancien'] ?? ''), $r['admin_hash'])) { usleep(400000); erreur('Ancien code incorrect.', 403); }
  modifierJson('reglages.json', function (&$x) use ($nouveau) { $x['admin_hash'] = password_hash($nouveau, PASSWORD_DEFAULT); $x['admin_maj'] = time(); });
  repondre(['ok' => true]);
}

if (str_starts_with($action, 'admin_')) {
  exigerAdmin();

  if ($action === 'admin_liste') {
    $idx = array_values(lireJson('index.json', []));
    usort($idx, fn($a, $b) => $b['at'] <=> $a['at']);
    repondre(['demandes' => $idx]);
  }
  if ($action === 'admin_demande') {
    $d = lireDemande($_GET['id'] ?? '');
    if (!$d) erreur('Demande introuvable.', 404);
    unset($d['jeton']);
    repondre(['demande' => $d]);
  }
  if ($action === 'admin_fichier') {
    $d = lireDemande($_GET['id'] ?? '');
    $f = (string) ($_GET['f'] ?? '');
    if (!$d) erreur('Demande introuvable.', 404);
    $tous = array_merge(array_values(array_filter($d['documents'], fn($x) => !empty($x['fichier']))), $d['photos'] ?? []);
    foreach ($tous as $x) if ($x['fichier'] === $f) envoyerFichier(cheminDemande($d['id']) . '/' . $x['fichier'], $x['mime'], !empty($_GET['dl']));
    erreur('Fichier introuvable.', 404);
  }
  if ($action === 'admin_decider') {
    if ($methode !== 'POST') erreur('Méthode non autorisée.', 405);
    $b = corpsJson();
    $d = lireDemande($b['id'] ?? '');
    if (!$d) erreur('Demande introuvable.', 404);
    $decision = (string) ($b['decision'] ?? '');
    if (!in_array($decision, ['approuvee', 'refusee', 'complement', 'en_attente'], true)) erreur('Décision inconnue.');
    $d['statut'] = $decision;
    $d['message'] = texte($b['message'] ?? '', 1500);
    $d['controle'] = ['appel' => !empty($b['controle']['appel']), 'whatsapp' => !empty($b['controle']['whatsapp']), 'note' => texte($b['controle']['note'] ?? '', 1500)];
    $d['maj'] = time();
    $d['historique'][] = ['statut' => $decision, 'at' => time(), 'message' => $d['message']];
    ecrireDemande($d);
    // Profil public : ajouté à l'approbation, retiré sinon (avec ses offres et formations)
    modifierJson('publics.json', function (&$p) use ($d, $decision) {
      $cle = 'r_' . $d['id'];
      if ($decision === 'approuvee') { $p['profils'][$cle] = carteePublique($d); return; }
      unset($p['profils'][$cle]);
      foreach (['offres', 'formations'] as $c) foreach ($p[$c] ?? [] as $k => $x) if (($x['demande'] ?? '') === $d['id']) unset($p[$c][$k]);
    });
    // Prévenir la personne par e-mail
    $dest = filter_var($d['compte']['email'] ?? '', FILTER_VALIDATE_EMAIL);
    if ($dest && $decision !== 'en_attente') {
      $txt = ['approuvee' => "Bonne nouvelle : votre compte MokeeWork est vérifié. Vous pouvez maintenant publier.",
        'refusee' => "Votre demande de vérification MokeeWork n'a pas été acceptée.", 'complement' => "MokeeWork a besoin d'informations en plus pour vérifier votre compte."][$decision];
      @mail($dest, '=?UTF-8?B?' . base64_encode('MokeeWork – vérification de votre compte') . '?=', $txt . ($d['message'] ? "\n\nMessage de MokeeWork :\n" . $d['message'] : '') . "\n\nOuvrez MokeeWork pour voir les détails.",
        "From: MokeeWork <no-reply@mokeework.com>\r\nContent-Type: text/plain; charset=UTF-8");
    }
    repondre(['ok' => true, 'statut' => $decision]);
  }
  if ($action === 'admin_signalements') {
    $s = lireJson('signalements.json', []);
    $liste = [];
    foreach ($s as $k => $v) { unset($v['ips']); $v['cible'] = $k; $liste[] = $v; }
    usort($liste, fn($a, $b) => ($b['maj'] ?? 0) <=> ($a['maj'] ?? 0));
    repondre(['signalements' => $liste]);
  }
  if ($action === 'admin_signalement') {
    $b = corpsJson();
    $cible = preg_replace('/[^A-Za-z0-9_:\-]/', '', (string) ($b['cible'] ?? ''));
    $choix = (string) ($b['choix'] ?? '');
    modifierJson('signalements.json', function (&$s) use ($cible, $choix) {
      if (!isset($s[$cible])) return;
      if ($choix === 'retablir') { $s[$cible]['masque'] = false; $s[$cible]['retabli'] = true; }
      if ($choix === 'masquer') { $s[$cible]['masque'] = true; $s[$cible]['retabli'] = false; }
      if ($choix === 'effacer') unset($s[$cible]);
    });
    repondre(['ok' => true]);
  }
  if ($action === 'admin_reglages') {
    $b = corpsJson();
    $wa = preg_replace('/\D/', '', (string) ($b['whatsapp'] ?? ''));
    if ($wa !== '' && (strlen($wa) < 9 || strlen($wa) > 15)) erreur('Numéro WhatsApp invalide.');
    modifierJson('reglages.json', function (&$x) use ($wa) { $x['whatsapp'] = $wa; });
    repondre(['ok' => true, 'whatsapp' => $wa]);
  }
}

erreur('Action inconnue.', 404);
