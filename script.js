'use strict';

/**
 * Portfolio de Dorian Vidal : comportements de la page.
 *   1. Ombres     sous chaque calque de papier, une copie noire et floue
 *   2. Lampe      la souris tient la lumière : calques et ombres s'écartent d'elle
 *   3. Fiches     ouverture des <dialog> à partir de l'ancre de l'adresse
 *   4. Bouton « Copier l'adresse »
 * Sans ce fichier, tout reste lisible : ombres fixes, fiches ouvertes par leur ancre.
 */

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];

// ============================================
// 1. OMBRES
// ============================================

/** Donne à chaque calque d'un théâtre sa profondeur, et son ombre juste derrière lui. */
function castShadows(stage) {
    $$('.l', stage).forEach(layer => {
        layer.style.setProperty('--z', layer.dataset.z);
        layer.style.setProperty('--h', layer.dataset.h);
        if (layer.dataset.h === '0') return;   // le fond ne porte pas d'ombre
        const shadow = layer.cloneNode(true);
        shadow.classList.add('ombre');
        layer.before(shadow);
    });
}
$$('[data-stage]').forEach(castShadows);

// Le titre : chaque lettre est un morceau de carton un peu de travers. Le texte entier reste
// lisible par les lecteurs d'écran grâce à aria-label ; les lettres sont décoratives.
const title = $('.titre');
title.setAttribute('aria-label', title.textContent.replace(/\s+/g, ' ').trim());
const TILTS = [-2.5, 2, -1, 3, -2, 1.5, 2.5, -2, 1, -3, 2];
let rank = 0;
$$('.mot', title).forEach(word => {
    const letters = [...word.textContent].map(character => {
        const letter = document.createElement('i');
        const tilt = TILTS[rank++ % TILTS.length];
        letter.textContent = character;
        letter.style.setProperty('--r', tilt + 'deg');
        letter.style.setProperty('--y', tilt * .008 + 'em');
        return letter;
    });
    const shadow = document.createElement('span');
    shadow.className = 'portee';
    const ink = document.createElement('span');
    ink.append(...letters.map(letter => letter.cloneNode(true)));
    shadow.append(ink);
    word.ariaHidden = 'true';
    word.replaceChildren(shadow, ...letters);
});

// ============================================
// 2. LAMPE
// ============================================

// Position de la lampe dans la fenêtre, de 0 à 1. Au repos elle est en bas à droite, comme une
// rampe de théâtre : les ombres remontent sur les feuilles de derrière.
const REST = { x: .7, y: .95 };
const lamp = { ...REST };
const target = { ...REST };
const visible = new Set();
const theatre = $('.theatre');
let frame = 0;

const clamp = value => Math.max(-1, Math.min(1, value));

/** Éclaire un théâtre : la lampe vue depuis son centre. */
function light(stage) {
    const box = stage.getBoundingClientRect();
    stage.style.setProperty('--lx', clamp(lamp.x * 2 - (box.left + box.width / 2) / innerWidth * 2).toFixed(3));
    stage.style.setProperty('--ly', clamp((lamp.y - (box.top + box.height / 2) / innerHeight) * 1.6).toFixed(3));
}

/** Une image : la lampe rejoint sa cible en douceur, puis la boucle s'arrête d'elle-même. */
function draw() {
    lamp.x += (target.x - lamp.x) * .09;
    lamp.y += (target.y - lamp.y) * .09;
    visible.forEach(light);
    if (!reduceMotion.matches) theatre.style.setProperty('--s', Math.min(1, scrollY / innerHeight).toFixed(3));
    const moving = Math.abs(target.x - lamp.x) + Math.abs(target.y - lamp.y) > .001;
    frame = moving ? requestAnimationFrame(draw) : 0;
}
const wake = () => { frame ||= requestAnimationFrame(draw); };

const watcher = new IntersectionObserver(entries => {
    entries.forEach(({ target: stage, isIntersecting }) => {
        if (isIntersecting) visible.add(stage);
        else visible.delete(stage);
        stage.classList.toggle('vu', isIntersecting);
        if (isIntersecting) light(stage);
    });
}, { rootMargin: '10%' });
$$('[data-stage]').forEach(stage => watcher.observe(stage));

