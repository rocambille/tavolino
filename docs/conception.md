# Conception de l'application

Ce document dit à quoi sert l'application, pour qui, et quelles règles elle
respecte. Il ne décrit ni les tables, ni les routes, ni les dossiers : le code
et les tests font foi. Les choix structurants sont expliqués dans
[decisions/](decisions/), l'ordre de construction est dans la
[feuille de route](feuille-de-route.md).

Les points marqués **[à valider]** sont des propositions.

## Contexte

Une troupe de théâtre amateur prépare une pièce avec son professeur. Le texte
existe sur papier. Le professeur l'adapte (il coupe des scènes et des
répliques), distribue les rôles et donne des indications en répétition. Tout
peut changer jusqu'au jour de la représentation.

La troupe communique déjà sur WhatsApp, et cela lui convient. Un premier
prototype s'est révélé trop compliqué, surtout à cause de la connexion par
e-mail.

## Objectif

Le professeur photographie le livre, partage un lien, et la troupe lit, vote
et prend des notes. Personne ne crée de compte.

L'application s'ajoute à WhatsApp, elle ne le remplace pas.

## Qui utilise l'application

- **Le professeur** possède le lien du professeur. Il peut tout faire sur la
  pièce. S'il donne ce lien à quelqu'un, cette personne a les mêmes droits.
- **Un membre de la troupe** ouvre le lien de la troupe et choisit son prénom
  dans une liste. Il lit, vote et prend des notes.
- **Un visiteur** a le lien de la troupe mais n'a pas choisi de prénom. Il peut
  seulement lire.

## Parcours

### Le professeur prépare la pièce

1. Il photographie le livre et partage les photos dans WhatsApp, pour une
   première lecture.
2. Il crée la pièce et reçoit deux liens : le sien et celui de la troupe.
   L'application l'invite à s'envoyer le sien, pour ne pas le perdre.
3. Il envoie les photos à l'application depuis son téléphone. Leur conversion
   en texte prend du temps : il peut fermer la page et revenir plus tard.
4. Il relit chaque page à côté de sa photo, en s'aidant des signalements
   (lecture incertaine, page manquante), et corrige les erreurs de lecture. Il
   remplace une mauvaise photo, puis publie la pièce
   ([décision 0005](decisions/0005-relire-avant-de-publier.md)).
5. Il saisit les prénoms des membres.
6. Il colle le lien de la troupe dans WhatsApp.

Les scènes et les personnages de chaque scène sont tirés du texte : personne ne
les saisit.

### La troupe découvre la pièce

1. Un membre fait une première lecture sur les photos, dans WhatsApp.
2. Il ouvre le lien et lit aussitôt le texte sur son téléphone.
3. Il choisit son prénom, en haut de la pièce : c'est la page que tout
   membre ouvre. Il le fait une seule fois par appareil. Sur un autre
   appareil, son prénom est marqué « déjà choisi » : le toucher explique
   comment y ouvrir son lien personnel, envoyé depuis le premier.
4. Il vote pour les scènes et les personnages qu'il aimerait jouer.

### Le professeur adapte et distribue

1. Il consulte les votes, et voit qui n'a pas encore voté.
2. Il coupe des scènes ou des répliques, et peut les rétablir.
3. Il attribue les personnages, scène par scène.
4. La troupe voit ces changements à l'ouverture suivante de la page.

### La troupe répète

1. Le professeur donne une indication à l'oral. Le membre la note sur la
   réplique ou la scène concernée.
2. Il retrouve ses notes dans le texte, à leur place.
3. Il récupère la version adaptée pour apprendre son rôle dans Imparato.

## Règles métier

### Texte

- Le texte d'origine est toujours conservé. Une coupe est une annotation, et la
  version adaptée est calculée à partir des deux
  ([décision 0003](decisions/0003-texte-original-et-annotations.md)).
- Une coupe porte sur une scène entière, une réplique entière, ou un groupe de
  didascalies entre deux répliques.
- Corriger une erreur de lecture n'est pas adapter : la correction modifie le
  texte d'origine pour le rendre fidèle au livre.
- Corriger, couper ou rétablir un passage ne fait perdre ni note, ni vote, ni
  distribution.
- La troupe lit la version adaptée et peut afficher les passages coupés,
  barrés, d'où qu'elle en soit : l'interrupteur reste en haut de l'écran,
  sous le menu des scènes, tant que la pièce a des coupes, et le lecteur
  garde le passage qu'il lisait.
- Le menu des scènes reste en haut de l'écran et nomme la scène en cours de
  lecture ; ouvert, il la signale dans la liste.
- Une page de la pièce ouverte se met à jour sans être rechargée quand la
  pièce change : une coupe, une correction, une note partagée, la
  distribution. Le lecteur reste au passage qu'il lisait, et « Texte mis à
  jour à 20 h 41 » s'affiche sous le menu des scènes
  ([décision 0007](decisions/0007-mises-a-jour-en-direct.md)). Au-delà de
  100 pages ouvertes sur une pièce, une page de plus ne se met plus à jour, et
  affiche à la place « Mise à jour en direct indisponible : rechargez la page
  pour voir les changements ».
- La version adaptée s'exporte pour Imparato sans les passages coupés, ou avec,
  barrés entre parenthèses : Imparato les affiche alors comme des didascalies
  et ne les lit pas à voix haute. Le texte se copie d'un geste, pour être collé
  dans l'éditeur d'Imparato. Importer un texte ainsi marqué retrouve ses
  coupes.

### Votes

- Un vote a quatre niveaux : ❤️ 👍 🤏 ❌. Un membre peut le changer à tout moment.
- On vote pour une scène ou pour un personnage. Le vote pour un personnage vaut
  pour toute la pièce ou pour une seule scène.
