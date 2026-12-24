# Données personnelles (RGPD)

Référentiel : RGPD et recommandations de la CNIL (cookies et traceurs,
durées de conservation, sécurité). Audit du 24 décembre 2026, sur le code.
Les mesures de sécurité de l'article 32 sont dans
[securite.md](securite.md).

## Données traitées

| Donnée | Qui la donne | Où elle est | Durée |
|---|---|---|---|
| Prénom d'un membre | le professeur | base | un an après la dernière ouverture de la pièce |
| Votes d'un membre | le membre | base | comme son prénom |
| Distribution (qui joue quel rôle) | le professeur | base | comme les prénoms |
| Notes de répétition (texte libre) | le membre | base | comme son prénom, ou jusqu'à ce qu'il les supprime |
| Jour de la dernière ouverture d'une pièce | l'application | base | tant que la pièce existe |
| Destinataire d'un lien de création | le responsable de l'application | base | toujours |
| Clé du membre | l'application | cookie de l'appareil, empreinte dans la base | 400 jours, renouvelés à chaque visite |
| Liens des pièces ouvertes | l'application | `localStorage` de l'appareil | jusqu'à ce qu'on les retire |
| Photos des pages du livre | le professeur | base, sans métadonnées | jusqu'à ce qu'il les supprime |
| Adresse IP et adresse demandée | le navigateur | journal du serveur frontal | selon l'hébergement |

Aucune adresse électronique, aucun numéro de téléphone, aucun nom de famille
n'est demandé. L'application ne garde pas d'adresse IP. Elle n'utilise ni
mesure d'audience ni service tiers dans les pages.

## Conforme

- **Minimisation (art. 5.1.c).** Un prénom suffit à un membre, rien n'est
  demandé au professeur. Les métadonnées des photos (lieu, date, téléphone)
  sont retirées dès l'envoi.
- **Confidentialité.** Une note n'est lue que par son auteur, tant qu'il ne la
  partage pas. Les photos ne sont visibles qu'avec le lien du professeur.
- **Droits du membre.** Il voit tout ce qui le concerne sur la pièce et ses
  votes. Il supprime ses notes et reprend ses votes lui-même. Le professeur
  retire un membre, et avec lui ses votes, ses rôles et ses notes.
- **Durée de conservation (art. 5.1.e).** Quand personne n'a ouvert une pièce
  depuis un an, sa troupe est effacée : prénoms, votes, distribution et notes
  (décision 0009). La pièce reste, pour qu'une troupe la reprenne des années
  plus tard : son texte n'est pas une donnée personnelle. La page du
  professeur le dit. Seul le jour de la dernière ouverture est gardé.
- **Cookie et `localStorage`.** Ils servent ce que la personne demande : être
  reconnue après avoir choisi son prénom, retrouver les pièces ouvertes. Ils
  sont donc exemptés de consentement (CNIL, lignes directrices du
  17 septembre 2020), mais doivent être décrits dans l'information. La page
  d'accueil dit déjà que la liste reste sur l'appareil.
- **Sous-traitant de lecture.** Claude (Anthropic, aux États-Unis) ne reçoit
  que les photos des pages du livre, sans métadonnées, et aucune donnée des
  membres.

## À corriger

1. **Aucun moyen d'effacer une pièce (art. 5.1.e et 17).** La conception dit
   que « le professeur peut supprimer la pièce et tout ce qui s'y rattache »,
   mais l'application ne le permet pas. Proposé : « Supprimer la pièce » sur la
   page du professeur, qui efface aussi les membres, votes, distribution,
   notes et photos.
2. **Aucune information des personnes (art. 13).** Rien ne dit qui garde les
   données, pourquoi, combien de temps, ni comment exercer ses droits.
   Proposé : une page « Confidentialité », reliée depuis chaque page, qui
   reprend le tableau ci-dessus en langage simple.
3. **Responsable du traitement à désigner.** **[à valider]** : la troupe (ou
   son association) décide de ce qui est fait des données de ses membres ; le
   responsable de l'application l'héberge pour elle. Selon le choix, il faut un
   contrat de sous-traitance (art. 28) entre eux, et un contact à donner dans
   l'information.
4. **Notes en texte libre.** Un membre peut y écrire une donnée sensible
   (santé, par exemple : « absent pour mon opération »). Proposé : une phrase
   sous le champ, qui rappelle que la note est lue par la troupe une fois
   partagée et qu'elle ne doit pas contenir d'informations de santé.
5. **Destinataire des liens de création gardé pour toujours.** Il disparaîtra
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

Une troupe peut compter des mineurs. Si le traitement repose sur l'activité
de la troupe (intérêt légitime ou adhésion à l'association) plutôt que sur le
consentement, l'article 8 ne s'applique pas. **[à valider]** avec le
responsable du traitement. Le prénom seul, sans photo ni contact, limite ce qu'on apprend
d'eux. L'information doit rester lisible par un enfant.

## Registre (art. 30)

Une petite association peut en être dispensée, mais une fiche suffit :
finalité « préparer un spectacle avec la troupe », personnes concernées
« membres de la troupe et leur professeur », données et durées ci-dessus,
destinataires « la troupe, l'hébergeur, Anthropic pour les photos du livre ».
