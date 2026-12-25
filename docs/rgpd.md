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
| Destinataire d'un lien de création | le responsable de l'application | base | toujours |
| Clé du membre | l'application | cookie de l'appareil, empreinte dans la base | 400 jours, comptés de nouveau quand le membre ouvre la pièce ou les votes |
| Liens des pièces ouvertes | l'application | `localStorage` de l'appareil | jusqu'à ce qu'on les retire |
| Photos des pages du livre, et leur nom de fichier | le professeur | base, sans métadonnées | jusqu'à ce qu'il les supprime |
| Adresse IP et adresse demandée | le navigateur | journal du serveur frontal | selon l'hébergement |

Aucune adresse électronique, aucun numéro de téléphone, aucun nom de famille
n'est demandé. L'application ne garde pas d'adresse IP. Elle n'utilise ni
mesure d'audience ni service tiers dans les pages.

## Conforme

- **Minimisation (art. 5.1.c).** Un prénom suffit à un membre, rien n'est
  demandé au professeur. Les métadonnées des photos (lieu, date, téléphone)
  sont retirées dès l'envoi. Leur nom de fichier reste, pour ranger les
  pages : il peut contenir la date de la photo.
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
2. **Durée du journal du serveur frontal inconnue (art. 13.2.a).** La page
   « Confidentialité » dit que l'hébergeur tient un journal des connexions,
   sans durée : à ajouter quand elle sera connue (voir plus bas).
3. **Notes en texte libre.** Un membre peut y écrire une donnée sensible
   (santé, par exemple : « absent pour mon opération »). Proposé : une phrase
   sous le champ, qui rappelle que la note est lue par la troupe une fois
   partagée et qu'elle ne doit pas contenir d'informations de santé.
4. **Destinataire des liens de création gardé pour toujours.** Il disparaîtra
   avec la commande qui retire un lien de création (voir
   [securite.md](securite.md)).

## Ce qui dépend de l'hébergement

- **Lieu d'hébergement** : en France, chez Ikoula, à
  `https://tavolino.codecollectif.fr`. Aucun transfert hors de l'Union pour
  l'hébergement.
- **Contrat avec l'hébergeur** (art. 28) : celui d'Ikoula. Avec Anthropic :
  ses conditions commerciales comprennent un avenant de traitement des
  données.
- **Journal du serveur frontal** : adresses IP et secrets des liens. Le garder
  de six mois à un an, comme la CNIL le recommande pour un journal de
  sécurité, sans les chemins si possible.
- **Sauvegardes** : même durée de conservation et même protection que la base.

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
