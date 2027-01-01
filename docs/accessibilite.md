# Accessibilité

Référentiel : RGAA 4.1, c'est-à-dire les critères des WCAG 2.1 aux niveaux A
et AA, plus les critères AA ajoutés par les WCAG 2.2. Audit du 22 décembre
2026, sur toutes les pages et dans tous leurs états.

## Méthode

- **Vérification automatique** avec axe-core 4.14 sur chaque écran : accueil,
  création, page du professeur, pièce pour la troupe avec et sans prénom,
  votes ouverts et clos, distribution, note, correction, préparation, photo,
  texte pour Imparato, lien personnel, confidentialité, messages et erreurs
  de formulaire. Les écrans sont testés en thème clair et en thème sombre, et
  mis en page comme sur un écran de 320 px de large.
- **Relecture du code** pour ce qu'un outil ne juge pas : titres, structure,
  formulaires, clavier, sens des symboles.

## Corrigé

- **Contrastes.** Les textes secondaires (visibilité d'une note, photo
  précédente ou suivante absente), « · vous », les passages coupés, les
  erreurs et les alertes ont un contraste d'au moins 4,5:1, en clair comme
  en sombre.
- **Titres de page distincts.** « Professeur · … », « Votes · … »,
  « Distribution · … », « Texte pour Imparato · … », « Photos · … ».
- **Titre de niveau 1** sur chaque page, pages de message comprises.
- **Menu des scènes.** C'est une zone de navigation, placée avant le contenu
  principal, avec un lien d'évitement « Aller au contenu » qui apparaît au
  clavier. Elle ne contient que les scènes : le lien « T » vers la liste des
  pièces, que les lecteurs d'écran lisent « Tavolino : vos pièces », et les
  interrupteurs des coupes et des rôles distribués sont dans l'en-tête de la
  page, qui l'entoure. Chaque page a cet en-tête, et finit par un pied de
  page qui ne contient que le lien « Confidentialité ».
- **Passages coupés.** Les lecteurs d'écran entendent « Passage coupé » : le
  texte barré ne leur dit rien.
- **Symboles de vote.** Dans les résumés, ❤️ est lu « J'adorerais », et non
  par le nom de l'émoji.
- **Erreurs de formulaire.** Le message est relié à son champ, qui est
  signalé comme invalide.
- **Noms accessibles.** Le texte pour Imparato en a un, et chacune des deux
  barres de navigation entre photos a le sien.
- **Copie.** « Lien copié » et « Texte copié » sont annoncés aux lecteurs
  d'écran.
- **Focus masqué.** Un champ atteint au clavier, ou une scène atteinte depuis
  le menu, ne se cache pas sous le menu ni sous le bouton d'enregistrement de
  la distribution, même quand l'avis de mise à jour et l'interrupteur des
  coupes rendent le menu plus haut.

## Conforme sans changement

- Langue de la page, type de document et encodage déclarés. Le zoom reste
  permis.
- Tous les contrôles sont des éléments HTML natifs : liens, boutons, champs,
  listes déroulantes, menus dépliants. Ils s'utilisent au clavier, avec le
  focus visible du navigateur, dans l'ordre du texte.
- Chaque bouton de vote a un nom et dit s'il est choisi.
- Les pages fonctionnent sans JavaScript.
- Aucune limite de temps, aucune animation.
- Les cibles tactiles mesurent au moins 24 px (niveau AA). Certaines restent
  sous les 44 px du niveau AAA, par choix (29 décembre 2026) : « Couper »,
  « Rétablir » et les boutons des notes (31 px), « Nouveau lien personnel »
  et « Retirer » (38 px), les votes et les prénoms (39 à 41 px), et les
  intitulés qui se déplient, comme « J’ai déjà le texte de la pièce »
  (24 px).
- Le lien vers la page d'Imparato qui explique l'écriture d'un texte dit
  qu'il s'ouvre dans un nouvel onglet.
