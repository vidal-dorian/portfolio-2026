'use strict';

/**
 * Lumière : la couche « clair-obscur » du site, indépendante du reste.
 *
 * Une lampe suit la souris (ou le doigt, ou l'élément qui a le focus au clavier) et tout ce qui
 * est posé sur le mur projette une ombre à l'opposé. Le HTML désigne les obstacles :
 *   data-ombre     un bloc : son rectangle, même légèrement tourné (propriété CSS rotate)
 *   data-relief    un titre : le contour exact de chacune de ses lettres
 *   data-eclaire   pas d'ombre, mais l'élément réagit à la lumière
 * Tous reçoivent trois variables CSS : --lx et --ly (position de la lampe dans l'élément) et
 * --lit (lumière reçue, de 0 à 1). style.css en fait ce qu'il veut.
 *
 * Principe. La lampe flotte au-dessus du mur ; un point P d'un obstacle projette son ombre en
 * L + (P - L) × k, où k dépend de la hauteur de l'obstacle. Chaque arête qui tourne le dos à la
 * lampe donne ainsi un quadrilatère d'ombre, et leur réunion est l'ombre de l'obstacle. On
 * recommence depuis plusieurs points répartis sur la surface de l'ampoule : les ombres se
 * superposent là où aucun ne passe, et leurs bords deviennent flous en s'éloignant (pénombre).
 *
 * Ce fichier est chargé sans defer, dans le <head> : l'attribut data-lampe, qui choisit la
 * palette sombre, doit être posé avant le premier affichage. Sans JavaScript, le site reste
 * donc dans sa version claire.
 */
