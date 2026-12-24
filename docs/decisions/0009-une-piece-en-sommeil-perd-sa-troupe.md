# 0009 – Une pièce en sommeil perd sa troupe, pas son texte

Statut : acceptée (2026-12-24)

## Contexte

Le RGPD demande une durée de conservation pour les données des personnes. Une
pièce abandonnée garderait sinon pour toujours les prénoms, les votes, la
distribution et les notes de sa troupe. Mais une troupe peut aussi ressortir
une de ses pièces des années plus tard, et retrouver alors le travail fait sur
le texte.

## Décision

Quand personne n'a ouvert une pièce depuis un an, Tavolino efface sa troupe :
les prénoms, et avec eux les votes, la distribution et les notes. La pièce, ses
corrections, ses coupes et ses autres noms restent, et ses liens marchent
toujours.

Ouvrir la page du professeur, la distribution, la pièce ou les votes compte
comme une ouverture. Seul le jour est gardé. C'est la seule chose qu'écrit une
requête GET : elle ne change rien de ce que les gens voient. L'aperçu d'un
lien dans WhatsApp compte aussi, puisque partager le lien, c'est se servir de
la pièce.

Le serveur efface en démarrant, puis une fois par jour.

## Conséquences

- Une troupe qui reprend sa pièce saisit de nouveau ses prénoms ; ses membres
  ont souvent changé entre-temps.
- La page du professeur le dit, sous la troupe.
- Le professeur ne peut pas choisir une autre durée : prévenir avant
  d'effacer est impossible sans adresse, et une pièce oubliée n'est ouverte
  par personne.
- Le texte d'une pièce n'est pas une donnée personnelle : il peut rester sans
  limite.
