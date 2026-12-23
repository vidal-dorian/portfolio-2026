# Portfolio de Dorian Vidal

Site d'une seule page, en **HTML, CSS et JavaScript purs** : aucun framework, aucune
dépendance, aucune étape de build. Ce qui est dans le dépôt est exactement ce qui est mis en
ligne.

Le site est un mur dans une pièce sombre. Le curseur tient une lampe ; les projets sont des
objets posés sur ce mur, et chacun projette son ombre à l'opposé, comme chaque lettre des
grands titres. Un interrupteur en haut à droite allume le plafonnier : version claire
classique, sans ombres.

## Sommaire

- [Structure du dépôt](#structure-du-dépôt)
- [Voir le site en local](#voir-le-site-en-local)
- [Modifier le contenu](#modifier-le-contenu)
- [Ajouter un projet](#ajouter-un-projet)
- [Comment ça marche](#comment-ça-marche)
- [Sécurité](#sécurité)
- [Accessibilité](#accessibilité)
- [Navigateurs](#navigateurs)
- [Mise en ligne sur Cloudflare Pages](#mise-en-ligne-sur-cloudflare-pages)
- [Crédits](#crédits)

## Structure du dépôt

| Fichier | Rôle |
|---|---|
| `index.html` | Tout le contenu : l'accueil (nom, projets, contact), la page « À propos » (à propos, stack, contact), puis une page par projet. |
| `style.css` | Toute la mise en forme et les deux palettes. Un sommaire en tête de fichier liste ses 8 sections. |
| `lumiere.js` | La couche de lumière : lampe, ombres, interrupteur. Ne connaît rien du contenu, seulement trois attributs HTML. |
| `script.js` | Ouverture des pages et bouton « Copier ». |
| `images/` | Captures d'écran des projets. |
| `_headers` | En-têtes HTTP de sécurité, lus par Cloudflare Pages (voir [Sécurité](#sécurité)). |

## Voir le site en local

Le plus simple : ouvrir `index.html` dans un navigateur. Tout fonctionne, sauf le bouton
« Copier », que les navigateurs réservent aux pages servies en `https` ou sur `localhost`
(il affiche alors « Copie impossible »).

Pour un aperçu identique à la version en ligne, servir le dossier avec n'importe quel serveur
de fichiers, par exemple :

```bash
python -m http.server 5173
```

puis ouvrir <http://localhost:5173>. Ce serveur ne sert qu'à l'aperçu : il ne fait pas partie
du site.

## Modifier le contenu

- **Un texte** : tout est dans `index.html`, section par section (chaque section est annoncée
  par un commentaire `<!-- ===== NOM ===== -->`).
- **Les couleurs** : les deux palettes en haut de `style.css`, `:root` (plafonnier) et
  `:root[data-lampe]` (lampe). `--soft` et `--dim` sont les couleurs du texte dans le noir :
  leur garder un contraste d'au moins 4,5 (texte) et 3 (grands titres) avec `--wall`.
- **Le CV** : déposer `cv.pdf` à la racine du dépôt, puis retirer le commentaire autour du lien
  « CV » dans `<header class="bar">` de `index.html`.
- **Une capture d'écran** : remplacer le fichier dans `images/`, puis mettre à jour les
  attributs `width` et `height` de ses balises `<img>` (accueil et page du projet).

## Ajouter un projet

1. **Sur l'accueil** (dans `<section class="projects">`) : dupliquer un bloc
   `<a class="piece">`, avec soit une capture (`<div class="photo" data-ombre>`), soit un schéma
   (`<div class="flow">`, dont chaque `.node` porte `data-ombre`). Lui donner une place dans la
   grille avec une règle `.piece:nth-child(…)` dans `style.css`.
2. **Sa page** (fin du fichier) : dupliquer un bloc `<dialog class="work project">`. Son `id`
   doit être celui du lien de l'accueil, et l'`id` de son `<h2>` celui de `aria-labelledby`.
3. **La chaîne « Projet suivant »** : chaque page pointe vers la suivante, la dernière vers la
   première, par deux liens (barre du haut et bas de page).
4. **Le nombre de projets** dans le bouton « Voir mes 7 projets ».

## Comment ça marche

### La lumière

`lumiere.js` dessine dans un seul `<canvas>`, derrière le contenu. Le HTML lui désigne quoi
éclairer :

| Attribut | Effet |
|---|---|
| `data-ombre` | Le bloc projette l'ombre de son rectangle (une légère rotation CSS est prise en compte). |
| `data-relief` | Chaque lettre du titre projette l'ombre de son contour exact. |
| `data-eclaire` | Pas d'ombre, mais l'élément s'éclaire à l'approche de la lampe. |

Chaque élément reçoit en retour `--lit` (lumière reçue, de 0 à 1, réduite si un autre bloc fait
écran) et `--lx` / `--ly` (position de la lampe chez lui). C'est `style.css` qui en tire les
couleurs : une capture est grise et sombre, sauf là où passe le halo.

La géométrie : la lampe flotte au-dessus du mur, donc un point `P` d'un objet projette son ombre
en `L + (P - L) × k`. Chaque arête qui tourne le dos à la lampe donne un quadrilatère, et leur
réunion fait l'ombre. Le calcul est répété depuis 15 points de l'ampoule, ce qui donne une vraie
pénombre : nette au pied de l'objet, floue au loin. Le contour des lettres est relevé une seule
fois par lettre, en la dessinant hors écran.

Pour rester fluide : le canvas est dessiné à 50 % de la taille de l'écran, la boucle
`requestAnimationFrame` s'arrête dès que plus rien ne bouge, les objets hors de portée sont
ignorés, et si les images ralentissent durablement le calcul passe à 5 points et 40 %.

Réglages utiles : `BULB` (douceur des ombres), les deux `k` dans `draw` (longueur des ombres), et
les paliers du dégradé, juste après (intensité et étendue du halo).

- **Souris** : la lampe suit avec un peu d'inertie. **Doigt** : elle suit le toucher puis revient
  en haut de l'écran. **Clavier** : elle va éclairer l'élément qui a le focus.
- **Plafonnier** : le choix est gardé dans le `localStorage` du navigateur. Un visiteur dont le
  système demande plus de contraste arrive pièce allumée.

### Les pages

Chaque projet a sa page, et « À propos » aussi : un `<dialog class="work">` plein écran.
`script.js` ouvre celle que désigne l'ancre de l'adresse (`…/#watchd`), ou qui contient l'élément
désigné (`…/#contact`). Chaque page a donc un lien partageable, et le bouton « précédent » la
referme. « Projet suivant » remplace l'entrée d'historique : un seul retour ramène à l'accueil,
sur le projet qu'on vient de quitter.

Une page modale recouvre tout le document : à son ouverture, le canvas et l'interrupteur sont
déplacés dedans (`Lumiere.enter`). Le titre et la capture voyagent d'un écran à l'autre avec l'API
[View Transitions](https://developer.mozilla.org/docs/Web/API/View_Transition_API) ; là où elle
n'existe pas, le changement est immédiat.

### Sans JavaScript, sans animations

- **Sans JavaScript** : le site s'affiche en version claire, les pages s'ouvrent par leur ancre.
- **Animations réduites** (réglage du système) : la lampe reste fixe en haut de l'écran, les
  ombres ne bougent qu'avec le défilement.

## Sécurité

Le site est statique : pas de serveur applicatif, pas de base de données, pas de formulaire,
aucune donnée de visiteur traitée, aucun script tiers. Les protections en place :

- **`_headers`** impose une *Content-Security-Policy* stricte : seuls les scripts et images du
  site sont autorisés, plus les feuilles de style et polices de Google Fonts. Aucun script ni
  style en ligne n'est accepté (le HTML n'en contient aucun). Le même fichier interdit
  l'affichage du site dans une iframe et coupe caméra, micro et géolocalisation.
- Les liens externes s'ouvrent avec `rel="noopener"`.
- `script.js` n'injecte jamais de HTML : il crée les éléments un par un et n'écrit que du
  texte.

À savoir si le site évolue :

- **Toute ressource externe nouvelle** (script de mesure d'audience, police, image hébergée
  ailleurs) doit être ajoutée à la *Content-Security-Policy* de `_headers`, sinon le navigateur
  la bloque. C'est aussi vrai pour les options Cloudflare qui injectent un script, comme
  Web Analytics.
- `_headers` n'est lu que par Cloudflare Pages. Sur un autre hébergeur, ces en-têtes sont à
  configurer autrement.
- La police est chargée depuis Google Fonts : le navigateur du visiteur contacte donc Google.
  Pour l'éviter, héberger les fichiers de police dans le dépôt et retirer Google de la
  politique.

## Accessibilité

- Navigation complète au clavier, focus toujours visible.
- Les pages sont de vrais `<dialog>` modaux : focus piégé dedans, fermeture par Échap.
- L'interrupteur est un bouton `role="switch"`.
- Dans le noir comme sous la lampe, les textes gardent un contraste d'au moins 4,5 pour 1, et
  les très grands titres d'au moins 3.
- Les animations respectent le réglage « réduire les animations » du système.

## Navigateurs

Versions récentes de Chrome, Edge, Safari et Firefox. Le site utilise des fonctions CSS de 2023
(`:has()`, `color-mix()`, unités `svh` / `dvh`, propriétés `rotate` / `translate`) : sur un
navigateur plus ancien la mise en page sera dégradée.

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
- Police : [Archivo](https://fonts.google.com/specimen/Archivo), sous licence SIL Open Font
  License, servie par Google Fonts.
