# Sécurité

Référentiel : OWASP Top 10 (2021), complété par l'OWASP API Security Top 10
(2023) pour la consommation de ressources. Audit du 24 décembre 2026, sur le
code et sur l'application lancée (`run-app`).

## Méthode

- **Lecture du code** de chaque route : ce qu'elle vérifie avant d'agir, dans
  quel ordre, et ce qu'elle renvoie quand le lien est faux.
- **Lecture de chaque requête SQL** et de tout ce qui écrit du HTML.
- **Application lancée** : en-têtes d'une vraie page, cookie reçu en
  choisissant un prénom, formulaire envoyé depuis un autre site.
- **`npm audit`** : aucune vulnérabilité connue dans les dépendances.

## Conforme

- **Contrôle d'accès (A01).** Le secret du lien est le seul contrôle
  (décision 0001), et chaque route le vérifie. Chaque identifiant d'une adresse
  ou d'un formulaire (passage, membre, photo, note, autre nom) est cherché dans
  la pièce du lien : un identifiant d'une autre pièce donne « lien qui ne
  fonctionne pas ». Un lien faux le donne aussi, avant toute question de
  prénom. Seul l'auteur d'une note la change. Seul le lien du
  professeur supprime la pièce, après confirmation. Une requête GET ne
  change rien.
- **Secrets (A02, A07).** 128 bits tirés par `crypto.randomBytes` : ni
  devinables, ni attaquables par force brute. Liens de création, du professeur
  et personnels gardés sous forme d'empreinte SHA-256. Liens du professeur, de
  la troupe et personnels remplaçables, l'ancien cessant aussitôt de
  fonctionner. Un lien de création se retire ; les pièces qu'il a créées
  restent.
- **Cookie du membre.** `HttpOnly`, `SameSite=Lax`, et `Secure` dès que
  `PUBLIC_URL` est en HTTPS. Un formulaire envoyé depuis un autre site arrive
  donc sans lui, et il lui faudrait de toute façon le secret de l'adresse.
- **Injections (A03).** Toutes les requêtes SQL sont paramétrées ; le seul nom
  de colonne composé est choisi parmi deux constantes. Tout texte affiché est
  échappé. Le texte lu par le modèle est vérifié (`parsePage`), puis échappé
  comme le reste.
