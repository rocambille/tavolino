# 0011 – Un lien se donne par message ou par QR code

Statut : acceptée (2026-12-31)

## Contexte

Tavolino est ouvert sur un ordinateur, et l'on veut ouvrir le même lien sur
son téléphone : celui de la troupe, son lien personnel, celui du professeur.
Sans moyen de le faire passer, il fallait recopier l'adresse à la main.

## Décision

Chaque lien à partager se donne de deux façons, en deux onglets : « Par
message » (le lien, à copier ou à partager) et « Par QR code » (le lien en QR
code, à viser avec l'appareil photo du téléphone). Chaque onglet dit ce qu'on
fait du lien de cette façon ; ce que le lien permet reste au-dessus.

- Des onglets plutôt qu'un volet plié sous le lien, ou un bouton : choix de
  l'utilisateur, entre plusieurs essais.
- Leurs noms disent comment on donne le lien, et non ce qu'il est : sous
  « Le lien de la troupe », un onglet « QR code » à côté d'un onglet « Lien »
  faisait du QR code autre chose que le lien.
- L'onglet choisi est souligné et en gras : il se reconnaît autrement que
  par la couleur.
- Le QR code est dessiné par notre propre code, sans dépendance : le projet
  n'en garde qu'une à l'exécution, `@anthropic-ai/sdk` (AGENTS.md). Il ne
  sait que ce que les liens demandent : des octets (UTF-8), le niveau de
  correction M, les versions 1 à 10.
- Le serveur dessine le QR code dans la page, en SVG : aucun service tiers ne
  voit le lien.

## Conséquences

- Les tests comparent nos QR codes, module par module, à ceux de qrencode,
  un encodeur de référence. Pour choisir le même masque, notre code compte
  les pénalités de la norme comme qrencode les lit.
- « Par message » est choisi d'abord : un QR code ne se montre que si on le
  demande, hors de vue d'une épaule ou d'une photo de l'écran (voir
  [securite.md](../securite.md)).
- Les onglets sont des boutons radio : ils marchent sans le script de la
  page, et une mise à jour en direct garde l'onglet choisi.
- Noir sur blanc, avec sa marge claire, même quand la page est sombre :
  beaucoup de lecteurs ne lisent rien d'autre.