- Aucun défilement horizontal à 320 px de large.
- Les onglets « Par message » et « Par QR code » de chaque lien sont des
  boutons radio, dans un groupe « Donner le lien » : les lecteurs d'écran les
  annoncent comme tels, et les flèches du clavier passent de l'un à l'autre.
  L'onglet choisi est souligné et en gras, pas seulement d'une autre
  couleur. Une mise à jour en direct garde l'onglet choisi.
- Le QR code est une image nommée « QR code du lien » ; le lien lui-même est
  dans un champ, sous l'onglet « Par message ». Onglets « Par QR code »
  choisis, les pages passent la vérification automatique (31 décembre
  2026).
- Plusieurs répliques ont un lien « ✎ Noter » ou un bouton « Couper » de même
  intitulé. La réplique qui les contient suffit à les distinguer, ce que le
  RGAA admet comme contexte du lien.

## À vérifier par une personne

Un outil ne remplace pas ces essais :

- les lecteurs d'écran sur téléphone, VoiceOver (iPhone) et TalkBack
  (Android), y compris dans le navigateur de WhatsApp ;
- le parcours complet au clavier sur ordinateur ;
- le texte agrandi à 200 % dans les réglages du téléphone ;
- le partage d'un lien, par le menu du téléphone, avec un lecteur d'écran.

### Essayé le 27 décembre 2026

Sur un iPhone 7 (iOS 15.8), dont Firefox est le navigateur par défaut, avec
la pièce de la troupe :

- VoiceOver annonce le T « Tavolino vos pièces », lien, dans la
  bannière ; « Aller à une scène » dans la navigation
  « Scènes » ; « M’envoyer mon lien personnel », bouton.
- La taille du texte réglée dans le téléphone agrandit le texte de
  WhatsApp, pas celui des pages web dans Firefox. Le zoom de Firefox ne gêne
  pas la lecture.
- La liste « Vos pièces » restait vide : le script y utilisait une
  fonction qu'iOS n'a qu'à partir de la version 16. Corrigé.

Restent à essayer : si « Aller à une scène » se dit replié ou
déplié, le menu de partage avec VoiceOver, et le zoom à 200 %.

### Essayé le 1er janvier 2027

Sur un Fairphone Gen. 6+ (Android 16), dont Firefox est le navigateur par
défaut, avec la pièce de la troupe :

- Un lien touché dans WhatsApp s'ouvre dans Firefox. Le prénom choisi reste
  choisi après avoir fermé WhatsApp et Firefox, et la pièce est dans « Vos
  pièces ».
- Le bouton de partage ouvre le menu de partage d'Android, qui s'utilise
  aussi avec TalkBack. Les mises à jour en direct arrivent. Le champ des
  photos propose l'appareil photo et la galerie.
- En thème sombre, tout se lit, et le QR code reste noir sur blanc. Le texte
  agrandi dans les réglages du téléphone agrandit celui des pages, sans
  défilement de côté ; le zoom à deux doigts ne gêne pas.
- TalkBack annonce le T « Tavolino vos pièces », lien ; le QR code
  « QR code du lien », image ; un bouton de vote « J'adorerais », bouton
  bascule.
- En passant d'un contrôle à l'autre avec les commandes de TalkBack,
  « Aller à une scène » se dit « regroupé » ou « développé », et un onglet
  « non coché, Par QR code, case d'option ». « Regroupé » est le mot de
  TalkBack pour replié, qu'on peut ne pas reconnaître. Touché du doigt, un
  onglet dit deux fois son nom : c'est en touchant les éléments que l'essai
  les avait d'abord crus fautifs. Au clavier, dans Chromium,
  la touche Tab atteint les onglets et les flèches passent de l'un à
  l'autre.
- Sur une page d'essai, un bouton radio glissé dans son étiquette rendait
  l'onglet plus petit à toucher, et un bouton radio invisible posé sur son
  étiquette le rendait inatteignable : les onglets restent comme ils sont.
