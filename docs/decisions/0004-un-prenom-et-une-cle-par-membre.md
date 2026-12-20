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
sur le premier. S'il n'a plus d'appareil connecté, le professeur lui en donne un
nouveau, ce qui annule l'ancien.

## Conséquences

- Rien à retenir et rien à saisir après la première visite.
- Un membre peut prendre par erreur le prénom d'un autre. Le professeur règle
  le problème en donnant un nouveau lien personnel. On fait confiance à la
  troupe.
- Effacer les données du navigateur oblige à utiliser le lien personnel.
- La clé n'est conservée sur le serveur que sous forme d'empreinte.
- Deux membres qui ont le même prénom sont distingués par le professeur
  (« Marie L. »).

## À préciser

La clé peut être gardée dans un cookie inaccessible aux scripts ou dans le
stockage du navigateur. Des pages produites par le serveur orientent vers le
cookie. À vérifier en ouvrant le lien depuis WhatsApp sur iPhone et Android,
avant l'étape 3 de la feuille de route.
