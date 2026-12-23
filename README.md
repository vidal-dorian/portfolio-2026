# Portfolio de Dorian Vidal

Site d'une seule page, en **HTML, CSS et JavaScript purs** : aucun framework, aucune dépendance,
aucune étape de build. Ce qui est dans le dépôt est exactement ce qui est mis en ligne.

Le site est un **théâtre de papier découpé** : une scène d'ouverture sur Rodez et sa cathédrale,
puis des feuilles de carton mat qui passent l'une devant l'autre. Chaque projet est une petite
boîte-diorama creusée dans la feuille. La souris tient la lampe : les calques s'écartent d'elle
et les ombres s'allongent à l'opposé.

## Structure du dépôt

| Fichier | Rôle |
|---|---|
| `index.html` | Tout le contenu et tous les dessins (SVG en ligne) : l'ouverture, les sections, puis une fiche `<dialog>` par projet. |
| `style.css` | La mise en forme. Un sommaire en tête de fichier liste ses 10 sections. |
| `script.js` | Les ombres, la lampe, l'ouverture des fiches, le bouton « Copier l'adresse ». |
| `images/` | Captures d'écran des projets, et `papier.webp`, le grain du papier (carreau de 512 px sans raccord). |
| `fonts/` | Londrina Solid (titres) et Alegreya Sans (textes), avec leurs licences. |
| `_headers` | En-têtes HTTP de sécurité, lus par Cloudflare Pages. |

## Voir le site en local

Ouvrir `index.html` dans un navigateur, ou servir le dossier (nécessaire pour « Copier ») :

```bash
python -m http.server 5173
```

## Modifier le contenu

- **Un texte** : dans `index.html`, section par section.
- **Une couleur** : les variables en haut de `style.css`. Dessins et sections les partagent.
- **Une capture** : remplacer le fichier dans `images/`, puis `width` et `height` de sa balise.

### Ajouter un projet

1. Dupliquer un `<article class="projet">` dans la bonne section : titre, texte, technos, et
   `href="#identifiant"`. Les classes `large`, `decale`, `panorama`, `petit`, `moyen` règlent sa place.
2. Dupliquer une fiche `<dialog class="fiche">` avec le même `id`, et raccorder les liens
   « Projet suivant ». Le diorama de l'article y est recopié automatiquement.
3. Mettre à jour « Voir mes 7 projets » dans l'ouverture.

## Comment ça marche

### Un calque

Un élément `[data-stage]` est un petit théâtre. Il contient des `<div class="l">` (un SVG chacun), du fond vers
l'avant, avec deux nombres :

- `data-z` : la profondeur, soit le déplacement en pixels quand la lampe bouge ;
- `data-h` : la hauteur au-dessus du calque précédent, soit la longueur et le flou de l'ombre.

Les formes sont remplies avec un papier : `fill="url(#p-brick)"`. Les papiers sont déclarés en
haut de `index.html` (une couleur, le grain par-dessus). Le dernier calque d'une boîte (`.mat`)
est une feuille percée, de la couleur de la section : c'est elle qui donne l'impression que la
boîte est creusée dans la page.

### Les ombres et la lampe

`script.js` glisse sous chaque calque une copie noire et floue. Quand la souris bouge, il ne
change que deux variables par théâtre visible (`--lx`, `--ly`), dont le CSS tire des `transform`.
Rien n'est redessiné. Sur écran tactile, c'est le défilement qui promène la lampe.

### Les fiches

L'adresse commande : `…/#watchd` ouvre la fiche Watchd. Chaque projet a donc un lien
partageable et le bouton « précédent » referme la fiche.

## Accessibilité et replis

- Navigation complète au clavier, fiches en vrais `<dialog>` (focus retenu, Échap pour fermer).
- Les dessins sont décoratifs et cachés aux lecteurs d'écran.
- Animations réduites (réglage du système) : tout est immobile, les ombres restent.
- Sans JavaScript : ombres fixes, et les fiches s'ouvrent par leur ancre, sans diorama.

Versions récentes de Chrome, Edge, Safari et Firefox (`subgrid`, `:has()`, unités `svh`).

## Sécurité

`_headers` impose une *Content-Security-Policy* stricte : seuls les scripts, styles, polices et
images du site sont acceptés, sans rien en ligne ni chez un tiers. Toute ressource externe
nouvelle doit y être ajoutée, sinon le navigateur la bloque.

## Mise en ligne sur Cloudflare Pages

1. Dans le tableau de bord Cloudflare : *Workers & Pages* → *Create* → *Pages* → *Connect to
   Git*, puis choisir ce dépôt.
2. Réglages de build :
   - *Framework preset* : `None`
   - *Build command* : laisser vide
   - *Build output directory* : `/`
   - *Production branch* : `master`
3. Déployer. Chaque `git push` sur `master` republie ensuite le site.

Après le premier déploiement, vérifier dans les outils de développement du navigateur (onglet
Réseau, requête de la page) que l'en-tête `content-security-policy` est bien présent, et que
la console n'affiche aucune ressource bloquée.

## Crédits

- Conception et développement : Dorian Vidal.
- Polices : [Londrina Solid](https://fonts.google.com/specimen/Londrina+Solid) et
  [Alegreya Sans](https://fonts.google.com/specimen/Alegreya+Sans), sous licence SIL Open Font
  License (textes complets dans `fonts/`).
