'use strict';

/**
 * Portfolio de Dorian Vidal : relie le contenu d'index.html au design system.
 *   1. Galerie   lit les <article> de #projets et les donne au moteur 3D (design-system/salle.js)
 *   2. Pages     ouvre et ferme les <dialog> selon l'ancre de l'adresse
 *   3. Contact   bouton « Copier l'adresse »
 * Chargé avec defer, après Three.js et le moteur : le DOM est complet.
 */

// ============================================
// 1. GALERIE
// ============================================

const racine = document.getElementById('projets');
const texte = (article, selecteur) => article.querySelector(selecteur)?.textContent.trim() ?? '';

/** Un projet par article, dans l'ordre du HTML. Les champs sont ceux attendus par le moteur. */
const projets = [...racine.querySelectorAll('article')].map(article => {
    const lien = article.querySelector('a');
    const projet = {
        nom: texte(article, 'h1, h2'),
        date: texte(article, '.date'),
        texte: texte(article, '.texte'),
        technique: texte(article, '.technique'),
        suite: texte(article, '.suite'),
        image: article.querySelector('img').getAttribute('src'),
        ancre: lien.hash,
    };
    // Le premier écran présente la personne : il mène aux projets au lieu de s'ouvrir.
    if ('principal' in article.dataset) {
        projet.principal = true;
        projet.repere = 'Présentation';
        projet.action = { libelle: 'Voir les projets', faire: () => galerie.aller(1) };
    } else {
        projet.detail = { libelle: lien.textContent.trim(), lien: lien.hash };
    }
    return projet;
});

racine.classList.remove('repli');
const galerie = SalleProjection.galerie(racine, {
    marque: 'Dorian Vidal',
    accueil: '#projets',
    liens: [{ libelle: 'À propos', lien: '#a-propos' }],
    contact: { libelle: 'Contact', lien: '#contact' },
    mention: 'Images : illustrations 3D',
    projets,
});

// ============================================
// 2. PAGES
// ============================================

// L'adresse commande : #watchd ouvre la page de Watchd, #competences ouvre « À propos » à la
// bonne hauteur. Chaque page a donc un lien partageable, et le bouton « précédent » la referme.

const cible = () => document.getElementById(decodeURIComponent(location.hash.slice(1)));

/** Vrai si une entrée d'historique « sans page » précède la page ouverte. */
let depuisGalerie = false;

/** Derrière une page, la salle se place sur le même projet : on le retrouve en fermant. */
function accompagner(page) {
    const rang = projets.findIndex(projet => projet.detail && projet.ancre === '#' + page.id);
    if (rang > 0) galerie.aller(rang, true);
}

/** Ouvre la page désignée par l'adresse et ferme l'autre. */
function synchroniser() {
    const element = cible();
    const page = element?.closest('dialog.page') ?? null;
    const ouverte = document.querySelector('dialog.page[open]');

    if (ouverte && ouverte !== page) ouverte.close();
    if (!page) {
        depuisGalerie = false;
        // Le retour arrière a pu remettre l'ancien défilement : on se recale sur le projet quitté.
        if (ouverte && !element) accompagner(ouverte);
        return;
    }
    if (ouverte !== page) {
        page.showModal();
        page.focus({ preventScroll: true });
        page.scrollTop = 0;
        accompagner(page);
    }
    if (element !== page) element.scrollIntoView();
}

/** Referme la page ouverte en retirant son ancre de l'adresse. */
function refermer() {
    if (depuisGalerie) return history.back();
    history.replaceState(null, '', location.pathname + location.search);
    synchroniser();
}

document.addEventListener('click', event => {
    const lien = event.target.closest('a[href^="#"]');
    if (!lien || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const dansPage = lien.closest('dialog.page');
    const versPage = document.getElementById(lien.hash.slice(1))?.closest('dialog.page');

    if (dansPage && lien.hash === '#projets') {
        event.preventDefault();
        refermer();
    } else if (dansPage) {
        // D'une page à l'autre, on remplace l'entrée d'historique : un seul retour suffit.
        event.preventDefault();
        location.replace(lien.hash);
    } else if (versPage) {
        depuisGalerie = true;
    }
});

document.querySelectorAll('dialog.page').forEach(page => {
    page.tabIndex = -1;
    page.addEventListener('cancel', event => {
        event.preventDefault();
        refermer();
    });
});

addEventListener('hashchange', synchroniser);
synchroniser();
// La galerie vient de donner sa hauteur à la page : une arrivée sur #contact est à recaler.
if (location.hash === '#contact') cible().scrollIntoView();

// ============================================
// 3. CONTACT
// ============================================

// L'API presse-papiers n'existe qu'en https ou sur localhost, et peut être refusée.
const copier = document.querySelector('.copier');
const libelle = copier.textContent;
copier.addEventListener('click', async () => {
    try {
        await navigator.clipboard.writeText(document.querySelector('.mail').textContent);
        copier.textContent = 'Adresse copiée';
    } catch {
        copier.textContent = 'Copie impossible';
    }
    setTimeout(() => { copier.textContent = libelle; }, 1800);
});
