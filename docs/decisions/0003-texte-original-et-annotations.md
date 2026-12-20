# 0003 – Le texte d'origine et des annotations

Statut : acceptée (2026-12-20)

## Contexte

Le professeur coupe des scènes et des répliques, puis change parfois d'avis.
Les membres attachent des notes au texte.

## Décision

Le texte d'origine est conservé, découpé en scènes et en répliques qui gardent
chacune un identifiant stable. Les coupes, les notes, les votes et la
distribution s'y rattachent. La version adaptée est calculée, jamais
enregistrée à part.

## Conséquences

- Rétablir un passage consiste à retirer la coupe.
- Les notes d'un passage coupé sont conservées et reviennent avec lui.
- Les identifiants doivent survivre à la correction d'une erreur de lecture :
  on corrige une réplique en place, on ne réimporte pas tout le texte.
- Le fichier Imparato devient un format d'import et d'export, et non plus
  l'endroit où vit la pièce. Il peut porter les coupes, barrées entre
  parenthèses (règles du skill `imparato-markdown`), mais pas les notes, les
  votes ni la distribution.
