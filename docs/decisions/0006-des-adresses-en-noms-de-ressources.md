# 0006 – Des adresses en anglais, faites de noms de ressources

Statut : acceptée (2026-12-22)

## Contexte

Les pages fonctionnent sans JavaScript : chaque modification passe par un
formulaire HTML, qui n'envoie que GET ou POST. Les adresses des actions
étaient des verbes en français, comme `/professeur/<secret>/couper/12`.

## Décision

Les adresses sont en anglais et désignent des ressources : des noms, suivis
d'un identifiant quand il y en a un, comme `/teacher/<secret>/cuts/12`. Les
modifications restent des POST de formulaires, sans autre méthode HTTP : un
POST sur une collection y ajoute, un POST sur un élément le change, et un
POST sur son `deletion` le retire (`/teacher/<secret>/cuts/12/deletion`
rétablit le passage coupé).

Chaque route répond le code qui convient, et son message le dit en clair :

- 303 après une modification réussie ;
- 400 pour un formulaire que la page n'a pas pu envoyer, ou envoyé depuis une
  page périmée ;
- 403 pour un membre qui n'a pas encore choisi son prénom ;
- 404 pour un lien qui ne mène à rien ;
- 405 pour une adresse ouverte comme une page alors qu'elle ne prend qu'un
  formulaire, ou l'inverse ;
- 409 pour une action que l'état de la pièce refuse (des photos après la
  publication, un prénom déjà pris) ;
- 413 et 415 pour des photos trop lourdes ou qui n'en sont pas.

Un POST répété ne fait pas de dégât (publier deux fois ramène à la pièce),
et un GET ne change rien.

## Conséquences

- L'interface reste en français : seules les adresses changent.
- Les liens déjà produits (création, professeur, troupe, personnel) changent
  de début d'adresse ; leur partie secrète reste la même.
