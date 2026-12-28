# 0007 – Les pages de la pièce se mettent à jour en direct

Statut : acceptée (2026-12-22)

## Contexte

Pendant une répétition, le professeur coupe un passage alors que toute la
troupe a la pièce ouverte sur son téléphone. La coupe doit apparaître sans
que personne recharge la page.

## Décision

Le serveur pousse les changements : chaque page de la pièce ouverte garde une
connexion légère (Server-Sent Events), par laquelle le serveur dit seulement
« la pièce a changé ». La page redemande alors sa propre version et remplace
ce qui diffère.

Plutôt qu'une interrogation toutes les cinq secondes, parce que la coupe se
voit dans la seconde. Node et les navigateurs le savent faire sans
dépendance, et l'application tourne déjà en continu pour sa base SQLite.

## Conséquences

- Le message ne dit rien de ce qui a changé : chacun redemande ce qu'il a le
  droit de voir, et une note privée reste privée.
- L'hébergement doit garder des connexions ouvertes longtemps. Un hébergement
  « serverless » ne convient pas.
- Un téléphone en veille manque des changements : la page vérifie une fois en
  se reconnectant.
- Les pages de la pièce, celle de la troupe et celle du professeur, se
  mettent à jour. La page des votes non.
- Les connexions restent ouvertes : leur nombre est borné, à 100 par pièce et
  1 000 sur le serveur (voir [securite.md](../securite.md)). Remplacer un lien
  ferme celles ouvertes avec l'ancien.
