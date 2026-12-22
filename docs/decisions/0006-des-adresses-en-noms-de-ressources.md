# 0006 – Des adresses en anglais, faites de noms de ressources

Statut : acceptée (2026-12-22)

## Contexte

Les pages fonctionnent sans JavaScript : chaque modification passe par un
formulaire HTML, qui n'envoie que GET ou POST. Les adresses des actions
étaient des verbes en français, comme `/professeur/<secret>/couper/12`.

## Décision

Les adresses sont en anglais et désignent des ressources : des noms, suivis
d'un identifiant quand il y en a un. Les modifications restent des POST de
formulaires, sans autre méthode HTTP.

Chaque route répond le code qui convient (303 après une modification
réussie, 400, 403, 404, 409, 413, 415), un POST répété ne fait pas de dégât,
et un GET ne change rien.

## Conséquences

- L'interface reste en français : seules les adresses changent.
- Les liens déjà produits (création, professeur, troupe, personnel) changent
  de début d'adresse ; leur partie secrète reste la même.
