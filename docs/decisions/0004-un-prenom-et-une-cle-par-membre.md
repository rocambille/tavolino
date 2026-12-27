# 0004 – Un prénom et une clé par membre

Statut : acceptée (2026-12-20)

## Contexte

Toute la troupe partage le même lien, mais un vote ou une note privée
appartient à une personne.

## Décision

Le professeur saisit la liste des prénoms. Un membre choisit le sien, et son
appareil reçoit une clé secrète qui prouve ensuite son identité. Un prénom déjà
pris ne peut plus être choisi.

Pour utiliser un autre appareil, le membre ouvre son lien personnel, affiché
sur le premier, sous son prénom, sur la pièce : la page que tout membre ouvre,
pas seulement pour voter. S'il n'a plus d'appareil connecté, le professeur lui en donne un
nouveau, ce qui annule l'ancien.

## Conséquences

- Rien à retenir et rien à saisir après la première visite.
- Un membre peut prendre par erreur le prénom d'un autre. Le professeur règle
  le problème en donnant un nouveau lien personnel. On fait confiance à la
  troupe.
- Effacer les données du navigateur oblige à utiliser le lien personnel.
- Un prénom pris reste dans la liste, marqué « déjà choisi » : le choisir
  explique comment utiliser le lien personnel. Grisé, il ne disait rien, et
  un membre est resté bloqué sur son téléphone.
- La clé n'est conservée sur le serveur que sous forme d'empreinte.
- Deux membres qui ont le même prénom sont distingués par le professeur
  (« Marie L. »).

## Conservation de la clé

La clé est gardée dans un cookie que les scripts ne peuvent pas lire, un par
pièce. Il vaut 400 jours (le maximum de Chrome) et se renouvelle à chaque
visite de la pièce ou des votes.

Il accompagne un lien suivi depuis un autre site (`SameSite=Lax`), mais
jamais un formulaire envoyé depuis un autre site. Les membres arrivent par un
lien venu de WhatsApp, d'une messagerie ou d'un courriel : avec
`SameSite=Strict`, cette première page les montrerait comme non identifiés
(choix du prénom, pas de navigation entre leurs répliques), jusqu'à ce qu'ils
la rechargent. Ce serait sans gain de sécurité, puisqu'une page ouverte par
un lien ne change jamais rien.

Reste à vérifier, en ouvrant le lien de la troupe depuis WhatsApp sur iPhone
et sur Android, que le cookie survit à la fermeture de WhatsApp. Sinon, le
lien personnel reste le recours.

Vérifié sur iPhone le 27 décembre 2026 (iPhone 7, iOS 15.8) : WhatsApp ouvre
le lien dans le navigateur par défaut, ici Firefox, et le prénom y est encore
reconnu après avoir fermé WhatsApp et Firefox. Reste Android.