- Si un membre fait les deux pour un même personnage, le vote donné pour une
  scène l'emporte dans cette scène.
- La troupe voit qui a voté quoi, et qui n'a pas voté.
- Le professeur clôt les votes quand la distribution est faite, et peut les
  rouvrir. Votes clos, la page des votes devient celle de la distribution :
  la troupe n'y voit plus les votes, le professeur les voit toujours. Elle y
  lit, pour chaque personnage, qui le joue ou qu'il n'est pas encore
  distribué, et un vote envoyé est refusé.

### Distribution

- Un personnage peut être joué par plusieurs membres au fil de la pièce, mais
  par un seul dans une scène donnée.
- Le professeur peut dire qu'un nom désigne d'autres personnages dans toute
  la pièce : plusieurs (« Dupont et Dupont » est Dupont et Et Dupont), ou un
  seul (« Attale » est Célie). Le texte garde le nom du livre, mais ses
  répliques sont les leurs, pour les votes, la distribution et l'export. Il
  peut nommer un personnage qui ne parle pas sous son nom, et annuler
  ([décision 0008](decisions/0008-des-noms-qui-designent-d-autres-personnages.md)).
- La distribution est visible par tous et reste modifiable jusqu'au dernier
  jour.
- Pour repérer les rôles que personne ne joue encore, le professeur peut
  masquer les rôles distribués. Un personnage est distribué pour toute la
  pièce quand quelqu'un le joue dans chacune de ses scènes ; une scène où
  tout est distribué disparaît, de la page comme du menu. Ce qu'il vient de
  choisir reste affiché jusqu'à l'enregistrement, et le masquage reste après.
- Un membre voit ce qu'il joue, scène par scène, sur la page des votes. Dans
  le texte, ses répliques sont signalées par un trait de couleur et
  « · vous » après le nom du personnage. Deux boutons, en bas de l'écran, le
  mènent à sa réplique d'avant ou à la suivante, à partir de ce qu'il lit ;
  une réplique coupée n'en est une que si les passages coupés sont affichés.
  Sans prénom choisi sur l'appareil, un lien l'invite à le choisir.

### Notes de répétition

- Une note porte sur une réplique ou sur une scène.
- Elle est visible par son auteur et par le professeur. L'écran de saisie le
  dit clairement.
- Son auteur peut la partager avec toute la troupe.

### Liens et accès

- Le lien donne l'accès ([décision 0001](decisions/0001-des-liens-plutot-que-des-comptes.md)).
- Les deux liens ne doivent pas pouvoir être confondus à l'écran : le lien du
  professeur porte un avertissement, celui de la troupe est proposé en premier.
- Le professeur peut remplacer chacun des deux liens. L'ancien cesse aussitôt
  de fonctionner.
- Chaque lien à partager se donne par message ou par QR code, en deux
  onglets : le QR code l'ouvre sur un téléphone depuis un autre écran
  ([décision 0011](decisions/0011-un-lien-par-message-ou-par-qr-code.md)).
- Créer une pièce demande un lien de création, que le responsable de
  l'application donne aux professeurs. Plus tard, ce lien pourrait venir avec un
  abonnement payant.
- Si le professeur perd son lien, le responsable de l'application en produit un
  nouveau.
- Une pièce n'est ni listée ni indexée par les moteurs de recherche.

### Photos et coûts

- Chaque photo lue coûte environ 5 cents de dollar (les dernières essayées,
  en janvier 2027). Seul le lien du professeur permet d'en envoyer.
- Une pièce reçoit au plus 150 photos, remplacements et photos supprimées
  compris (le premier livre converti en compte 69) : supprimer des photos ne
  permet pas d'en envoyer d'autres.
- Tavolino lit au plus 300 photos en 24 heures, toutes pièces confondues : un
  lien qui fuit ne peut pas coûter plus que cela. Au-delà, la lecture d'une
  photo échoue, et le professeur la relance le lendemain. Une photo déjà lue ne
  compte pas.
- Une photo déjà lue n'est pas payée deux fois.
- Dans l'application, seul le professeur voit les photos. Elles lui servent à
  relire le texte. Il peut remplacer une mauvaise photo, ce qui relance la
  lecture de cette page seulement, tant que la pièce n'est pas publiée.
- Il peut aussi supprimer les photos ; le texte reste.
- Les informations cachées dans une photo, comme le lieu de prise de vue, sont
  effacées à l'envoi.

## Contraintes

- Tout s'utilise sur un téléphone, par des personnes peu à l'aise avec
  l'informatique.
- L'interface est en français.
- Les pièces sont généralement protégées par le droit d'auteur : le texte n'est
  accessible que par lien, et les photos que par le lien du professeur. Le
  professeur peut supprimer la pièce et tout ce qui s'y rattache.
- Les seules données personnelles sont celles de la troupe : les prénoms, et
  avec eux les votes, la distribution et les notes. Une page
  « Confidentialité », reliée depuis chaque page, dit ce qui est gardé,
  pourquoi, combien de temps, et à qui s'adresser.
- Quand personne n'a ouvert une pièce depuis un an, sa troupe est effacée. La
  pièce, ses corrections, ses coupes et ses autres noms restent, pour qu'une
  troupe puisse la reprendre des années plus tard (décision 0009).

## Hors périmètre

- La première lecture sur les photos, l'agenda, les présences, les notifications
  et la discussion : WhatsApp.
- Le choix de la pièce à monter parmi plusieurs.
- La coupe d'une partie de réplique et les ajouts de texte, prévus pour plus
  tard.

## Vocabulaire

Le glossaire, avec les noms utilisés dans le code, est dans
[AGENTS.md](../AGENTS.md#domain-glossary).