- **En-têtes (A05).** `Content-Security-Policy` stricte (aucun script en
  ligne, rien d'un autre site, pas d'affichage dans un cadre),
  `Referrer-Policy: no-referrer` (un lien ne fuit pas vers un autre site),
  `X-Content-Type-Options: nosniff`, `Cache-Control: no-store`,
  `X-Robots-Tag: noindex`, `Permissions-Policy` (la caméra pour les seules
  pages de l'application, ni micro ni position). Quand `PUBLIC_URL` est en
  HTTPS, `Strict-Transport-Security` pour un an : un navigateur qui l'a vu ne
  repasse jamais en HTTP. Les pages d'erreur ne montrent ni pile ni détail.
- **Composants (A06).** Une seule dépendance d'exécution, version figée par
  `package-lock.json`.
- **Journal (A09).** Les erreurs sont écrites sans l'adresse demandée : aucun
  secret dans le journal de l'application.
- **Requêtes sortantes (A10).** Le serveur n'appelle que l'API de Claude, à
  une adresse fixe : aucune adresse ne vient d'un utilisateur.
- **Photos.** Seul le format JPEG est accepté. Les métadonnées (lieu, date,
  téléphone) sont retirées avant l'enregistrement et avant l'envoi à Claude.
- **Clé d'API.** Elle reste sur le serveur.
- **QR codes des liens.** Le serveur les dessine dans la page : aucun service
  tiers ne voit un lien. L'onglet « Par message » est choisi d'abord : un
  QR code ne se montre que si on le demande, et ne se lit pas par-dessus
  l'épaule ni sur une photo de l'écran, ce qui compte pour le lien du
  professeur.
- **Tailles bornées.** Formulaires de 2 Mo au plus, photos de 3,75 Mo, et
  longueur maximale pour le titre, les prénoms, les notes et les corrections.
- **Coût borné (A04, API4).** Une pièce reçoit au plus 150 photos,
  remplacements et photos supprimées compris, et Claude
  lit au plus 300 photos en 24 heures pour toutes les pièces : 15 dollars
  par jour au plus (les dernières photos essayées ont coûté 5 cents
  chacune, en janvier 2027), même si un lien de création ou de professeur
  fuit. Supprimer une pièce ne rend
  aucune lecture : elles sont comptées hors de toute pièce.
- **Mises à jour en direct bornées (API4).** Au plus 100 pages suivent une
  pièce, et 1 000 tout le serveur : au-delà, une page ne suit plus la pièce
  et le dit. Une page fermée rend sa place, et remplacer un lien met fin aux
  flux ouverts avec l'ancien.

## Risques acceptés

- **Liens qui circulent.** Qui a un lien en a les droits : c'est le choix de
  la décision 0001. WhatsApp ouvre les liens pour en faire un aperçu, et les
  voit donc. Le remède est de remplacer le lien.
- **Prénom pris par un autre.** Qui a le lien de la troupe peut choisir un
  prénom que son membre n'a pas encore choisi (décision 0004). Le professeur
  donne alors un nouveau lien personnel au vrai membre.
- **Pièces sans nombre maximal.** Un lien de création crée des pièces tant
  qu'il n'est pas retiré. Le coût reste borné par les lectures, mais une pièce
  créée d'un fichier texte n'en demande aucune : un lien qui fuit peut remplir
  le disque, 2 Mo par envoi. Les liens se donnent un par un : le remède est de
  le retirer (`npm run creation-link-withdrawal`).
- **Mises à jour en direct d'une pièce bloquées.** Qui a le lien de la troupe
  peut prendre les 100 places de la pièce : les pages de la troupe et du
  professeur ne se mettent plus à jour, et le disent. Le remède est de
  remplacer le lien de la troupe, ce qui rend ces places.
- **Lien de la troupe lisible dans la base.** Le professeur doit pouvoir le
  recopier (décision 0001). Qui lit la base peut donc ouvrir les pièces.

## À corriger

Rien pour l'instant.

## Ce qui dépend de l'hébergement

L'application est servie en HTTPS à `https://tavolino.codecollectif.fr`, chez
Ikoula, derrière Caddy : le cookie du membre y porte donc `Secure`, et les
réponses `Strict-Transport-Security`. À vérifier quand le serveur ou son
réglage change :

- **HTTPS** partout, avec redirection depuis HTTP. Vérifié le 31 décembre
  2026 : une page demandée en HTTP renvoie vers HTTPS (308).
- **Aucun journal des visites.** Il contiendrait l'adresse demandée, donc les
  secrets des liens, et l'adresse IP. Le texte d'une erreur contient parfois
  cette dernière, par exemple quand un envoi de photo est interrompu : Caddy
  n'écrit donc rien des visites (`exclude http` dans son `Caddyfile`).
  Vérifié le 31 décembre 2026, avec des connexions interrompues.
- **Fichier de la base** lisible par le seul compte qui fait tourner
  l'application, sauvegardes comprises : il contient les liens de la troupe.
  Vérifié le 31 décembre 2026 ; il n'y a pas encore de sauvegarde.
- **Code en lecture seule** pour le compte qui fait tourner l'application,
  paquets compris : il ne peut pas changer ce qu'elle charge. Le service ne
  peut écrire que dans son dossier `data` (`ProtectSystem=strict`), mais la
  commande `tavolino`, lancée à la main sous ce compte, n'a pas cette
  protection. Le code est à root ; `node_modules` appartenait au compte de
  l'application, qui y installe les paquets : depuis le 1er janvier 2027, le
  script de mise à jour le rend à root après l'installation. Vérifié le
  1er janvier 2027, après une mise à jour : plus rien n'y appartient au
  compte de l'application.
- **Délais du serveur frontal** compatibles avec les mises à jour en direct
  (décision 0007), sans laisser une connexion lente bloquer les autres.
  D'après sa documentation, Caddy envoie aussitôt une réponse
  `text/event-stream` et ne coupe pas un flux par défaut ; sur un iPhone, le
  27 décembre 2026, les mises à jour sont arrivées, téléphone verrouillé
  puis déverrouillé compris.