const Lumiere = (() => {
    const html = document.documentElement;
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

    /** Rayon de l'ampoule, en pixels : plus elle est grosse, plus les ombres sont douces. */
    const BULB = 15;
    /** Qualités de rendu, de la meilleure à la plus légère. 255 doit être divisible par rays. */
    const QUALITY = [{ rays: 15, scale: .5 }, { rays: 5, scale: .4 }];

    // --- Interrupteur : lampe (sombre) ou plafonnier (clair) ---

    // Le stockage peut être refusé (navigation privée, cookies bloqués) : on s'en passe alors.
    const memory = {
        get() { try { return localStorage.getItem('plafonnier'); } catch { return null; } },
        set(value) { try { localStorage.setItem('plafonnier', value); } catch { /* tant pis */ } },
    };
    const saved = memory.get();
    // Sans choix enregistré, un visiteur qui demande plus de contraste arrive pièce allumée.
    let ceiling = saved ? saved === 'oui'
        : matchMedia('(prefers-contrast: more), (forced-colors: active)').matches;
    html.toggleAttribute('data-lampe', !ceiling);

    let room, canvas, ctx, button;
    const mask = document.createElement('canvas');   // les ombres, accumulées rayon par rayon
    const maskCtx = mask.getContext('2d');

    let quality = 0;
    let width = 0, height = 0, reach = 0;

    const lamp = { x: 0, y: 0, power: 0 };
    const target = { x: 0, y: 0 };

    /** Obstacles et surfaces de l'écran courant : { el, block, angle, letters, lit }. */
    let things = [];

    // --- Contour des lettres ---

    const glyphs = new Map();
    const GLYPH = 200;   // corps, en pixels, auquel les lettres sont dessinées pour être suivies

    /** Simplifie une ligne (Douglas-Peucker) : garde les points qui s'écartent de la corde. */
    function simplify(points, tolerance) {
        const [a, b] = [points[0], points.at(-1)];
        const length = Math.hypot(b[0] - a[0], b[1] - a[1]);
        let far = 0, index = 0;
        for (let i = 1; i < points.length - 1; i++) {
            const [x, y] = points[i];
            const gap = length
                ? Math.abs((b[0] - a[0]) * (a[1] - y) - (a[0] - x) * (b[1] - a[1])) / length
                : Math.hypot(x - a[0], y - a[1]);
            if (gap > far) [far, index] = [gap, i];
        }
        if (far <= tolerance) return [a, b];
        return [...simplify(points.slice(0, index + 1), tolerance).slice(0, -1), ...simplify(points.slice(index), tolerance)];
    }

    /**
     * Contours d'une lettre, en em, origine sur la ligne de base. On la dessine, on relève les
     * côtés de pixels qui séparent le plein du vide, toujours dans le même sens (le plein à
     * droite), puis on les enchaîne en boucles.
     */
    function trace(letter, font) {
        const key = font + letter;
        if (glyphs.has(key)) return glyphs.get(key);
        const size = GLYPH * 2, ox = GLYPH / 2, oy = GLYPH * 1.4;
        const board = document.createElement('canvas');
        board.width = board.height = size;
        const pen = board.getContext('2d', { willReadFrequently: true });
        pen.font = font;
        pen.fillText(letter, ox, oy);
        const ascent = pen.measureText(letter).fontBoundingBoxAscent / GLYPH;
        const data = pen.getImageData(0, 0, size, size).data;
        const full = (x, y) => x >= 0 && y >= 0 && x < size && y < size && data[(y * size + x) * 4 + 3] > 127;

        const next = new Map();
        const side = (x1, y1, x2, y2) => {
            const from = y1 * (size + 1) + x1;
            if (!next.has(from)) next.set(from, []);
            next.get(from).push([x2, y2]);
        };
        for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
            if (!full(x, y)) continue;
            if (!full(x, y - 1)) side(x, y, x + 1, y);
            if (!full(x + 1, y)) side(x + 1, y, x + 1, y + 1);
            if (!full(x, y + 1)) side(x + 1, y + 1, x, y + 1);
            if (!full(x - 1, y)) side(x, y + 1, x, y);
        }

        const loops = [];
        for (const start of next.keys()) {
            const loop = [];
            let at = start;
            while (next.get(at)?.length) {
                const point = next.get(at).pop();
                loop.push(point);
                at = point[1] * (size + 1) + point[0];
            }
            if (loop.length < 8) continue;
            // Une boucle n'a pas de bouts : on la coupe en deux avant de la simplifier.
            const half = loop.length >> 1;
            const line = [...simplify(loop.slice(0, half + 1), 1.1).slice(0, -1), ...simplify([...loop.slice(half), loop[0]], 1.1)];
            loops.push(line.map(([x, y]) => [(x - ox) / GLYPH, (y - oy) / GLYPH]));
        }
        const glyph = { loops, ascent };
        glyphs.set(key, glyph);
        return glyph;
    }

    /** Contours de toutes les lettres d'un titre, en pixels depuis son coin haut gauche. */
    function outline(el) {
        const style = getComputedStyle(el);
        const size = parseFloat(style.fontSize);
        const font = `${style.fontWeight} ${GLYPH}px ${style.fontFamily}`;
        const box = el.getBoundingClientRect();
        const lines = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        const range = document.createRange();
        while (walker.nextNode()) {
            const node = walker.currentNode;
            [...node.data].forEach((letter, index) => {
                if (!letter.trim()) return;
                range.setStart(node, index);
                range.setEnd(node, index + 1);
                const rect = range.getBoundingClientRect();
                const glyph = trace(letter, font);
                const x = rect.left - box.left, y = rect.top - box.top + glyph.ascent * size;
                glyph.loops.forEach(loop => lines.push(loop.map(([gx, gy]) => [x + gx * size, y + gy * size])));
            });
        }
        return lines;
    }

    // --- Mesures ---

    /** Relève tout ce qui a une forme fixe. À refaire si la mise en page change. */
    function measure() {
        width = room.clientWidth;   // sans la barre de défilement
        height = room.clientHeight;
        reach = Math.max(560, Math.hypot(width, height) * .52);
        const { scale } = QUALITY[quality];
        for (const surface of [canvas, mask]) {
            surface.width = Math.ceil(width * scale);
            surface.height = Math.ceil(height * scale);
        }
        const root = room.parentElement;
        things = [...root.querySelectorAll('[data-ombre], [data-relief], [data-eclaire]')]
            // Depuis l'accueil, on ne compte pas le contenu des pages fermées.
            .filter(el => el.closest('dialog') === (root === document.body ? null : root) && el.offsetWidth)
            .map(el => ({
                el,
                block: 'ombre' in el.dataset,
                angle: (parseFloat(getComputedStyle(el).rotate) || 0) * Math.PI / 180,
                letters: 'relief' in el.dataset ? outline(el) : null,
                lit: 0,
            }));
    }

    /** Place un obstacle à l'écran : son rectangle visible et ses contours en coordonnées d'écran. */
    function locate(thing) {
        const rect = thing.el.getBoundingClientRect();
        thing.rect = rect;
        if (thing.letters) {
            thing.lines = thing.letters.map(line => line.map(([x, y]) => [x + rect.left, y + rect.top]));
        } else if (thing.block) {
            const cx = (rect.left + rect.right) / 2, cy = (rect.top + rect.bottom) / 2;
            const w = thing.el.offsetWidth / 2, h = thing.el.offsetHeight / 2;
            const cos = Math.cos(thing.angle), sin = Math.sin(thing.angle);
            thing.lines = [[[-w, -h], [w, -h], [w, h], [-w, h]].map(([x, y]) => [cx + x * cos - y * sin, cy + x * sin + y * cos])];
        }
    }

    // --- Rendu ---

    /** Distance de la lampe à un rectangle, 0 si elle est au-dessus. */
    const gapTo = (left, top, right, bottom) => Math.hypot(
        Math.max(left - lamp.x, 0, lamp.x - right),
        Math.max(top - lamp.y, 0, lamp.y - bottom));

    /** Vrai si le segment de la lampe au point (x, y) traverse le rectangle. */
    function blocks({ left, top, right, bottom }, x, y) {
        const dx = x - lamp.x, dy = y - lamp.y;
        const tx1 = (left - lamp.x) / dx, tx2 = (right - lamp.x) / dx;
        const ty1 = (top - lamp.y) / dy, ty2 = (bottom - lamp.y) / dy;
        const enter = Math.max(Math.min(tx1, tx2), Math.min(ty1, ty2));
        const leave = Math.min(Math.max(tx1, tx2), Math.max(ty1, ty2));
        return enter > 0 && enter < leave && leave < 1;
    }

    /**
     * Ajoute au tracé l'ombre d'un contour vue depuis un point de l'ampoule. Seules les arêtes
     * qui tournent le dos à la lampe comptent. Leurs quadrilatères ont tous le même sens : leur
     * réunion se remplit d'un coup, sans trou, et ceux qui se suivent peuvent être fondus en un
     * seul polygone (l'aller le long du contour, le retour le long de sa projection).
     */
    function cast(line, k, lx, ly) {
        const n = line.length;
        const away = i => {
            const a = line[i % n], b = line[(i + 1) % n];
            return (b[1] - a[1]) * (a[0] - lx) - (b[0] - a[0]) * (a[1] - ly) > 0;
        };
        // Partir du début d'une suite, pour ne pas en couper une en deux.
        let first = 0;
        while (first < n && !(away(first) && !away(first + n - 1))) first++;
        for (let i = first; i < first + n; i++) {
            if (!away(i)) continue;
            const from = i;
            maskCtx.moveTo(line[i % n][0], line[i % n][1]);
            do {
                i++;
                maskCtx.lineTo(line[i % n][0], line[i % n][1]);
            } while (i < from + n && away(i));
            for (let j = i; j >= from; j--) {
                const [x, y] = line[j % n];
                maskCtx.lineTo(lx + (x - lx) * k, ly + (y - ly) * k);
            }
            maskCtx.closePath();
        }
    }

    function draw() {
        const { rays, scale } = QUALITY[quality];

        // 1. Lire toutes les positions d'abord : aucune mise en page forcée pendant l'écriture.
        things.forEach(locate);
        const casters = [];
        for (const { lines, letters, rect } of things) {
            if (!lines) continue;
            if (gapTo(rect.left, rect.top, rect.right, rect.bottom) > reach) continue;
            for (const line of lines) {
                let left = Infinity, top = Infinity, right = -Infinity, bottom = -Infinity;
                for (const [x, y] of line) {
                    left = Math.min(left, x); right = Math.max(right, x);
                    top = Math.min(top, y); bottom = Math.max(bottom, y);
                }
                // Quand la lampe passe au-dessus d'un objet elle s'en écarte un peu : son ombre
                // se resserre autour de lui au lieu de noyer tout l'écran.
                const t = Math.min(gapTo(left, top, right, bottom) / 260, 1);
                const ease = t * t * (3 - 2 * t);
                casters.push({ line, k: letters ? 1.1 + .5 * ease : 1.12 + .95 * ease });
            }
        }

        // 2. Ombres : une passe par point de l'ampoule (répartition en spirale de tournesol).
        maskCtx.setTransform(1, 0, 0, 1, 0, 0);
        maskCtx.clearRect(0, 0, mask.width, mask.height);
        maskCtx.setTransform(scale, 0, 0, scale, 0, 0);
        maskCtx.globalCompositeOperation = 'lighter';
        maskCtx.fillStyle = `rgb(0 0 0 / ${1 / rays})`;
        for (let i = 0; i < rays; i++) {
            const radius = BULB * Math.sqrt((i + .5) / rays), turn = i * 2.39996;
            const lx = lamp.x + radius * Math.cos(turn), ly = lamp.y + radius * Math.sin(turn);
            maskCtx.beginPath();
            for (const { line, k } of casters) cast(line, k, lx, ly);
            maskCtx.fill();
        }

        // 3. Lumière sur le mur, dont on retire les ombres (pas tout à fait : la pièce diffuse).
        // Plus de .3 au centre ferait passer les textes gris clair sous 4,5 de contraste.
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalCompositeOperation = 'source-over';
        ctx.globalAlpha = 1;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        const glow = ctx.createRadialGradient(lamp.x * scale, lamp.y * scale, 0, lamp.x * scale, lamp.y * scale, reach * scale);
        [[0, .3], [.08, .27], [.25, .19], [.5, .095], [.75, .03], [1, 0]]
            .forEach(([stop, alpha]) => glow.addColorStop(stop, `rgb(255 232 200 / ${alpha * lamp.power})`));
        ctx.fillStyle = glow;
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.globalCompositeOperation = 'destination-out';
        ctx.globalAlpha = .93;
        ctx.drawImage(mask, 0, 0);

        // 4. Lumière reçue par chaque élément.
        const walls = things.filter(thing => thing.block);
        let moving = false;
        for (const thing of things) {
            const { left, top, right, bottom } = thing.rect;
            if (bottom < 0 || top > height) continue;
            let lit = Math.max(0, 1 - gapTo(left, top, right, bottom) / reach) ** 1.4 * lamp.power;
            if (lit) {
                // Part de l'élément cachée par les autres : cinq rayons, du centre vers les bords.
                const points = [[.5, .5], [.2, .2], [.8, .2], [.2, .8], [.8, .8]];
                const hidden = points.filter(([u, v]) => walls.some(wall => wall !== thing
                    && !wall.el.contains(thing.el) && blocks(wall.rect, left + (right - left) * u, top + (bottom - top) * v))).length;
                lit *= 1 - .6 * hidden / points.length;
            }
            const step = lit - thing.lit;
            thing.lit = calm || Math.abs(step) < .004 ? lit : thing.lit + step * .16;
            moving ||= thing.lit !== lit;
            const { style } = thing.el;
            style.setProperty('--lit', thing.lit.toFixed(3));
            style.setProperty('--lx', `${Math.round(lamp.x - left)}px`);
            style.setProperty('--ly', `${Math.round(lamp.y - top)}px`);
        }
        return moving;
    }

    // --- Boucle : elle ne tourne que si quelque chose bouge ---

    let frame = 0, before = 0, slow = 0;

    function tick(now) {
        frame = 0;
        if (ceiling) return;
        const elapsed = before ? now - before : 16;
        before = now;

        // Machine à la peine : si les images traînent longtemps, on baisse la qualité une fois.
        slow = elapsed > 22 && elapsed < 200 ? slow + 2 : Math.max(0, slow - 1);
        if (slow > 20 && quality < QUALITY.length - 1) {
            quality++;
            slow = 0;
            measure();
        }

        const follow = calm ? 1 : 1 - Math.exp(-Math.min(elapsed, 64) / 95);
        lamp.x += (target.x - lamp.x) * follow;
        lamp.y += (target.y - lamp.y) * follow;
        lamp.power += (1 - lamp.power) * (calm ? 1 : follow * .6);
        if (1 - lamp.power < .005) lamp.power = 1;
        const fading = draw();
        if (fading || lamp.power < 1 || Math.hypot(target.x - lamp.x, target.y - lamp.y) > .3) wake();
        else before = 0;
    }

    function wake() {
        if (!frame && !ceiling) frame = requestAnimationFrame(tick);
    }

    function aim(x, y) {
        target.x = x;
        target.y = y;
        wake();
    }

    /** Position de repos : en haut de l'écran, un peu à droite du centre. */
    const rest = () => aim(innerWidth * .6, innerHeight * .16);

    // --- Mise en place ---

    function refresh() {
        if (ceiling) return;
        measure();
        wake();
    }

    function setCeiling(on) {
        ceiling = on;
        html.toggleAttribute('data-lampe', !on);
        button.ariaChecked = String(on);
        lamp.power = 0;   // en rallumant la lampe, elle monte doucement
        refresh();
    }

    /**
     * Installe la lumière et l'interrupteur dans un écran : une page <dialog>, ou l'accueil.
     * Une page modale couvre tout le document, la couche doit donc être dedans.
     * @param {HTMLElement} [root]
     */
    function enter(root = document.body) {
        root.prepend(room);
        root.append(button);
        if (ceiling) return;
        measure();
        draw();   // tout de suite : une transition de page photographie l'écran maintenant
        wake();
    }

    addEventListener('DOMContentLoaded', () => {
        room = document.createElement('div');
        room.className = 'room';
        room.ariaHidden = 'true';
        canvas = document.createElement('canvas');
        ctx = canvas.getContext('2d');
        room.append(canvas);

        button = document.querySelector('.switch');
        button.hidden = false;
        button.ariaChecked = String(ceiling);
        button.addEventListener('click', () => {
            setCeiling(!ceiling);
            memory.set(ceiling ? 'oui' : 'non');
        });

        rest();
        lamp.x = target.x;
        lamp.y = target.y;
        enter();

        // Animations réduites : la lampe reste au plafond, rien ne bouge avec la souris.
        if (!calm) {
            addEventListener('pointermove', event => {
                if (event.pointerType !== 'touch') aim(event.clientX, event.clientY);
            }, { passive: true });
            // Au doigt : touchmove continue pendant un défilement, contrairement à pointermove.
            const finger = event => aim(event.touches[0].clientX, event.touches[0].clientY);
            addEventListener('touchstart', finger, { passive: true });
            addEventListener('touchmove', finger, { passive: true });
            addEventListener('touchend', rest, { passive: true });
            addEventListener('touchcancel', rest, { passive: true });
            // Au clavier : la lampe va éclairer l'élément qui a le focus.
            addEventListener('focusin', ({ target: el }) => {
                if (!el.matches('a, button') || !el.matches(':focus-visible')) return;
                const { left, top, width: w } = el.getBoundingClientRect();
                aim(left + w * .5, Math.max(top - 40, 20));
            });
        }

        addEventListener('scroll', wake, { capture: true, passive: true });   // capture : pages comprises
        // Changement de taille de l'écran ou du contenu (police chargée, image arrivée).
        const observer = new ResizeObserver(refresh);
        observer.observe(document.body);
        addEventListener('resize', refresh);
        document.fonts.ready.then(() => { glyphs.clear(); refresh(); });
    });

    return { enter };
})();
