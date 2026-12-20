# 0001 – Des liens plutôt que des comptes

Statut : acceptée (2026-12-20)

## Contexte

Dans un premier prototype, la connexion demandait une adresse e-mail et un
aller-retour dans la messagerie. C'était trop technique pour la troupe. Un
outil comme Excalidraw montre qu'un lien partagé peut suffire.

## Décision

Chaque pièce a deux liens secrets : celui du professeur, qui permet tout, et
celui de la troupe, qui permet de lire et de participer. Le professeur décide
à qui il donne le sien.

## Conséquences

- Qui a le lien a l'accès. Si le lien du professeur est collé par erreur dans
  le groupe, tous ont le contrôle de la pièce et voient les notes privées. Les
  liens doivent donc être bien distincts à l'écran et remplaçables.
- Un lien perdu ne se récupère pas par e-mail. Le responsable de l'application
  peut produire un nouveau lien du professeur.
- Sans compte, n'importe qui pourrait créer une pièce et dépenser le crédit
  Claude. Il faut donc un lien de création, donné par le responsable de
  l'application.
- Le lien du professeur n'est conservé que sous forme d'empreinte. Celui de la
  troupe est conservé lisible, pour que le professeur puisse le recopier.
- Les liens n'apparaissent pas dans les journaux du serveur et ne sont pas
  transmis aux autres sites.
- WhatsApp ouvre les liens pour en afficher un aperçu : ouvrir un lien ne doit
  donc jamais rien modifier.
