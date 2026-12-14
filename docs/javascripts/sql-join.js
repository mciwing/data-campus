// Interaktiver Vergleich der JOIN-Typen (INNER, LEFT, RIGHT, FULL OUTER).
// Verwendung im Markdown:
//   <div class="sql-join"></div>
// Die Daten entsprechen dem Datenbank-Setup im Kapitel "Joins".

(function () {
    const BESTELLUNGEN = [
        { bestell_id: 1, lieferant_id: 1, status: 'Geliefert' },
        { bestell_id: 2, lieferant_id: 2, status: 'In Transit' },
        { bestell_id: 3, lieferant_id: 1, status: 'Geliefert' },
        { bestell_id: 4, lieferant_id: 3, status: 'Bestellt' },
        { bestell_id: 5, lieferant_id: null, status: 'Entwurf' }
    ];
    const LIEFERANTEN = [
        { lieferant_id: 1, firmenname: 'Stahl GmbH' },
        { lieferant_id: 2, firmenname: 'MetalCorp' },
        { lieferant_id: 3, firmenname: 'SteelWorld Inc' },
        { lieferant_id: 4, firmenname: 'IronWorks AG' }
    ];

    const TYPES = [
        { key: 'INNER', left: false, right: false, title: 'Nur Zeilen mit Partner in beiden Tabellen' },
        { key: 'LEFT', left: true, right: false, title: 'Alle Zeilen der linken Tabelle (bestellungen)' },
        { key: 'RIGHT', left: false, right: true, title: 'Alle Zeilen der rechten Tabelle (lieferanten)' },
        { key: 'FULL OUTER', left: true, right: true, title: 'Alle Zeilen aus beiden Tabellen' }
    ];

    const SELECT_COLS = ['bestellungen.bestell_id', 'bestellungen.status', 'lieferanten.firmenname'];
    const RESULT_COLS = ['bestell_id', 'status', 'firmenname'];

    // --- Gemeinsame Bausteine ------------------------------------------------
    const el = (tag, cls, text) => {
        const node = document.createElement(tag);
        if (cls) node.className = cls;
        if (text !== undefined) node.textContent = text;
        return node;
    };
    const kw = text => el('span', 'sqlw-kw', text);
    const svgEl = (tag, attrs) => {
        const node = document.createElementNS('http://www.w3.org/2000/svg', tag);
        Object.entries(attrs || {}).forEach(([k, v]) => node.setAttribute(k, v));
        return node;
    };
    const fmt = v => (v === null ? 'NULL' : String(v));

    function cell(value, extra) {
        const c = el('span', 'sqlw-cell' + (extra ? ' ' + extra : ''), fmt(value));
        if (value === null) c.classList.add('is-null');
        else if (typeof value === 'number') c.classList.add('is-num');
        return c;
    }

    // Kopier-Button wie bei den Code-Blöcken des Themes
    function copyButton(getSql) {
        const nav = el('nav', 'md-code__nav');
        const btn = el('button', 'md-code__button');
        btn.type = 'button';
        btn.dataset.mdType = 'copy';
        btn.title = 'In Zwischenablage kopieren';
        btn.setAttribute('aria-label', 'Abfrage in Zwischenablage kopieren');
        nav.appendChild(btn);
        btn.addEventListener('click', async () => {
            const text = getSql();
            try {
                await navigator.clipboard.writeText(text);
            } catch (err) {
                const ta = el('textarea');
                ta.value = text;
                ta.style.position = 'fixed';
                ta.style.opacity = '0';
                document.body.appendChild(ta);
                ta.select();
                const ok = document.execCommand('copy');
                ta.remove();
                if (!ok) return;
            }
            btn.classList.add('md-code__button--active');
            setTimeout(() => btn.classList.remove('md-code__button--active'), 1500);
            const dialog = document.querySelector('[data-md-component="dialog"]');
            const inner = dialog && dialog.querySelector('.md-dialog__inner');
            if (inner) {
                inner.textContent = 'In Zwischenablage kopiert';
                dialog.classList.add('md-dialog--active');
                setTimeout(() => dialog.classList.remove('md-dialog--active'), 2000);
            }
        });
        return nav;
    }

    // Venn-Diagramm: linker Kreis = bestellungen, rechter Kreis = lieferanten
    let uid = 0;
    function buildVenn() {
        const id = 'sqlj-' + (++uid);
        const svg = svgEl('svg', { viewBox: '0 0 240 150', class: 'sqlj-venn', role: 'img' });
        const title = svgEl('title');
        svg.appendChild(title);

        const A = { cx: 92, cy: 72, r: 56 };
        const B = { cx: 148, cy: 72, r: 56 };
        const defs = svgEl('defs');
        const clipA = svgEl('clipPath', { id: id + '-ca' });
        clipA.appendChild(svgEl('circle', A));
        const maskNotB = svgEl('mask', { id: id + '-nb' });
        maskNotB.append(svgEl('rect', { x: 0, y: 0, width: 240, height: 150, fill: '#fff' }), svgEl('circle', { ...B, fill: '#000' }));
        const maskNotA = svgEl('mask', { id: id + '-na' });
        maskNotA.append(svgEl('rect', { x: 0, y: 0, width: 240, height: 150, fill: '#fff' }), svgEl('circle', { ...A, fill: '#000' }));
        defs.append(clipA, maskNotB, maskNotA);

        const leftOnly = svgEl('circle', { ...A, mask: `url(#${id}-nb)`, class: 'sqlj-area' });
        const rightOnly = svgEl('circle', { ...B, mask: `url(#${id}-na)`, class: 'sqlj-area' });
        const both = svgEl('circle', { ...B, 'clip-path': `url(#${id}-ca)`, class: 'sqlj-area' });
        const outlineA = svgEl('circle', { ...A, class: 'sqlj-outline' });
        const outlineB = svgEl('circle', { ...B, class: 'sqlj-outline' });

        const labelA = svgEl('text', { x: 66, y: 146, class: 'sqlj-label', 'text-anchor': 'middle' });
        labelA.textContent = 'bestellungen';
        const labelB = svgEl('text', { x: 174, y: 146, class: 'sqlj-label', 'text-anchor': 'middle' });
        labelB.textContent = 'lieferanten';

        svg.append(defs, leftOnly, rightOnly, both, outlineA, outlineB, labelA, labelB);

        return {
            svg,
            set(type) {
                leftOnly.classList.toggle('is-on', type.left);
                rightOnly.classList.toggle('is-on', type.right);
                both.classList.add('is-on');
                title.textContent = `${type.key} JOIN: ${type.title}`;
            }
        };
    }

    // Kleine Tabelle mit Überschrift
    function buildTable(caption, cols, extraClass) {
        const box = el('div', 'sqlj-table ' + (extraClass || ''));
        box.appendChild(el('div', 'sqlj-caption', caption));
        const rows = el('div', 'sqlw-rows sqlj-rows');
        rows.style.setProperty('--sqlj-cols', cols.length);
        const head = el('div', 'sqlw-row sqlw-head sqlj-row');
        cols.forEach(c => head.appendChild(el('span', 'sqlw-cell', c)));
        rows.appendChild(head);
        box.appendChild(rows);
        return { box, rows };
    }

    function initJoin(root) {
        if (root.dataset.ready) return;
        root.dataset.ready = 'true';
        root.classList.add('sqlw-root', 'sqlj-root');

        let type = TYPES[0];
        const sqlText = () =>
            `SELECT ${SELECT_COLS.join(', ')}\nFROM bestellungen\n${type.key} JOIN lieferanten\n    ON bestellungen.lieferant_id = lieferanten.lieferant_id;`;

        // --- Abfrage -------------------------------------------------------
        const query = el('div', 'sqlw-query');
        const line1 = el('div', 'sqlw-line');
        line1.append(kw('SELECT'), ' ' + SELECT_COLS.join(', '));
        const line2 = el('div', 'sqlw-line');
        line2.append(kw('FROM'), ' bestellungen');
        const line3 = el('div', 'sqlw-line sqlw-where');
        const opsBox = el('span', 'sqlw-ops');
        opsBox.setAttribute('role', 'group');
        opsBox.setAttribute('aria-label', 'JOIN-Typ');
        const typeBtns = TYPES.map(t => {
            const b = el('button', 'sqlw-op', t.key);
            b.type = 'button';
            b.title = t.title;
            b.addEventListener('click', () => { type = t; update(); });
            opsBox.appendChild(b);
            return b;
        });
        const joinRest = el('span');
        joinRest.append(kw('JOIN'), ' lieferanten');
        line3.append(opsBox, joinRest);
        const line4 = el('div', 'sqlw-line');
        line4.append('    ', kw('ON'), ' bestellungen.lieferant_id = lieferanten.lieferant_id;');
        query.append(copyButton(sqlText), line1, line2, line3, line4);

        // --- Venn-Diagramm und Zusammenfassung -------------------------------
        const venn = buildVenn();
        const summary = el('div', 'sqlw-summary sqlj-summary');
        summary.setAttribute('aria-live', 'polite');
        const overview = el('div', 'sqlj-overview');
        overview.append(venn.svg, summary);

        // --- Ausgangstabellen ----------------------------------------------
        const tB = buildTable('Linke Tabelle: bestellungen', ['bestell_id', 'lieferant_id', 'status']);
        const bRows = BESTELLUNGEN.map(r => {
            const node = el('div', 'sqlw-row sqlj-row');
            node.append(cell(r.bestell_id), cell(r.lieferant_id, 'is-key'), cell(r.status));
            tB.rows.appendChild(node);
            return { data: r, node };
        });
        const tL = buildTable('Rechte Tabelle: lieferanten', ['lieferant_id', 'firmenname']);
        const lRows = LIEFERANTEN.map(r => {
            const node = el('div', 'sqlw-row sqlj-row');
            node.append(cell(r.lieferant_id, 'is-key'), cell(r.firmenname));
            tL.rows.appendChild(node);
            return { data: r, node };
        });
        const sources = el('div', 'sqlj-sources');
        sources.append(tB.box, tL.box);

        // --- Ergebnis --------------------------------------------------------
        const tR = buildTable('Ergebnis', [...RESULT_COLS, 'Herkunft'], 'sqlj-result');

        const legend = el('div', 'sqlj-legend');
        [['is-in', 'Partner gefunden'], ['is-keep', 'ohne Partner, mit NULL aufgefüllt'], ['is-out', 'fällt weg']]
            .forEach(([cls, text]) => {
                const item = el('span', 'sqlj-legend-item');
                item.append(el('span', 'sqlj-swatch ' + cls), text);
                legend.appendChild(item);
            });

        root.append(query, overview, sources, tR.box, legend);

        // Partner einer Bestellung bzw. eines Lieferanten
        const partnerOfB = b => lRows.filter(l => b.data.lieferant_id !== null && l.data.lieferant_id === b.data.lieferant_id);
        const partnerOfL = l => bRows.filter(b => b.data.lieferant_id === l.data.lieferant_id);

        function clearLinks() {
            root.querySelectorAll('.is-linked').forEach(n => n.classList.remove('is-linked'));
        }

        function update() {
            typeBtns.forEach((b, i) => {
                const active = TYPES[i] === type;
                b.classList.toggle('is-active', active);
                b.setAttribute('aria-pressed', active ? 'true' : 'false');
            });
            venn.set(type);

            // Ergebniszeilen bilden: zuerst alle Treffer, dann übrige Zeilen
            const result = [];
            bRows.forEach(b => partnerOfB(b).forEach(l => result.push({ b, l, kind: 'both' })));
            if (type.left) bRows.filter(b => partnerOfB(b).length === 0).forEach(b => result.push({ b, l: null, kind: 'left' }));
            if (type.right) lRows.filter(l => partnerOfL(l).length === 0).forEach(l => result.push({ b: null, l, kind: 'right' }));

            // Ausgangstabellen einfärben
            const mark = (row, hasPartner, kept) => {
                row.node.classList.toggle('is-in', hasPartner);
                row.node.classList.toggle('is-keep', !hasPartner && kept);
                row.node.classList.toggle('is-out', !hasPartner && !kept);
            };
            bRows.forEach(b => mark(b, partnerOfB(b).length > 0, type.left));
            lRows.forEach(l => mark(l, partnerOfL(l).length > 0, type.right));

            // Ergebnistabelle neu aufbauen
            tR.rows.querySelectorAll('.sqlj-row:not(.sqlw-head)').forEach(n => n.remove());
            result.forEach(r => {
                const node = el('div', 'sqlw-row sqlj-row ' + (r.kind === 'both' ? 'is-in' : 'is-keep'));
                node.append(
                    cell(r.b ? r.b.data.bestell_id : null),
                    cell(r.b ? r.b.data.status : null),
                    cell(r.l ? r.l.data.firmenname : null),
                    el('span', 'sqlw-cell sqlj-origin',
                        r.kind === 'both' ? 'beide Tabellen' : r.kind === 'left' ? 'nur links' : 'nur rechts')
                );
                const link = () => {
                    clearLinks();
                    node.classList.add('is-linked');
                    if (r.b) r.b.node.classList.add('is-linked');
                    if (r.l) r.l.node.classList.add('is-linked');
                };
                node.tabIndex = 0;
                node.addEventListener('mouseenter', link);
                node.addEventListener('focus', link);
                node.addEventListener('mouseleave', clearLinks);
                node.addEventListener('blur', clearLinks);
                tR.rows.appendChild(node);
            });
            tR.box.querySelector('.sqlj-caption').textContent = `Ergebnis: ${result.length} Zeilen`;

            // Zusammenfassung
            const dropped = [];
            if (!type.left) dropped.push('Bestellung 5 (ohne Lieferant)');
            if (!type.right) dropped.push('IronWorks AG (ohne Bestellungen)');
            const kept = [];
            if (type.left) kept.push('Bestellung 5 bleibt erhalten, ihr firmenname ist NULL');
            if (type.right) kept.push('IronWorks AG bleibt erhalten, bestell_id und status sind NULL');

            summary.replaceChildren(
                el('code', null, `${type.key} JOIN`),
                ': ' + type.title + '. ',
                el('strong', null, `${result.length} Ergebniszeilen.`)
            );
            if (kept.length) summary.append(' ' + kept.join('; ') + '.');
            if (dropped.length) {
                summary.append(' ', el('strong', null, 'Fällt weg: '), dropped.join(' und ') + '.');
            }
            summary.appendChild(el('span', 'sqlw-note',
                ' Stahl GmbH hat zwei Bestellungen und erscheint deshalb zweimal im Ergebnis.'));
        }

        update();
    }

    function initAll() {
        document.querySelectorAll('.sql-join').forEach(initJoin);
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAll);
    } else {
        initAll();
    }
    // Instant Navigation (falls aktiviert)
    if (window.document$ && typeof window.document$.subscribe === 'function') {
        window.document$.subscribe(initAll);
    }
})();
