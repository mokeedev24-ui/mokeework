# MokeeWork – mokeework.com

Trouve un artisan. Trouve un emploi. En RDC.
React 18 + Tailwind CSS + Vite. Fonctionne entièrement en statique, plus un petit script PHP pour les formulaires.

## Mettre en ligne sur Hostinger (5 minutes)

1. hPanel > **Gestionnaire de fichiers** > dossier `public_html` du domaine mokeework.com.
2. Envoie **le contenu** de `MokeeWork-Hostinger.zip` (index.html, assets/, api/, .htaccess, favicon.svg, robots.txt), puis clique sur « Extraire ».
   Vérifie que le fichier caché `.htaccess` est bien présent : c'est lui qui fait marcher les liens /artisans, /emplois, /artisan/3…
3. hPanel > **E-mails** : crée la boîte `contact@mokeework.com` (et si possible `no-reply@mokeework.com`).
   Les candidatures, profils et messages arrivent dans cette boîte avec le CV et les photos en pièces jointes.
4. hPanel > **Sécurité > SSL** : active le certificat gratuit (le site force le HTTPS).

## À modifier avant le lancement

| Fichier | Quoi |
|---|---|
| `src/config.js` | Numéro WhatsApp MokeeWork, numéros M-Pesa / Orange Money / Airtel Money, adresse, tarifs. Mettre `DEMO_MODE = false` quand les vraies données sont en ligne. |
| `src/data/artisans.js` | Les 12 artisans sont des **exemples** (numéros `24381000000X` fictifs, avis d'exemple). Remplace-les par les vrais profils vérifiés. |
| `src/data/emplois.js` | Les 12 offres viennent d'entreprises **fictives**. Remplace-les par les vraies offres payées. |
| `src/pages/Legal.jsx` | Les champs surlignés en jaune : RCCM, Id. Nat., numéro d'impôt, capital, nom du gérant. |
| `public/api/send.php` | Adresse de destination des formulaires si besoin. |

Après modification : `npm install` puis `npm run build`, et envoie le dossier `dist/` sur Hostinger.

## Brancher une vraie API plus tard

Les pages lisent `ARTISANS` et `EMPLOIS` depuis `src/data/`. Pour passer à une API, remplace ces imports par un `fetch('/api/artisans')` qui renvoie la même structure (voir les champs en haut de chaque fichier). La recherche et les filtres fonctionnent sur ces tableaux, sans rien changer d'autre.

## Développement

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # génère dist/
```

## Photos

Les photos viennent d'Unsplash (`images.unsplash.com`), identifiants dans `src/data/artisans.js` et `src/pages/Home.jsx`. Si une photo ne charge pas, le site affiche automatiquement un fond bleu nuit avec les initiales. Pour le lancement, l'idéal est d'utiliser les vraies photos des artisans (déposées via le formulaire /publier) et de les placer dans `public/photos/`.

---

## Version 2 – comptes, demandes, chat, paiements (ajouts)

### Où sont les données ?
Tout passe par **`src/services/api.js`** (actions) et **`src/services/db.js`** (stockage).
Aujourd'hui les données sont enregistrées **dans le navigateur de chaque visiteur** (localStorage) :
idéal pour tester et faire des démos, mais un client et un artisan sur deux téléphones différents
ne se voient pas encore. Pour le vrai lancement multi-utilisateurs, il faut un serveur (PHP/MySQL
sur Hostinger, ou Firebase/Supabase) : on remplace le corps de chaque fonction de `api.js`
par un `fetch()`, les pages ne changent pas.

### Ce qui doit être branché côté serveur avant le lancement public
| Fonction | Aujourd'hui | À brancher |
|---|---|---|
| Code OTP WhatsApp | code affiché à l'écran (démo) | API WhatsApp Business (Meta) ou SMS |
| Paiement Mobile Money | confirmation simulée en mode démo ; sinon validation manuelle dans /admin | API MokeePay / Orange Money / Airtel Money (callback) |
| Chat, demandes, avis, candidatures | stockés dans le navigateur | base de données serveur |
| Page /admin | code `ADMIN_PIN` dans `src/config.js` (protège l'écran seulement) | vraie authentification serveur |

### Pages ajoutées
`/connexion`, `/compte`, `/demande?artisan=ID`, `/demandes/:id`, `/messages`, `/messages/:id`,
`/favoris`, `/paiement`, `/paiements`, `/notifications`, `/securite`, `/admin` (cachée).

### Comptes de démonstration (mode démo)
- Client : 083 000 0001 (Annie Kabongo)
- Artisan : 081 000 0001 (Jean-Pierre, plombier) – 081 000 0003 (Patrick, électricien)
- Entreprise : 082 000 0001 … 082 000 0012 (une par entreprise des offres)
- Admin : /admin, code 2026 (à changer dans `src/config.js`)
Le code OTP s'affiche à l'écran tant que `DEMO_MODE = true`.

---

## Version 3 – vérification des candidats et engagement

- Tableau de bord entreprise > « Toutes les candidatures » > **Vérifier le candidat et son CV** ouvre la page `/candidature/:id`.
- Le CV s'ouvre **dans MokeeWork** (lecteur intégré, sans bouton de téléchargement) : PDF, Word (.docx) et photos.
  Les bibliothèques de lecture (pdf.js, mammoth) ne se chargent qu'à l'ouverture d'un CV.
- Parcours : En attente → **Retenir** (notification 1 au candidat : « retenu, on va t'appeler, attends la confirmation »)
  → appel / WhatsApp → **Engager** (contrat, durée, salaire, début, lieu, horaires, message)
  → notification 2 : « Félicitations, tu es engagé(e) ! » avec tous les détails.
- Les CV sont gardés dans le navigateur (IndexedDB, `src/services/fichiers.js`) et envoyés par e-mail via `api/send.php`.
  Avec le serveur, ils seront stockés en ligne et visibles seulement par l'entreprise de l'offre.
- `.htaccess` déclare le type des fichiers `.mjs` (nécessaire au lecteur PDF sur Hostinger).
- Démo : connecte-toi avec 082 000 0002 (Kin Market Express) pour voir 2 candidats d'exemple avec CV ;
  la candidate Merveille se connecte avec 084 000 0011 pour voir ses notifications.

---

## Version 4 – pré-site, espaces, menu ☰, Retour, USD

### Connexion Google (à faire une fois)
1. Va sur https://console.cloud.google.com → crée un projet « MokeeWork ».
2. « API et services » → « Écran de consentement OAuth » → Externe → nom MokeeWork, e-mail contact@mokeework.com.
3. « Identifiants » → « Créer des identifiants » → « ID client OAuth » → type « Application Web ».
4. « Origines JavaScript autorisées » : `https://mokeework.com` (et `https://www.mokeework.com`).
5. Copie l'ID client (…apps.googleusercontent.com) dans le fichier **`config.json`** à la racine du site sur Hostinger :
   `{ "googleClientId": "TON-ID.apps.googleusercontent.com" }` — pas besoin de reconstruire le site.
Tant que ce champ est vide, la connexion Google est simulée (démo).
Sécurité : quand le serveur sera branché, il devra vérifier le jeton Google côté serveur.

### Espaces
- `candidat` = Trouver un emploi (ne voit que les offres)
- `client` = Trouver un artisan (ne voit que les artisans)
- `artisan` / `entreprise` = Proposer mes services / Recruter (voient tout)
Changer d'espace : menu ☰ > « Changer d'espace » (même compte).

### Devise
- Menu ☰ > Devise d'affichage : CDF ou USD. Chaque montant garde sa devise d'origine ; la conversion utilise le taux réglé dans `/admin` > Réglages (par défaut `TAUX_USD_DEFAUT` dans `src/config.js`).
- Tarifs : 5 $ / mois (artisan) et 10 $ / offre, payables en USD ou en CDF au taux du jour.

---

## Version 5 – connexion e-mail + Google, couleurs marine

- Écran d'entrée : e-mail + mot de passe MokeeWork (créé par l'utilisateur), « Créer un compte », « Mot de passe oublié », puis « Continuer avec Google » (vraie fenêtre Google dès que `config.json` contient l'ID client).
- La connexion WhatsApp par code est retirée (WhatsApp sert seulement à contacter).
- Comptes d'exemple (mot de passe `Demo2026`) : annie@demo.mokeework.com (client), merveille@demo.mokeework.com (candidate),
  jeanpierre@demo.mokeework.com et patrick@demo.mokeework.com (artisans), kinmarket@demo.mokeework.com et congodigital@demo.mokeework.com (entreprises).
- Sécurité : les mots de passe sont gardés sous forme d'empreinte (SHA-256 + sel) dans le navigateur. Avec le serveur, utiliser bcrypt côté serveur et un vrai lien de réinitialisation par e-mail.
- Couleurs : bleu marine `#0B2545`, boutons bleu vif `#1D4ED8`, rouge réservé aux alertes et compteurs.

---

## Mise en ligne automatique : GitHub → Hostinger

1. **GitHub** : crée un dépôt (ex. `mokeework`) et envoie-y ce code (branche `main`).
   Le fichier `.github/workflows/deploy.yml` construit le site à chaque modification
   et publie le résultat sur la branche **`hostinger`**.
2. **Hostinger** (hPanel > Sites web > mokeework.com > Avancé > **Git**) :
   - Dépôt : `git@github.com:TON-COMPTE/mokeework.git` (ou l'adresse https si le dépôt est public)
   - Branche : **`hostinger`**
   - Dossier : laisser vide (= `public_html`, qui doit être vide la première fois)
   - Si le dépôt est privé : copie la **clé SSH** affichée par Hostinger dans GitHub > Settings > Deploy keys.
3. **Déploiement automatique** : active « Auto Deployment » dans hPanel, copie l'URL du webhook,
   puis colle-la dans GitHub > Settings > Webhooks > Add webhook (type application/json, événement « push »).
4. **Identifiant Google** : mets-le dans `public/config.json` du dépôt (pas directement sur Hostinger,
   sinon il serait écrasé à la mise en ligne suivante).

## Version 6
- Domaine **mokeework.com**, e-mail **contact@mokeework.com**.
- Accueil : titre en deux colonnes, description en Inter gras.
- Menu ☰ par espace + pages Aide, Paramètres du compte, Politique d'utilisation.
- Profil : progression, coordonnées, parcours et CV enregistré (candidats), profil public, communes, horaires, langues et services (artisans), infos et badge « Entreprise vérifiée » (entreprises).
- Réalisations des artisans : 3 à 8 photos (5 conseillées) dont une « au travail » obligatoire ; détection des photos floues et amélioration automatique (`src/lib/photoPro.js`) ; contrôle par l'admin.

## Paiement MokeePay (mokeepay.shop)

MokeeWork encaisse via l'API partenaire de MokeePay. Le pont est `public/api/mokeepay.php` (servi à `https://mokeework.com/api/mokeepay.php`).

1. Dans MokeePay (compte marchand) → **Développeurs** → créer une application :
   - Nom : `MokeeWork`
   - URL du webhook : `https://mokeework.com/api/mokeepay.php?action=webhook`
   - Noter la **clé API** (`mk_test_…`) et le **secret du webhook** (`whsec_…`) : ils ne s'affichent qu'une fois.
2. Sur Hostinger → Gestionnaire de fichiers → **à côté** du dossier `public_html` (pas dedans), créer `mokeepay-config.php` :
   ```php
   <?php return ['api_key' => 'mk_test_…', 'webhook_secret' => 'whsec_…'];
   ```
3. Vérifier : `https://mokeework.com/api/mokeepay.php?action=etat` doit répondre `{"configure":true,"webhook":true}`.

Ne jamais mettre ces clés dans GitHub. Tant que l'API MokeePay est en mode TEST, tous les paiements MokeePay sont des paiements TEST.

## Comptes TEST

Mot de passe commun : `MokeeTest2026` — test.client@, test.candidat@, test.entreprise@, test.artisan@, test.formateur@, test.apprenant@mokeework.com. Leurs paiements sont marqués TEST et ne comptent pas dans le chiffre d'affaires de l'administration.

## Vérification des comptes pro (anti-arnaque)

- Chaque **entreprise**, **artisan** et **centre de formation** remplit le formulaire `/verification` : identité, adresse, parcours, années d'expérience, carte d'électeur recto/verso, selfie avec la carte, CV (artisan), statuts/RCCM/Id. Nat./NIF (entreprise, centre) et au moins 2 photos. Un document manquant doit être expliqué.
- **Personne ne peut payer ni publier avant l'approbation** de l'administrateur (Administration > Vérifications).
- Les documents sont stockés par `public/api/verification.php` dans `mokeework-verifications/` **en dehors de public_html** (sinon `api/donnees/verifications`, interdit d'accès). Ils ne sont visibles qu'avec le code d'accès administrateur (créé au premier passage dans l'onglet).
- Code de vérification du téléphone : affiché à la personne, l'admin l'appelle ou le reçoit sur WhatsApp (numéro réglé dans l'onglet).
- Profils, offres et formations **approuvés** sont partagés pour tous les visiteurs, passent devant, et chacun retire un exemple (test) jusqu'à ce qu'il n'en reste plus.
- 3 signalements de visiteurs différents = élément caché jusqu'à la décision de l'admin.

## Base de données partagée (serveur)

- `public/api/donnees.php` : base **SQLite** gardée dans `mokeework-base/` **en dehors de public_html** (sinon `api/donnees/mokeework-base`, interdit d'accès). Rien à installer.
- Comptes vérifiés par le serveur : Google (signature du jeton contrôlée par Google), e-mail + mot de passe (bcrypt). Session de 60 jours.
- `src/services/sync.js` envoie chaque modification et récupère toutes les 12 s ce qui concerne l'utilisateur : comptes, artisans, offres, candidatures, demandes, messages, formations, inscriptions, notifications, paiements. Photos et CV sont copiés sur le serveur.
- Règles appliquées par le serveur : chacun ne lit que ce qui le concerne (téléphones, candidatures, messages privés) et ne modifie que ce qui lui appartient. Une publication n'est acceptée qu'après un paiement confirmé (MokeePay SUCCESS avec le bon montant, l'admin, ou un compte TEST) et un compte vérifié.
- Anciens comptes du téléphone : envoyés sur le serveur à la première reconnexion.
- Sauvegarde automatique quotidienne (14 jours) dans `mokeework-base/`.
- Contrôle : `https://mokeework.com/api/donnees.php?action=etat`.