if (!reduceMotion.matches) {
    addEventListener('pointermove', event => {
        if (event.pointerType !== 'mouse') return;
        target.x = event.clientX / innerWidth;
        target.y = event.clientY / innerHeight;
        wake();
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', () => { Object.assign(target, REST); wake(); });
    addEventListener('scroll', () => {
        // Au doigt, pas de souris : c'est le défilement qui promène la lampe de gauche à droite.
        if (matchMedia('(hover: none)').matches) target.x = .5 + Math.sin(scrollY / innerHeight * 1.6 + .5) * .5;
        wake();
    }, { passive: true });
    addEventListener('resize', wake);
}

// ============================================
// 3. FICHES
// ============================================

// L'adresse commande : #watchd ouvre la fiche Watchd. Chaque projet a donc un lien
// partageable, et le bouton « précédent » du navigateur referme la fiche.
const sheets = $$('dialog.fiche');
const sheetAt = hash => sheets.find(sheet => '#' + sheet.id === hash) ?? null;
/** Vrai si la fiche a été ouverte depuis la page : revenir en arrière suffit à la fermer. */
let openedFromPage = false;

/** Copie dans la fiche le diorama du projet. Les ombres et les réglages viennent avec. */
function buildScene(sheet) {
    const slot = $('.fiche-scene', sheet);
    if (slot.firstChild) return;
    const box = $(`.legende a[href="#${sheet.id}"]`).closest('.projet').querySelector('.box').cloneNode(true);
    // Le passe-partout (.mat) prend la couleur du papier de la fiche.
    $$('.mat:not(.ombre) path', box).forEach(path => path.setAttribute('fill', 'url(#p-paper)'));
    slot.append(box);
    watcher.observe(box);
}

function syncSheet(event) {
    const wanted = sheetAt(location.hash);
    const opened = sheets.find(sheet => sheet.open) ?? null;
    if (!wanted) openedFromPage = false;
    else if (event && !sheetAt(new URL(event.oldURL).hash)) openedFromPage = true;
    if (wanted === opened) return;
    opened?.close();
    if (!wanted) return;
    buildScene(wanted);
    wanted.showModal();
    wanted.focus({ preventScroll: true });
    wanted.scrollTop = 0;
}

function leaveSheet() {
    if (openedFromPage) return history.back();
    history.replaceState(null, '', location.pathname + location.search);
    syncSheet();
}

sheets.forEach(sheet => {
    sheet.tabIndex = -1;
    sheet.addEventListener('cancel', event => { event.preventDefault(); leaveSheet(); });
    sheet.addEventListener('scroll', wake, { passive: true });
    sheet.addEventListener('click', event => {
        if (event.target === sheet) {
            // Un clic sur le voile, en dehors de la feuille, la referme.
            const box = sheet.getBoundingClientRect();
            const outside = event.clientX < box.left || event.clientX > box.right || event.clientY < box.top;
            if (outside) leaveSheet();
            return;
        }
        const link = event.target.closest('a[href^="#"]');
        if (!link) return;
        event.preventDefault();
        // « Projet suivant » remplace l'adresse : un seul retour ramène toujours à la page.
        if (sheetAt(link.hash)) location.replace(link.hash);
        else leaveSheet();
    });
});
addEventListener('hashchange', syncSheet);
syncSheet();

// ============================================
// 4. COPIER L'ADRESSE
// ============================================

// Le presse-papiers n'existe qu'en https ou sur localhost et peut être refusé : on le dit.
const copyButton = $('.copier');
copyButton.addEventListener('click', async () => {
    const label = "Copier l'adresse";
    try {
        await navigator.clipboard.writeText($('.mail a').textContent);
        copyButton.textContent = 'Adresse copiée';
    } catch {
        copyButton.textContent = 'Copie impossible';
    }
    setTimeout(() => { copyButton.textContent = label; }, 1800);
});
