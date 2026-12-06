<?php
/**
 * MokeeWork – réception des formulaires (candidature, artisan, entreprise, contact)
 * Envoie un e-mail à contact@mokeework.com avec les fichiers joints (CV, photo, pièce d'identité).
 * Hostinger : fonctionne avec la fonction mail() native. Crée d'abord la boîte
 * contact@mokeework.com dans hPanel > E-mails, sinon les messages peuvent être refusés.
 */

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');

const DESTINATAIRE = 'contact@mokeework.com';
const EXPEDITEUR   = 'no-reply@mokeework.com';
const TAILLE_MAX   = 5 * 1024 * 1024; // 5 Mo par fichier
const EXTENSIONS   = ['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png', 'webp', 'heic'];

function repondre($ok, $erreur = null, $code = 200) {
  http_response_code($code);
  echo json_encode($ok ? ['ok' => true] : ['ok' => false, 'error' => $erreur], JSON_UNESCAPED_UNICODE);
  exit;
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') repondre(false, 'Méthode non autorisée.', 405);

// Limite simple : 10 envois par heure et par adresse IP
$ip = $_SERVER['REMOTE_ADDR'] ?? 'inconnu';
$fichierLimite = sys_get_temp_dir() . '/mokeework_' . md5($ip);
$historique = array_filter(
  json_decode(@file_get_contents($fichierLimite) ?: '[]', true) ?: [],
  fn($t) => $t > time() - 3600
);
if (count($historique) >= 10) repondre(false, 'Trop de demandes. Réessaie dans une heure.', 429);
$historique[] = time();
@file_put_contents($fichierLimite, json_encode(array_values($historique)));

$types = [
  'candidature' => ['Nouvelle candidature', ['offre', 'nom', 'telephone', 'message']],
  'artisan'     => ['Nouveau profil artisan', ['reference', 'nom', 'metier', 'quartier', 'telephone', 'prix', 'description']],
  'entreprise'  => ['Nouvelle offre d\'emploi', ['reference', 'entreprise', 'poste', 'salaire', 'periode', 'type_contrat', 'domaine', 'quartier', 'telephone', 'email', 'description']],
  'contact'     => ['Message de contact', ['nom', 'email', 'telephone', 'sujet', 'message']],
];

$type = $_POST['type'] ?? '';
if (!isset($types[$type])) repondre(false, 'Formulaire inconnu.', 400);
[$sujet, $champs] = $types[$type];

$propre = fn($v) => trim(str_replace(["\r", "\0"], '', strip_tags((string)$v)));
$lignes = [];
foreach ($champs as $c) {
  $v = $propre($_POST[$c] ?? '');
  if (mb_strlen($v) > 5000) $v = mb_substr($v, 0, 5000) . '…';
  $lignes[] = str_pad(ucfirst(str_replace('_', ' ', $c)), 14) . ' : ' . $v;
}
if (empty($_POST['nom']) && empty($_POST['entreprise'])) repondre(false, 'Merci de remplir ton nom.', 422);

$replyTo = filter_var($_POST['email'] ?? '', FILTER_VALIDATE_EMAIL) ?: null;

// Fichiers joints
$pieces = [];
foreach (['cv', 'photo', 'piece_identite'] as $f) {
  if (empty($_FILES[$f]) || $_FILES[$f]['error'] === UPLOAD_ERR_NO_FILE) continue;
  $fic = $_FILES[$f];
  if ($fic['error'] !== UPLOAD_ERR_OK) repondre(false, 'Le fichier n\'a pas pu être envoyé. Réessaie.', 400);
  if ($fic['size'] > TAILLE_MAX) repondre(false, 'Fichier trop lourd : 5 Mo maximum.', 413);
  $ext = strtolower(pathinfo($fic['name'], PATHINFO_EXTENSION));
  if (!in_array($ext, EXTENSIONS, true)) repondre(false, 'Format de fichier non accepté (PDF, Word ou image).', 415);
  $pieces[] = [
    'nom' => $f . '_' . preg_replace('/[^A-Za-z0-9._-]/', '_', basename($fic['name'])),
    'data' => chunk_split(base64_encode(file_get_contents($fic['tmp_name']))),
  ];
}

// Construction de l'e-mail MIME
$frontiere = 'mw_' . bin2hex(random_bytes(8));
$corps  = "--$frontiere\r\nContent-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n";
$corps .= "$sujet – MokeeWork\r\n\r\n" . implode("\r\n", $lignes);
$corps .= "\r\n\r\nReçu le " . date('d/m/Y à H:i') . " – IP $ip\r\n";
foreach ($pieces as $p) {
  $corps .= "--$frontiere\r\nContent-Type: application/octet-stream; name=\"{$p['nom']}\"\r\n";
  $corps .= "Content-Transfer-Encoding: base64\r\nContent-Disposition: attachment; filename=\"{$p['nom']}\"\r\n\r\n{$p['data']}\r\n";
}
$corps .= "--$frontiere--";

$entetes  = "From: MokeeWork <" . EXPEDITEUR . ">\r\n";
if ($replyTo) $entetes .= "Reply-To: $replyTo\r\n";
$entetes .= "MIME-Version: 1.0\r\nContent-Type: multipart/mixed; boundary=\"$frontiere\"";

$objet = '=?UTF-8?B?' . base64_encode("[MokeeWork] $sujet" . (!empty($_POST['reference']) ? ' ' . $propre($_POST['reference']) : '')) . '?=';

if (!@mail(DESTINATAIRE, $objet, $corps, $entetes, '-f' . EXPEDITEUR)) {
  repondre(false, "L'envoi a échoué. Écris-nous directement à " . DESTINATAIRE . '.', 500);
}
repondre(true);
