# Données personnelles (RGPD)

Référentiel : RGPD et recommandations de la CNIL (cookies et traceurs,
durées de conservation, sécurité). Audit du 24 décembre 2026, sur le code.
Les mesures de sécurité de l'article 32 sont dans
[securite.md](securite.md).

## Données traitées

| Donnée | Qui la donne | Où elle est | Durée |
|---|---|---|---|
| Prénom d'un membre | le professeur | base | un an après la dernière ouverture de la pièce, ou jusqu'à sa suppression |
| Votes d'un membre | le membre | base | comme son prénom |
| Distribution (qui joue quel rôle) | le professeur | base | comme les prénoms |
| Notes de répétition (texte libre) | le membre | base | comme son prénom, ou jusqu'à ce qu'il les supprime |
| Jour de la dernière ouverture d'une pièce | l'application | base | tant que la pièce existe |
| Destinataire d'un lien de création | le responsable de l'application | base | jusqu'au retrait du lien |
| Clé du membre | l'application | cookie de l'appareil, empreinte dans la base | 400 jours, comptés de nouveau quand le membre ouvre la pièce ou les votes |
| Liens des pièces ouvertes | l'application | `localStorage` de l'appareil | jusqu'à ce qu'on les retire |
| Photos des pages du livre, et leur nom de fichier | le professeur | base, sans métadonnées | jusqu'à ce qu'il les supprime |

Aucune adresse électronique, aucun numéro de téléphone, aucun nom de famille
n'est demandé. Ni l'application ni le serveur frontal ne gardent d'adresse IP
(voir « Ce qui dépend de l'hébergement »). L'application n'utilise ni mesure
d'audience ni service tiers dans les pages.

## Conforme

- **Minimisation (art. 5.1.c).** Un prénom suffit à un membre, rien n'est
  demandé au professeur. Les métadonnées des photos (lieu, date, téléphone)
  sont retirées dès l'envoi. Leur nom de fichier reste, pour ranger les
  pages : il peut contenir la date de la photo.
- **Données sensibles (art. 9).** Une note est en texte libre : un membre
  pourrait y écrire une information de santé (« absent pour mon
  opération »). Sous le champ, et lue avec lui par les lecteurs d'écran, une
  phrase demande de n'y rien écrire de privé sur personne, puisque la note
  est gardée sur le serveur. Elle ne nomme pas la santé : ce serait montrer
  du doigt un membre malade.
- **Confidentialité.** Une note n'est lue que par son auteur et le
  professeur, tant que son auteur ne la partage pas avec la troupe. Les
  photos ne sont visibles qu'avec le lien du professeur.
- **Base légale (art. 6).** L'intérêt légitime de la troupe : préparer son
  spectacle avec ses membres (décision 0010). Aucun consentement n'est
  demandé ; un membre qui s'y oppose demande au professeur de le retirer.
- **Information (art. 13).** Une page « Confidentialité », reliée depuis le
  pied de chaque page, dit en phrases courtes ce qui est gardé, pourquoi, qui
  le voit, combien de temps, ce qui reste sur l'appareil, et comment exercer
  ses droits, jusqu'à la plainte à la CNIL.
- **Droits du membre.** Il voit tout ce qui le concerne sur la pièce et ses
  votes. Il supprime ses notes et reprend ses votes lui-même. Le professeur
  retire un membre, et avec lui ses votes, ses rôles et ses notes.
- **Durée de conservation (art. 5.1.e).** Quand personne n'a ouvert une pièce
  depuis un an, sa troupe est effacée : prénoms, votes, distribution et notes
  (décision 0009). La pièce reste, pour qu'une troupe la reprenne des années
  plus tard : son texte n'est pas une donnée personnelle. La page du
  professeur le dit. Seul le jour de la dernière ouverture est gardé.
- **Effacement (art. 17).** Le professeur supprime la pièce depuis sa page,
  après confirmation : membres, votes, distribution, notes, photos et liens
  disparaissent avec elle. Les appareils qui l'avaient ouverte la retirent de
  leur liste.
- **Cookie et `localStorage`.** Ils servent ce que la personne demande : être
  reconnue après avoir choisi son prénom, retrouver les pièces ouvertes. Ils
  sont donc exemptés de consentement (CNIL, lignes directrices du
  17 septembre 2020). La page « Confidentialité » les décrit, et la page
  d'accueil dit que la liste reste sur l'appareil.
- **Sous-traitant de lecture.** Claude (Anthropic, aux États-Unis) ne reçoit
  que les photos des pages du livre, sans métadonnées, et aucune donnée des
  membres.

## À corriger

1. **Aucun responsable du traitement nommé (art. 13.1.a).** Tavolino est
   installé par un membre de la troupe, pour elle et pour l'essayer, sans
   responsable désigné. La page « Confidentialité » renvoie vers le
   professeur, qui connaît la personne qui fait fonctionner l'application
   puisqu'elle lui a donné le lien de création. Il faudra une identité et un
   contact le jour où un responsable est désigné, ou quand l'application sert
   d'autres troupes ; avec, selon le choix, un contrat de sous-traitance
   (art. 28) entre la troupe et qui l'héberge.

## Ce qui dépend de l'hébergement

- **Lieu d'hébergement** : en France, chez Ikoula, à
  `https://tavolino.codecollectif.fr`. Aucun transfert hors de l'Union pour
  l'hébergement.
- **Contrat avec l'hébergeur** (art. 28) : celui d'Ikoula. Avec Anthropic :
  ses conditions commerciales comprennent un avenant de traitement des
  données.
- **Journal du serveur frontal** : aucun. Caddy n'écrit rien sur les visites,
  pas même leurs erreurs, dont le texte contient parfois une adresse IP
  (vérifié sur le serveur le 31 décembre 2026). La page « Confidentialité »
  le dit : tenir un jour ce journal demande de la corriger, durée comprise. La
  CNIL recommande de six mois à un an pour un journal de sécurité.
- **Sauvegardes** : même durée de conservation et même protection que la base.
  Il n'y en a aucune au 31 décembre 2026.

## Mineurs

Une troupe peut compter des mineurs. Le traitement repose sur l'intérêt
légitime de la troupe, pas sur le consentement (décision 0010) : l'article 8
ne s'applique pas, et un mineur participe sans l'accord de ses parents. La
mise en balance de l'article 6.1.f pèse plus lourd pour un enfant : le prénom
seul, sans photo ni contact, limite ce qu'on apprend de lui, et sa troupe est
effacée après un an sans ouverture. La page « Confidentialité » est écrite en
phrases courtes, pour rester lisible par un enfant.

## Registre (art. 30)

Une petite association peut en être dispensée, mais une fiche suffit :
finalité « préparer un spectacle avec la troupe », base légale « intérêt
légitime de la troupe », personnes concernées
« membres de la troupe et leur professeur », données et durées ci-dessus,
destinataires « la troupe, l'hébergeur, Anthropic pour les photos du livre ».
