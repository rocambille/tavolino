// What Tavolino keeps about people, why, how long, who sees it and whom to
// ask, in words a child can read (docs/rgpd.md). Nobody is named: whoever
// runs the app gave the teacher the creation link, so the teacher can reach
// them. Each sentence says what the code does, nothing it might do.

import { renderLayout } from './html.ts';
import { MEMBER_COOKIE_DAYS } from './http.ts';

export function renderPrivacyPage(): string {
  return renderLayout(
    'Confidentialité · Tavolino',
    `<h1>Confidentialité</h1>
<p>Tavolino sert à préparer un spectacle avec sa troupe. Voici ce qu’il garde
sur vous, pourquoi, combien de temps, et comment le changer.</p>

<h2>Qui s’en occupe</h2>
<p>Tavolino est mis à disposition de votre troupe par la personne qui le fait
fonctionner : c’est elle qui a donné à votre professeur le lien pour créer la
pièce. Pour une question, ou pour exercer vos droits, adressez-vous à votre
professeur : il transmettra.</p>

<h2>Ce qui est gardé</h2>
<ul>
<li>Votre prénom, que le professeur ajoute à la troupe. Ni nom de famille, ni
adresse e-mail, ni numéro de téléphone, ni photo de vous.</li>
<li>Vos votes, et les rôles que vous jouez.</li>
<li>Vos notes de répétition.</li>
<li>Le jour où la pièce a été ouverte pour la dernière fois.</li>
<li>Les photos des pages du livre, envoyées par le professeur. Le lieu, la
date et le téléphone enregistrés dans chaque photo en sont retirés ; son nom
de fichier est gardé pour ranger les pages, et peut contenir la date.</li>
</ul>
<p>Pas de publicité, pas de mesure d’audience.</p>

<h2>Pourquoi</h2>
<p>Pour préparer le spectacle : lire la pièce, voter, distribuer les rôles,
noter ce qu’on répète. C’est l’intérêt légitime de la troupe (article 6.1.f du
RGPD) : votre accord n’est pas demandé, mais vous pouvez demander à ne plus
figurer dans la troupe.</p>

<h2>Qui le voit</h2>
<ul>
<li>La troupe voit les prénoms, la distribution, et qui a voté quoi tant que
les votes sont ouverts.</li>
<li>Une note n’est vue que par vous et par le professeur, sauf si vous la
partagez avec la troupe.</li>
<li>Les photos ne s’ouvrent qu’avec le lien du professeur.</li>
<li>Claude, d’Anthropic, aux États-Unis, lit les photos des pages du livre pour
en tirer le texte. Il ne reçoit rien d’autre : aucune donnée sur la
troupe.</li>
<li>Le serveur qui reçoit les connexions peut en tenir un journal (adresse
IP, page demandée), pour la sécurité.</li>
</ul>

<h2>Combien de temps</h2>
<ul>
<li>Quand personne n’a ouvert la pièce depuis un an, sa troupe est effacée :
prénoms, votes, distribution et notes. Le texte de la pièce reste.</li>
<li>Le professeur peut vous retirer de la troupe : votre prénom part avec vos
votes, vos rôles et vos notes.</li>
<li>Le professeur peut supprimer la pièce : tout part avec elle, photos
comprises.</li>
<li>Vous supprimez vos notes quand vous voulez.</li>
</ul>

<h2>Sur votre appareil</h2>
<ul>
<li>Une fois votre prénom choisi, ou votre lien personnel ouvert, un cookie
vous reconnaît sur cet appareil. Il dure ${MEMBER_COOKIE_DAYS} jours, comptés de nouveau
chaque fois que vous ouvrez la pièce ou les votes.</li>
<li>La liste «&nbsp;Vos pièces&nbsp;» reste dans ce navigateur : elle n’est
jamais envoyée au serveur. «&nbsp;Retirer&nbsp;» en enlève une pièce.</li>
</ul>
<p>Les deux servent seulement à ce que vous demandez : ils n’ont pas besoin de
votre accord.</p>

<h2>Vos droits</h2>
<ul>
<li>Voir : la page des votes montre vos rôles, et vos votes tant qu’ils
sont ouverts ; la pièce montre vos notes.</li>
<li>Corriger ou effacer : changez vos votes, supprimez vos notes. Pour le
reste, ou pour ne plus figurer dans la troupe, demandez-le à votre
professeur.</li>
<li>Si votre demande reste sans réponse, vous pouvez vous plaindre à la CNIL :
<a href="https://www.cnil.fr/fr/plaintes">cnil.fr/fr/plaintes</a>.</li>
</ul>`,
  );
}
