'use strict';

/**
 * Portfolio de Dorian Vidal : comportements de la page.
 *
 * Tout le contenu est dans index.html et le site reste lisible sans ce fichier (les pages
 * s'ouvrent par leur ancre). La lumière et les ombres sont à part, dans lumiere.js.
 *   1. Pages    ouverture / fermeture des <dialog> à partir de l'ancre de l'adresse
 *   2. Copier   le bouton de l'adresse mail
 *
 * Chargé avec l'attribut defer : le DOM est complet quand ce code s'exécute.
 */

/** Vrai si le visiteur a demandé à son système de réduire les animations. */
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const $ = selector => document.querySelector(selector);
const pieces = [...document.querySelectorAll('.piece')];
const works = [...document.querySelectorAll('dialog.work')];

// ============================================
// 1. PAGES
// ============================================

// Chaque projet, et « À propos », est un <dialog class="work"> ouvert quand l'adresse désigne
// son #id ou celui d'un élément qu'il contient (#contact ouvre « À propos » à la bonne
// hauteur). Passer par l'adresse donne à chaque page un lien partageable et fait fonctionner
// le bouton « précédent » du navigateur, sans routeur : l'adresse commande, syncWork exécute.

/**
 * Élément désigné par une ancre.
 * @param {string} hash  ancre avec son #, par exemple « #watchd »
 * @returns {HTMLElement|null}
 */
const anchorAt = hash => document.getElementById(decodeURIComponent(hash.slice(1)));

/**
 * Page désignée par une ancre : celle qui porte cet id, ou qui contient l'élément qui le porte.
 * @param {string} hash
 * @returns {HTMLDialogElement|null}
 */
const workAt = hash => anchorAt(hash)?.closest('dialog.work') ?? null;

/**
 * Projet de l'accueil qui mène à une page (aucun pour « À propos »).
 * @param {HTMLDialogElement} work
 * @returns {HTMLAnchorElement|undefined}
 */
const pieceOf = work => pieces.find(piece => piece.hash === '#' + work.id);

/** Vrai si une partie d'un projet est visible à l'écran. */
function onScreen(piece) {
    const { top, bottom } = piece.getBoundingClientRect();
    return bottom > 0 && top < innerHeight;
}

/**
 * Vrai si la page ouverte l'a été depuis l'accueil : il y a alors une entrée d'historique
 * « sans page » juste avant. Faux si le visiteur est arrivé directement sur l'adresse d'une page.
 */
let openedFromHome = false;

/**
 * Applique un changement d'écran. Là où le navigateur le permet, il photographie l'avant et
 * l'après et anime les éléments qui portent le même view-transition-name (voir la fin de
 * style.css) : c'est ce qui fait voyager le titre et la capture quand un projet s'ouvre.
 * La classe .vt, posée sur un projet pour l'occasion, est retirée à la fin.
 * @param {() => void} update  le changement à appliquer
 */
function transition(update) {
    const cleanUp = () => pieces.forEach(piece => piece.classList.remove('vt'));
    if (reduceMotion || !document.startViewTransition) {
        update();
        return cleanUp();
    }
    const viewTransition = document.startViewTransition(update);
    // Le navigateur saute l'animation si l'onglet est masqué ou la fenêtre redimensionnée en
    // cours de route : le changement est appliqué quand même, il n'y a rien à signaler.
    viewTransition.ready.catch(() => {});
    viewTransition.finished.then(cleanUp, cleanUp);
}

/**
 * Aligne les pages sur l'adresse : ouvre celle que l'ancre désigne, ferme l'autre.
 * @param {HashChangeEvent} [event]  absent lors de l'appel initial et des appels directs
 */
