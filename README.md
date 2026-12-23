# Portfolio de Dorian Vidal

Site d'une seule page, sans framework ni étape de build. Ce qui est dans le dépôt est exactement
ce qui est mis en ligne. Il applique le design system **Salle de projection** : une salle noire,
un grand écran courbé par projet, et la couleur de chaque image qui repeint la pièce.

## Structure du dépôt

| Fichier | Rôle |
|---|---|
| `index.html` | Tout le contenu : un `<article>` par écran de la galerie, le contact, « À propos », puis une page détaillée par projet. |
| `site.css` | Ce que le design system ne couvre pas : pages détaillées, réglages pour huit écrans, repli sans JavaScript. |
| `site.js` | Donne les articles au moteur 3D, ouvre les pages selon l'ancre de l'adresse, copie l'adresse mail. |
| `design-system/` | `tokens.css` (couleurs, polices, réglages de la scène), `salle.css` (composants), `salle.js` (moteur), polices. |
| `vendor/three.min.js` | Three.js 0.160, hébergé ici pour ne dépendre d'aucun CDN. |
| `images/salle/` | Une image 3D par écran, en 1600 × 822. |
| `images/` | Captures d'écran, montrées dans les pages détaillées. |
| `outils/scenes.py` | Le script Blender qui calcule les images de la salle. Il ne sert pas au site. |
| `_headers` | En-têtes HTTP de sécurité, lus par Cloudflare. |
| `wrangler.jsonc`, `.assetsignore` | Configuration de la mise en ligne et fichiers exclus. |

`design-system/salle.js` est la copie du moteur d'origine avec quelques ajouts, listés en tête du
fichier. En cas de mise à jour du design system, ils sont à reporter.

## Voir le site en local

```bash
python -m http.server 5173
```

puis ouvrir <http://localhost:5173>. Ouvrir `index.html` directement ne suffit pas : le
navigateur refuse alors de charger les images dans la scène 3D.

## Modifier le contenu

Tout est dans `index.html`. Pour chaque écran de la galerie : `date`, titre, `texte` (deux
phrases, 160 caractères environ), `suite` (affichée dans la vue ouverte) et `technique`.

### Ajouter un projet

1. Dupliquer un `<article>` dans `#projets`. Son lien `href="#identifiant"` désigne la page
   détaillée. La réglette et la barre du haut se mettent à jour toutes seules.
2. Dupliquer un `<dialog class="page">` avec ce même `id`, et adapter `aria-labelledby`.
3. Raccorder les liens « Projet suivant » (un en haut, un en bas de chaque page).
4. Ajouter l'image dans `images/salle/`.

La galerie est prévue pour huit écrans au plus. Elle est pleine : au-delà, retirer un projet ou
prévoir une page liste.

### Les images de la salle

Un sujet net, au centre ou à droite, sans petit texte, avec une palette franche. Deux images
voisines doivent changer nettement la couleur de la pièce. Pour recalculer une scène (Python 3.13) :

```bash
pip install bpy && python outils/scenes.py rugby --final sortie
```

Le résultat est un PNG, à convertir en WebP.

## Comment ça marche

- **Le défilement** est celui de la page. La galerie est haute de plusieurs écrans et la scène
  reste collée ; le moteur traduit la position en déplacement des écrans.
- **« Ouvrir le projet »** redresse l'écran jusqu'au plein cadre. **« Lire le détail »** ouvre la
  page du projet.
- **Les pages** sont des `<dialog>` commandés par l'adresse : `/#watchd` est partageable et le
  bouton « précédent » referme la page.
- **Clavier** : flèches gauche et droite pour changer de projet, Échap pour fermer.

### Les replis

- Sans WebGL : les images sont affichées à plat, tout le reste fonctionne.
- Sans JavaScript : les articles s'affichent en liste et les pages s'ouvrent par leur ancre.
- Animations réduites (réglage du système) : changements immédiats, rien ne flotte.

## Sécurité

Le site est statique. `_headers` impose une *Content-Security-Policy* qui n'autorise que les
fichiers du site : aucun script, style ou police externe, et rien en ligne dans le HTML. Toute
ressource externe ajoutée plus tard (mesure d'audience, Web Analytics…) doit y être déclarée.

## Mise en ligne sur Cloudflare

Le site est un Worker Cloudflare qui ne sert que des fichiers. Chaque `git push` sur `master` le
republie, et chaque branche reçoit une adresse d'aperçu. `wrangler.jsonc` contient la
configuration ; `.assetsignore` liste ce qui ne doit pas être mis en ligne (`.git`, `outils/`…).

## Crédits

- Conception et développement : Dorian Vidal.
- [Three.js](https://threejs.org/), licence MIT (`vendor/three.LICENSE`).
- Polices Hanken Grotesk et IBM Plex Mono, licence SIL Open Font License.
