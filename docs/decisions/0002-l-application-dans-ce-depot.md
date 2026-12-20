# 0002 – L'application dans ce dépôt

Statut : acceptée (2026-12-20)

## Contexte

L'application peut partir d'un modèle d'application React complet, dans un
nouveau dépôt, ou prolonger celui-ci, qui contient déjà la conversion.

## Décision

Prolonger ce dépôt, en n'ajoutant que ce dont l'application a besoin :

- un seul serveur pour les pages et les données ;
- SQLite, avec l'accès aux données regroupé par ressource ;
- les données reçues vérifiées à l'entrée ;
- l'identité et la pièce déterminées par le serveur, jamais par le navigateur ;
- des tests de contrat écrits comme des données.

Les pages sont produites par le serveur, avec un peu de JavaScript dans le
navigateur là où il simplifie l'usage.

## Conséquences

- La conversion s'utilise directement, et les règles restent à un seul endroit.
- Aucune étape de compilation.
- Les protections qu'un modèle fournirait (requêtes falsifiées, en-têtes,
  limitation du nombre de requêtes, envoi de fichiers) sont à mettre en place
  et à tester ici.
- À reconsidérer si l'interface devient très interactive : React et un modèle
  complet reprendraient alors l'avantage.