function syncWork(event) {
    const anchor = anchorAt(location.hash);
    const target = anchor?.closest('dialog.work') ?? null;
    const opened = works.find(work => work.open) ?? null;

    if (!target) openedFromHome = false;
    else if (event && !workAt(new URL(event.oldURL).hash)) openedFromHome = true;

    if (target === opened) {
        // Rien à ouvrir ni à fermer. S'il y a une page, c'est un lien interne à celle-ci : on
        // la place sur l'élément visé (son début, si c'est la page elle-même).
        if (anchor === target) target?.scrollTo({ top: 0 });
        else anchor?.scrollIntoView();
        return;
    }

    // Point de départ de la transition, à désigner avant de la lancer : le projet cliqué, s'il
    // est à l'écran. Entre deux pages, c'est le titre « projet suivant » (classe .going).
    const piece = target && pieceOf(target);
    if (!opened && piece && onScreen(piece)) piece.classList.add('vt');

    transition(() => {
        pieces.forEach(item => item.classList.remove('vt'));
        if (opened) {
            opened.close();
            opened.classList.remove('going');
        }
        if (!target) {
            // Retour à l'accueil, sur le projet qu'on vient de quitter : ce n'est pas forcément
            // celui par lequel on est entré, « projet suivant » a pu en faire défiler d'autres.
            const last = pieceOf(opened);
            if (last && !onScreen(last)) last.scrollIntoView({ block: 'center', behavior: 'instant' });
            last?.classList.add('vt');
            Lumiere.enter();
            return;
        }
        target.showModal();
        // Le focus va sur la page elle-même plutôt que sur son premier bouton : pas de contour
        // surprise sur « Retour », et Tab commence bien en haut.
        target.focus({ preventScroll: true });
        target.scrollTo({ top: 0, behavior: 'instant' });
        if (anchor !== target) anchor.scrollIntoView({ behavior: 'instant' });
        Lumiere.enter(target);   // une page modale couvre tout : la lampe y entre avec le visiteur
    });
}

/** Referme la page ouverte en retirant son ancre de l'adresse ; syncWork fait le reste. */
function leaveWork() {
    // Revenir en arrière retire l'ancre et déclenche syncWork. Sans entrée précédente (arrivée
    // directe sur une page), on nettoie l'adresse nous-mêmes.
    if (openedFromHome) return history.back();
    history.replaceState(null, '', location.pathname + location.search);
    syncWork();
}

works.forEach(work => {
    work.tabIndex = -1;   // la page peut recevoir le focus à son ouverture (syncWork)

    // Échap : on passe par l'adresse, comme pour « Retour », au lieu de laisser le navigateur
    // fermer le <dialog> sans transition.
    work.addEventListener('cancel', event => {
        event.preventDefault();
        leaveWork();
    });

    // Liens internes d'une page.
    work.addEventListener('click', event => {
        const link = event.target.closest('a[href^="#"]');
        if (!link) return;
        event.preventDefault();
        // « Retour » pointe vers #projets pour fonctionner sans JavaScript ; ici on referme.
        if (!workAt(link.hash)) return leaveWork();
        // « Projet suivant » : son bandeau devient le point de départ de la transition.
        work.classList.toggle('going', link.matches('.next'));
        // On remplace l'entrée d'historique au lieu d'en empiler une par page : un seul retour
        // arrière suffit toujours pour revenir à l'accueil.
        if (link.hash === location.hash) syncWork();
        else location.replace(link.hash);
    });
});

addEventListener('hashchange', syncWork);
// Arrivée directe sur l'adresse d'une page : une fois lumiere.js prêt, au même événement.
addEventListener('DOMContentLoaded', () => { if (workAt(location.hash)) syncWork(); });

// ============================================
// 2. COPIER
// ============================================

// Bouton « Copier » de l'adresse mail. L'API presse-papiers n'existe qu'en contexte sécurisé
// (https ou localhost) et peut être refusée : on le dit au lieu d'échouer en silence.
const copyButton = $('.copy');
copyButton.addEventListener('click', async () => {
    let feedback = 'Copié ✓';
    try {
        await navigator.clipboard.writeText($('.mail a').textContent);
    } catch {
        feedback = 'Copie impossible';
    }
    copyButton.textContent = feedback;
    setTimeout(() => { copyButton.textContent = 'Copier'; }, 1500);
});
