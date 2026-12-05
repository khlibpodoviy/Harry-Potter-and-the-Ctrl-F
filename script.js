let hpData = [];
let currentEdition = 'UK'; // 'US' or 'UK'
let bookStartPages = {};   // Stores the first page_number for each source so clicking a title jumps straight to its section

// Seven books, switched between the US and UK editions.
const HP_EDITION_SLOTS = {
    US: [
        { value: "Sorcerer's Stone", label: "SORCERER'S STONE" },
        { value: "Chamber of Secrets", label: "CHAMBER OF SECRETS" },
        { value: "Prisoner of Azkaban", label: "PRISONER OF AZKABAN" },
        { value: "Goblet of Fire", label: "GOBLET OF FIRE" },
        { value: "Order of the Phoenix", label: "ORDER OF THE PHOENIX" },
        { value: "Half-Blood Prince", label: "HALF-BLOOD PRINCE" },
        { value: "Deathly Hallows", label: "DEATHLY HALLOWS" }
    ],
    UK: [
        { value: "Harry Potter and the Philosopher's Stone (UK)", label: "PHILOSOPHER'S STONE (UK)" },
        { value: "Harry Potter and the Chamber of Secrets (UK)", label: "CHAMBER OF SECRETS (UK)" },
        { value: "Harry Potter and the Prisoner of Azkaban (UK)", label: "PRISONER OF AZKABAN (UK)" },
        { value: "Harry Potter and the Goblet of Fire (UK)", label: "GOBLET OF FIRE (UK)" },
        { value: "Harry Potter and the Order of the Phoenix (UK)", label: "ORDER OF THE PHOENIX (UK)" },
        { value: "Harry Potter and the Half-Blood Prince (UK)", label: "HALF-BLOOD PRINCE (UK)" },
        { value: "Harry Potter and the Deathly Hallows (UK)", label: "DEATHLY HALLOWS (UK)" }
    ]
};

// The four sources available independently of the edition switch.
const EXTRA_SOURCES = [
    'Fantastic Beasts',
    'The Crimes of Grindelwald',
    'The Secrets of Dumbledore',
    'The Harry Potter Prequel'
];

// The original tweet categories are read from their restored checkboxes.
// This prevents any unrelated records from silently entering search results.
const TWEET_SOURCES = Array.from(
    document.querySelectorAll('[data-category="J.K. ROWLING TWEETS"] input[type="checkbox"]')
).map(input => input.value);

// Only these source IDs can enter the search data. Interviews and Original
// Writings remain excluded, but all original JKR tweet categories are retained.
const COMPANION_DATA = window.BOOK_DATA || {works: [], editions: {}, records: [], changes: {}, pairs: []};
const COMPANION_EDITIONS = new Map(Object.entries(COMPANION_DATA.editions).filter(([id,e]) => e.searchable && COMPANION_DATA.works.some(w => w.id === e.work_id)));
const COMPANION_RECORDS = COMPANION_DATA.records.filter(r => r.searchable && COMPANION_EDITIONS.has(r.edition_id));
const WEB_DATA = window.WEB_WRITINGS_DATA || {articles:[],records:[],changes:{}};
const WEB_ARTICLES = new Map(WEB_DATA.articles.map(a=>[a.id,a]));
const WEB_EDITIONS = new Map(WEB_DATA.articles.flatMap(a=>Object.entries(a.versions).filter(([,v])=>v.available).map(([mode,v])=>[v.search_id,{...v,mode,title:a.title,article_id:a.id}])));
const WEB_RECORDS = WEB_DATA.records.map(r=>({...r,display_book:r.edition_mode==='current'?'Original Writings':'Historical Pottermore',book:WEB_ARTICLES.get(r.article_id).versions[r.edition_mode].search_id}));
let databasesReady = false;
let hasRunSearch = false;
const ALLOWED_SOURCES = new Set([
    ...COMPANION_EDITIONS.keys(),
    ...WEB_EDITIONS.keys(),
    ...HP_EDITION_SLOTS.US.map(slot => slot.value),
    ...HP_EDITION_SLOTS.UK.map(slot => slot.value),
    ...EXTRA_SOURCES,
    ...TWEET_SOURCES
]);

// Tweet archives use two equivalent category naming styles: some JSON exports
// omit the hyphen in 'Random Questions - ...'. Resolve both to the checkbox
// label, without changing the user's data or collapsing categories together.
function canonicalSourceKey(name) {
    return String(name || '')
        .replace(/\s+/g, ' ')
        .trim()
        .replace(/^Random Questions\s*-\s*/i, 'Random Questions ');
}
const SOURCE_NAME_LOOKUP = new Map(
    [...ALLOWED_SOURCES].map(name => [canonicalSourceKey(name), name])
);
function resolveSourceName(name) {
    return SOURCE_NAME_LOOKUP.get(canonicalSourceKey(name)) || null;
}
const TWEET_SOURCE_SET = new Set(TWEET_SOURCES);

// Search the two main databases and the tweet database; exclude interview databases.
const JSON_FILES = [
    'HP_Cleaned_Database.json',
    'HP_UK_Cleaned_Database.json',
    'JKR_Tweets.json'
];

// PDF filenames are unchanged for the retained materials.
const pdfFiles = {
    "Sorcerer's Stone": "harrypotter (1).pdf",
    "Chamber of Secrets": "harrypotter (1).pdf",
    "Prisoner of Azkaban": "harrypotter (1).pdf",
    "Goblet of Fire": "harrypotter (1).pdf",
    "Order of the Phoenix": "harrypotter (1).pdf",
    "Half-Blood Prince": "harrypotter (1).pdf",
    "Deathly Hallows": "harrypotter (1).pdf",

    "Harry Potter and the Philosopher's Stone (UK)": "PS UK.pdf",
    "Harry Potter and the Chamber of Secrets (UK)": "CoS UK.pdf",
    "Harry Potter and the Prisoner of Azkaban (UK)": "PoA UK.pdf",
    "Harry Potter and the Goblet of Fire (UK)": "GoF UK.pdf",
    "Harry Potter and the Order of the Phoenix (UK)": "OotP UK.pdf",
    "Harry Potter and the Half-Blood Prince (UK)": "HBP UK.pdf",
    "Harry Potter and the Deathly Hallows (UK)": "DH UK.pdf",

    "Fantastic Beasts": "Fantastic_Beasts_And_Where_To_Find_Them.pdf",
    "The Crimes of Grindelwald": "Fantastic-Beasts-The-Crimes-of-Grindelwald-the-Original-Screenplay-by-J.-K.-Rowling-z-lib.org_.pdf",
    "The Secrets of Dumbledore": "Fantastic_Beasts_The_Secrets_of_Dumbledore.pdf",
    "The Harry Potter Prequel": "The_Harry_Potter_Prequel.pdf",

    "Introduction": "JKR_Tweets.pdf",
    "#wizards4scotlandrugbyteam": "JKR_Tweets.pdf",
    "Random Questions - Houses, Voldemort, Dumbledore, and Patronuses": "JKR_Tweets.pdf",
    "Fantastic Anagrams": "JKR_Tweets.pdf",
    "Religion/belief/non-belief systems at Hogwarts": "JKR_Tweets.pdf",
    "Random Questions - Horcruxes, Fluffy, Grimmauld Place, Unauthorized Documentaries, Death, Dogs, Dumbledore, and Ghosts not named after politicians": "JKR_Tweets.pdf",
    "Wizarding Schools": "JKR_Tweets.pdf",
    "Cursed Child Announcement": "JKR_Tweets.pdf",
    "#NotAPrequel": "JKR_Tweets.pdf",
    "Random Questions - Aberforth, Credence, Birthdays, Hatstalls, Elvendork, Tuition, Teddy, Top Gear, Houses, Genetics, Government, TV adaptations, and Diagon Alley": "JKR_Tweets.pdf",
    "Fantastic Beasts plot, tea leaves, and Hurcruxes": "JKR_Tweets.pdf",
    "Scottish Rugby": "JKR_Tweets.pdf",
    "Random Questions - Cursed Child, Fan theories, Hagrid, Houses, and Catfights": "JKR_Tweets.pdf",
    "Random Questions - Crying, Divination, Magical Weddings, American Accents, Detentions, and whatev Row-Row": "JKR_Tweets.pdf",
    "Snape: Good, Evil or What?": "JKR_Tweets.pdf",
    "Random Questions - Puffskeins, Fantastic Beasts, Cursed Child, Black Hermione, Voldemort, Killing Hedwig, Wizarding Schools, Sorting, and Divination": "JKR_Tweets.pdf",
    "A History of Magic in North America": "JKR_Tweets.pdf",
    "Random Questions - Fantastic Beasts, Rejection Letters, Boggart quiz, Real Fantastic Beasts, Curses, Cursed Child tours, Battle of Hogwarts anniversary, Fawkes isn't a Hurcrux, and Expecto Patronum tattoos": "JKR_Tweets.pdf",
    "#KeepTheSecrets": "JKR_Tweets.pdf",
    "Random Questions - Brexit, Running for parliament, Ilvermorny sorting, Dumbledore trashing Hogwarts, Cursed Child opening, Voldemort, Gary, and flippant twitter bios": "JKR_Tweets.pdf",
    "Patronus Test launch": "JKR_Tweets.pdf",
    "Random Questions - Fallen Hippogrifs, houses, swapping Patronuses, giant spiders, and lovable monsters": "JKR_Tweets.pdf",
    "Five movies": "JKR_Tweets.pdf",
    "Fantastic Beast Premiere": "JKR_Tweets.pdf",
    "Fantastic Beasts Release": "JKR_Tweets.pdf",
    "Random Questions - Mooncalfs, New books, Newt's travelling methods, canon, sequels, fanart, shiping, Ilvermorny houses, and Legimency": "JKR_Tweets.pdf"
};

for (const [id, edition] of COMPANION_EDITIONS) {
    if (edition.pdf_path) pdfFiles[id] = edition.pdf_path;
}

for (const [id,edition] of WEB_EDITIONS) if (edition.pdf_path) pdfFiles[id]=edition.pdf_path;

// 1. Fetch all JSON databases
OLD_SITE.register(ALLOWED_SOURCES, pdfFiles, bookStartPages);
function loadAllDatabases() {
    Promise.all(
        JSON_FILES.map(file =>
            fetch(file + '?t=' + Date.now())
                .then(res => res.ok ? res.json() : [])
                .catch(() => [])
        )
    )
        .then(arrays => {
            const combined = arrays.flat().concat(COMPANION_RECORDS.map(r => ({...r, display_book: r.book, book: r.edition_id})),WEB_RECORDS).filter(item =>
                item && typeof item.book === 'string' &&
                resolveSourceName(item.book) !== null
            );

            const seen = new Set();
            const unique = [];
            bookStartPages = {};

            for (const item of combined) {
                const b = resolveSourceName(item.book);
                const c = (item.chapter || "").replace(/\s+/g, " ").trim();
                // Keep line breaks inside an exchange. Each JSON object stays
                // ONE search record, but its individual tweets stay separate.
                const t = WEB_EDITIONS.has(b) ? String(item.text_content || "") : String(item.text_content || "")
                    .replace(/\r\n?/g, "\n")
                    .replace(/[^\S\n]+/g, " ")
                    .replace(/ *\n */g, "\n")
                    .trim();
                const key = item.record_id && (COMPANION_EDITIONS.has(b) || WEB_EDITIONS.has(b)) ? item.record_id : `${b}|${item.page_number}|${item.paragraph_id}|${t.slice(0, 40)}`;
                if (!seen.has(key)) {
                    seen.add(key);
                    unique.push({ ...item, book: b, chapter: c, text_content: t });

                    // Record the earliest page_number for each source
                    const pageNum = Number(item.page_number);
                    if (Number.isInteger(pageNum) && pageNum > 0 &&
                        (bookStartPages[b] === undefined || pageNum < bookStartPages[b])) {
                        bookStartPages[b] = pageNum;
                    }
                }
            }

            hpData = unique.concat(OLD_SITE.records());
            OLD_SITE.register(ALLOWED_SOURCES, pdfFiles, bookStartPages);
            databasesReady = true;
            decorateSourceLabelsForPdfLinks();
            console.log(`Database loaded successfully! ${hpData.length} paragraphs ready to search.`);
        })
        .catch(error => console.error("Error loading databases:", error));
}

// Adds a subtle hover/tooltip to source names that have a linked PDF
function decorateSourceLabelsForPdfLinks() {
    document.querySelectorAll('#source-checkboxes label').forEach(label => {
        const cb = label.querySelector('input[type="checkbox"]');
        if (!cb) return;
        const pdf = pdfFiles[cb.value];
        let link = label.querySelector('.source-pdf-link');
        if (pdf) {
            label.title = `Click name to open ${pdf} (Click checkbox to toggle selection)`;
            label.style.cursor = 'pointer';
            // Source titles and the dedicated PDF link open the document on every device.
            if (!link) {
                link = document.createElement('a');
                link.className = 'source-pdf-link';
                link.textContent = 'PDF ↗';
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                link.setAttribute('aria-label', `Open PDF for ${cb.value}`);
                label.appendChild(link);
            }
            link.href = `${encodeURI(pdf)}#page=${bookStartPages[cb.value] || 1}`;
            link.setAttribute('aria-label', `Open PDF for ${cb.value}`);
        } else {
            label.title = 'No PDF linked; click to select source';
            if (link) link.remove();
        }
    });
}

loadAllDatabases();
// Individual edition selections are independent of the seven-novel UK/US switch.
document.querySelectorAll('.companion-edition').forEach(select => {
    select.addEventListener('change', () => {
        const row = select.closest('.companion-row');
        const cb = row.querySelector('input[type="checkbox"]');
        cb.value = select.value;
        decorateSourceLabelsForPdfLinks();
        updateMobileSourceCount();
        if (hasRunSearch && databasesReady) performSearch();
    });
});

// 2. Grab HTML elements
const searchBtn = document.getElementById('search-btn');
const mainSearch = document.getElementById('main-search');
const exactPhrase = document.getElementById('exact-phrase');
const withoutWord = document.getElementById('without-word');
const searchScope = document.getElementById('search-scope');
const exactWordToggle = document.getElementById('exact-word-toggle');
const resultsPanel = document.querySelector('.results-panel');
const searchMode = document.getElementById('search-mode');

// Checkbox & Edition Switch Elements
const selectBooksBtn = document.getElementById('select-books-btn');
const checkAllBtn = document.getElementById('check-all-btn');
const uncheckAllBtn = document.getElementById('uncheck-all-btn');
const editionUsBtn = document.getElementById('edition-us-btn');
const editionUkBtn = document.getElementById('edition-uk-btn');

// Compact, independently collapsible source and filter panels on narrow screens.
const mobileSourcesBtn = document.getElementById('mobile-sources-btn');
const mobileFiltersBtn = document.getElementById('mobile-filters-btn');
const sourcePicker = document.querySelector('.source-picker');
const advancedFilters = document.getElementById('advanced-filters');
const searchPanel = document.querySelector('.search-panel');

// Category navigation is independent of search selection. Add a new data-category
// to #source-checkboxes and it automatically receives a tab and bulk controls.
const sourceCategoryTabs = document.getElementById('source-category-tabs');
const sourceCategoryRoot = document.getElementById('source-checkboxes');
const sourceCategories = [];
let activeSourceCategory = null;
function categoryCheckboxes(category) {
    return Array.from(category.querySelectorAll('input[type="checkbox"]')).filter(cb => !cb.disabled);
}
function sourceGroupKey(cb) {
    // Current edition controls use one checkbox per work. This optional group
    // key also protects future categories that expose separate edition inputs.
    return cb.dataset.editionGroup || (cb.dataset.hpSlot !== undefined ? 'hp:' + cb.dataset.hpSlot : cb.dataset.companionWork ? 'companion:' + cb.dataset.companionWork : cb.dataset.webWork ? 'web:' + cb.dataset.webWork : null);
}
function setSourceChecked(cb, checked) {
    if (cb.disabled) return;
    if (checked) {
        const group = sourceGroupKey(cb);
        if (group) sourceCategoryRoot.querySelectorAll('input[type="checkbox"]').forEach(other => {
            if (other !== cb && sourceGroupKey(other) === group) other.checked = false;
        });
    }
    cb.checked = checked;
}
function selectSourceGroup(boxes, checked) {
    const seen = new Set();
    // Retain the already selected edition in future multi-input edition groups.
    const ordered = checked ? [...boxes].sort((a,b) => Number(b.checked)-Number(a.checked)) : boxes;
    for (const cb of ordered) {
        const group = sourceGroupKey(cb);
        if (checked && group && seen.has(group)) continue;
        if (group) seen.add(group);
        setSourceChecked(cb, checked);
    }
    updateMobileSourceCount();
}
function getSelectedSources() {
    const seenGroups = new Set();
    const selected = new Set();
    for (const cb of sourceCategoryRoot.querySelectorAll('input[type="checkbox"]:checked')) {
        if (cb.disabled || !ALLOWED_SOURCES.has(cb.value)) continue;
        const group = sourceGroupKey(cb);
        if (group && seenGroups.has(group)) continue;
        if (group) seenGroups.add(group);
        selected.add(cb.value);
    }
    return Array.from(selected);
}
function updateCategoryCounts() {
    for (const entry of sourceCategories) {
        const boxes = categoryCheckboxes(entry.category);
        const checked = boxes.filter(cb => cb.checked).length;
        entry.count.textContent = `${checked}/${boxes.length}`;
        entry.status.textContent = `${checked} of ${boxes.length} selected`;
        entry.select.disabled = !boxes.some(cb => !cb.checked);
        entry.clear.disabled = checked === 0;
    }
}
function showSourceCategory(entry, focus = false) {
    activeSourceCategory = entry;
    for (const item of sourceCategories) {
        const active = item === entry;
        item.panel.hidden = !active;
        item.tab.setAttribute('aria-selected', String(active));
        item.tab.tabIndex = active ? 0 : -1;
    }
    const edition = document.querySelector('.edition-selector');
    if (edition) edition.hidden = !entry.category.querySelector('[data-hp-slot]');
    if (focus) entry.tab.focus();
}
function initSourceCategories() {
    if (!sourceCategoryTabs || !sourceCategoryRoot) return;
    const categories = [...sourceCategoryRoot.querySelectorAll('[data-category]')];
    for (const [index, category] of categories.entries()) {
        const name = category.dataset.category;
        const panel = document.createElement('section');
        panel.className = 'source-category-panel';
        panel.id = `source-category-panel-${index}`;
        panel.setAttribute('role', 'tabpanel');
        const originalWrapper = category.closest('details.collapsible-section');
        const content = originalWrapper || category;
        content.before(panel);
        const controls = document.createElement('div');
        controls.className = 'category-bulk-actions';
        const select = document.createElement('button');
        const clear = document.createElement('button');
        for (const button of [select, clear]) {button.type='button';button.className='action-btn';}
        select.textContent='Select all'; clear.textContent='Clear all';
        select.setAttribute('aria-label', `Select all in ${name}`);
        clear.setAttribute('aria-label', `Clear all in ${name}`);
        const status=document.createElement('span'); status.className='category-selection-status';status.setAttribute('aria-live','polite');
        controls.append(select,clear,status); panel.append(controls,content);
        if (originalWrapper) {originalWrapper.open=true;originalWrapper.classList.add('tabbed-source-content');}
        const tab=document.createElement('button');tab.type='button';tab.className='source-category-tab';tab.id=`source-category-tab-${index}`;
        tab.setAttribute('role','tab');tab.setAttribute('aria-controls',panel.id);panel.setAttribute('aria-labelledby',tab.id);
        const title=document.createElement('span');title.textContent=name;
        const count=document.createElement('span');count.className='category-tab-count';
        tab.append(title,count);sourceCategoryTabs.append(tab);
        const entry={category,panel,tab,count,status,select,clear};sourceCategories.push(entry);
        tab.addEventListener('click',()=>showSourceCategory(entry));
        tab.addEventListener('keydown',event=>{
            const keys=['ArrowLeft','ArrowRight','Home','End'];if(!keys.includes(event.key))return;event.preventDefault();
            let n=sourceCategories.indexOf(entry);n=event.key==='Home'?0:event.key==='End'?sourceCategories.length-1:(n+(event.key==='ArrowRight'?1:-1)+sourceCategories.length)%sourceCategories.length;
            showSourceCategory(sourceCategories[n],true);
        });
        select.addEventListener('click',()=>selectSourceGroup(categoryCheckboxes(category),true));
        clear.addEventListener('click',()=>selectSourceGroup(categoryCheckboxes(category),false));
        // On opening the site only the main novels/prequel/screenplays are checked.
        for (const cb of categoryCheckboxes(category)) cb.checked = name === 'BOOKS & SCREENPLAYS';
    }
    if(sourceCategories.length) showSourceCategory(sourceCategories[0]);
    updateCategoryCounts();
}
initSourceCategories();
function setWebEdition(select,mode){
    const a=WEB_ARTICLES.get(select.dataset.article); if(!a)return;
    const actual=a.versions[mode]?.available?mode:(mode==='current'?'historical':'current');
    select.value=actual;
    select.closest('.web-writing-row').querySelector('input[type="checkbox"]').value=a.versions[actual].search_id;
}
function refreshWebSelection(){decorateSourceLabelsForPdfLinks();updateMobileSourceCount();if(hasRunSearch&&databasesReady)performSearch();}
const webSelects=[...document.querySelectorAll('.web-writing-edition')];
for(const select of webSelects)select.addEventListener('change',()=>{setWebEdition(select,select.value);refreshWebSelection()});
document.getElementById('web-edition-mode')?.addEventListener('change',e=>{for(const select of webSelects)setWebEdition(select,e.target.value);refreshWebSelection()});
document.getElementById('web-title-filter')?.addEventListener('input',e=>{const q=e.target.value.toLowerCase().trim();for(const select of webSelects)select.closest('.web-writing-row').hidden=!WEB_ARTICLES.get(select.dataset.article).title.toLowerCase().includes(q)});


function updateMobileSourceCount() {
    updateCategoryCounts();
    const total = document.querySelectorAll('#source-checkboxes input[type="checkbox"]:checked').length;
    const badge = document.getElementById('mobile-source-count');
    if (badge) badge.textContent = String(total);
    if (mobileSourcesBtn) mobileSourcesBtn.setAttribute('aria-label', `Sources: ${total} selected. Toggle source selection`);
}
if (mobileSourcesBtn && sourcePicker) {
    mobileSourcesBtn.addEventListener('click', () => {
        const open = sourcePicker.classList.toggle('mobile-source-open');
        mobileSourcesBtn.setAttribute('aria-expanded', String(open));
    });
}
if (mobileFiltersBtn && advancedFilters && searchPanel) {
    mobileFiltersBtn.addEventListener('click', () => {
        const open = advancedFilters.classList.toggle('mobile-advanced-open');
        searchPanel.classList.toggle('mobile-advanced-open', open);
        mobileFiltersBtn.setAttribute('aria-expanded', String(open));
    });
}
updateMobileSourceCount();

// US / UK Edition Switcher Logic
function switchBookEdition(edition) {
    currentEdition = edition;
    if (editionUsBtn) editionUsBtn.setAttribute('aria-pressed', String(edition === 'US'));
    if (editionUkBtn) editionUkBtn.setAttribute('aria-pressed', String(edition === 'UK'));
    const slots = HP_EDITION_SLOTS[edition];

    document.querySelectorAll('input[data-hp-slot]').forEach(input => {
        const slotIndex = parseInt(input.getAttribute('data-hp-slot'), 10);
        const slotData = slots[slotIndex];
        if (slotData) {
            input.value = slotData.value;
            const labelSpan = input.parentElement.querySelector('.hp-slot-label');
            if (labelSpan) labelSpan.textContent = slotData.label;
        }
    });

    decorateSourceLabelsForPdfLinks();
    updateMobileSourceCount();

    if (editionUsBtn && editionUkBtn) {
        if (edition === 'US') {
            editionUsBtn.style.backgroundColor = 'var(--accent-color, #5c6653)';
            editionUsBtn.style.color = '#fff';
            editionUsBtn.style.fontWeight = 'bold';
            editionUsBtn.style.opacity = '1';

            editionUkBtn.style.backgroundColor = '';
            editionUkBtn.style.color = '';
            editionUkBtn.style.fontWeight = 'normal';
            editionUkBtn.style.opacity = '0.65';
        } else {
            editionUkBtn.style.backgroundColor = 'var(--accent-color, #5c6653)';
            editionUkBtn.style.color = '#fff';
            editionUkBtn.style.fontWeight = 'bold';
            editionUkBtn.style.opacity = '1';

            editionUsBtn.style.backgroundColor = '';
            editionUsBtn.style.color = '';
            editionUsBtn.style.fontWeight = 'normal';
            editionUsBtn.style.opacity = '0.65';
        }
    }
}

if (editionUsBtn && editionUkBtn) {
    editionUsBtn.addEventListener('click', () => {switchBookEdition('US'); if(hasRunSearch && databasesReady) performSearch();});
    editionUkBtn.addEventListener('click', () => {switchBookEdition('UK'); if(hasRunSearch && databasesReady) performSearch();});
}

switchBookEdition('UK');

// 3. Listeners
searchBtn.addEventListener('click', performSearch);
mainSearch.addEventListener('keypress', function (e) {
    if (e.key === 'Enter') performSearch();
});

// Select only the seven book slots of the currently displayed (US or UK) edition.
// Fantastic Beasts, the prequel and JKR tweets are deselected.
selectBooksBtn.addEventListener('click', () => {
    document.querySelectorAll('#source-checkboxes input[type="checkbox"]').forEach(cb => {
        setSourceChecked(cb, cb.hasAttribute('data-hp-slot'));
    });
    updateMobileSourceCount();
});

checkAllBtn.addEventListener('click', () => {
    selectSourceGroup(Array.from(sourceCategoryRoot.querySelectorAll('input[type="checkbox"]')), true);
});
uncheckAllBtn.addEventListener('click', () => {
    selectSourceGroup(Array.from(sourceCategoryRoot.querySelectorAll('input[type="checkbox"]')), false);
});

// Source controls: identical mouse, touch and pen behaviour.
const sourceCheckboxesContainer = document.getElementById('source-checkboxes');
if (sourceCheckboxesContainer) {
    const root = sourceCheckboxesContainer;
    root.style.userSelect = 'none';
    root.style.webkitUserSelect = 'none';
    // Disable touch panning ONLY when the gesture starts on a source checkbox.
    // The rest of the list remains normally scrollable.
    const pointerStyle = document.createElement('style');
    pointerStyle.textContent = '#source-checkboxes input[type="checkbox"] { touch-action: none; }';
    document.head.appendChild(pointerStyle);
    const hint = document.querySelector('.mobile-source-hint');
    if (hint) hint.textContent = 'Tap a checkbox to select; drag from a checkbox to select several. Tap a source title or PDF ↗ to open its document.';

    let drag = null;
    let suppressClick = false;
    function checkboxAt(x, y) {
        const hit = document.elementFromPoint(x, y);
        if (!hit || !root.contains(hit)) return null;
        const label = hit.closest('label');
        return label && root.contains(label) ? label.querySelector('input[type="checkbox"]') : null;
    }
    function paint(cb) {
        if (!drag || !cb || cb.disabled || drag.visited.has(cb)) return;
        drag.visited.add(cb);
        setSourceChecked(cb, drag.checked);
        updateMobileSourceCount();
    }
    // Start from the real checkbox, regardless of the device's primary pointer.
    root.addEventListener('pointerdown', e => {
        if (drag || e.isPrimary === false || e.button !== 0) return;
        suppressClick = false;
        const cb = e.target.closest('input[type="checkbox"]');
        if (!cb || cb.disabled) return;
        drag = { id: e.pointerId, checked: !cb.checked, visited: new Set(), x: e.clientX, y: e.clientY };
        suppressClick = true;
        paint(cb);
        e.preventDefault();
        try { root.setPointerCapture(e.pointerId); } catch (_) { /* window listeners also handle uncaptured input */ }
    }, {passive:false});
    window.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        // Sample along the movement segment so fast swipes do not skip rows.
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        const steps = Math.max(1, Math.ceil(Math.hypot(dx,dy) / 7));
        for (let i = 1; i <= steps; i++) paint(checkboxAt(drag.x + dx*i/steps, drag.y + dy*i/steps));
        drag.x = e.clientX; drag.y = e.clientY;
        if (e.cancelable) e.preventDefault();
    }, {passive:false});
    function finishDrag(e) {
        if (!drag || (e && e.pointerId !== drag.id)) return;
        const id = drag.id;
        drag = null;
        try { if (root.hasPointerCapture(id)) root.releasePointerCapture(id); } catch (_) {}
    }
    window.addEventListener('pointerup', e => {
        if (drag && e.pointerId === drag.id) paint(checkboxAt(e.clientX,e.clientY));
        finishDrag(e);
    });
    window.addEventListener('pointercancel', finishDrag);
    root.addEventListener('lostpointercapture', finishDrag);
    window.addEventListener('blur', () => finishDrag());
    // A cancelled or completed drag may be followed by a compatibility click.
    // Clear that guard before the next independent pointer interaction.
    window.addEventListener('pointerdown', () => { if (!drag) suppressClick = false; }, true);
    root.addEventListener('click', e => {
        if (suppressClick && e.detail !== 0) {
            suppressClick = false;
            e.preventDefault();
            e.stopImmediatePropagation();
            return;
        }
        // Native links, selects, buttons and keyboard checkbox activation keep their normal behaviour.
        if (e.target.closest('a, select, button, input, textarea, summary')) return;
        const label = e.target.closest('label');
        if (!label || !root.contains(label)) return;
        const cb = label.querySelector('input[type="checkbox"]');
        if (!cb) return;
        const fileName = pdfFiles[cb.value];
        if (!fileName) return; // Native label selection for sources with no PDF.
        e.preventDefault();
        const startPage = bookStartPages[cb.value] || 1;
        window.open(`${encodeURI(fileName)}#page=${startPage}`, '_blank', 'noopener,noreferrer');
    }, true);
    root.addEventListener('change', e => {
        if (e.target.matches('input[type="checkbox"]')) setSourceChecked(e.target, e.target.checked);
        updateMobileSourceCount();
    });
}

// Helper Function: Escapes special characters
function escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// Helper Function: Cleans up PDF formatting quirks for search matching
function normalizeText(str) {
    if (!str) return "";
    return str
        .replace(/[\u2018\u2019`]/g, "'")
        .replace(/[\u201C\u201D]/g, '"')
        .replace(/-\s+/g, "")
        .replace(/\s+/g, " ")
        .trim();
}

// Escape source content before inserting it into result cards. Apart from being
// safer, this ensures punctuation in quotes/tweets is displayed literally.
function escapeResultText(value) {
    return String(value)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
}

// Highlight without damaging HTML entities or creating nested <mark> tags.
function applyHighlighting(text, query, exact, isExactMatch) {
    const terms = [
        ...(query ? query.split(/\s+/) : []),
        ...(exact ? [exact] : [])
    ].filter(Boolean);
    if (!terms.length) return escapeResultText(text);

    // Prefer the longer expression when both a phrase and a word overlap.
    const unique = [...new Set(terms)].sort((a, b) => b.length - a.length);
    const alternatives = unique.map(escapeRegExp).join('|');
    const boundary = isExactMatch ? '\\b' : '';
    const matcher = new RegExp(boundary + '(' + alternatives + ')' + boundary, 'gi');
    let output = '';
    let previous = 0;
    for (const match of String(text).matchAll(matcher)) {
        output += escapeResultText(text.slice(previous, match.index));
        output += '<mark>' + escapeResultText(match[0]) + '</mark>';
        previous = match.index + match[0].length;
    }
    return output + escapeResultText(text.slice(previous));
}

function sameSearchSource(a, b) {
    return a.book === b.book && (!COMPANION_EDITIONS.has(a.book) || a.chapter === b.chapter);
}
function attrEscape(value) {
    return escapeResultText(value ?? '').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}
function webWritingNote(record){
    const v=WEB_EDITIONS.get(record.book);if(!v)return '';
    const quote=t=>t?`“${escapeResultText(t)}”`:'[absent]';
    const ids=[...new Set([...(record.change_ids||[]),...(record.adjacent_change_ids||[])])];
    const a=WEB_ARTICLES.get(record.article_id);const other=v.mode==='current'?'historical':'current';const alt=a.versions[other];
    const source=v.source_url?`<a href="${attrEscape(v.source_url)}" target="_blank" rel="noopener noreferrer">Source ↗</a>`:'';
    const caution=v.provenance==='user_supplied_reddit_transcription_unverified'?' · Unverified fan transcription; check original before citing.':'';
    const meta=`<p>${v.mode==='current'?'Current official export':'Historical Pottermore'}${v.date?' · '+escapeResultText(v.date):''}${caution} ${source}${a.comparison_url?` · <a href="${attrEscape(a.comparison_url)}" target="_blank" rel="noopener noreferrer">Compare versions ↗</a>`:''}</p>`;
    const lines=ids.map(id=>{const c=WEB_DATA.changes[id];if(!c)return '';const adjacent=(record.adjacent_change_ids||[]).includes(id)&&!(record.change_ids||[]).includes(id);const here=v.mode==='current'?c.current_text:c.historical_text;const there=v.mode==='current'?c.historical_text:c.current_text;
    const label=`${other==='current'?'Current':'Historical'}${alt.date?' · '+alt.date:''} · ${c.kind} · automatic, unreviewed${adjacent?' · adjacent passage':''}`;
    const body=`${quote(here)} → ${quote(there)}`;return (here.length+there.length>320)?`<details><summary>${escapeResultText(label)}</summary><p>${body}</p></details>`:`<p>${escapeResultText(label)}: ${body}</p>`;}).join('');
    return `<div class="companion-notes web-writing-notes">${meta}${lines}</div>`;
}

function companionNote(record) {
    if (!COMPANION_EDITIONS.has(record.book)) return '';
    const notes = [...new Set(record.change_ids || [])].map(id => COMPANION_DATA.changes[id]).filter(Boolean).sort((a,b) => Number(b.quality === "EPUB wording comparison") - Number(a.quality === "EPUB wording comparison"));
    if (!notes.length) return '';
    const quote = (t) => t ? `“${escapeResultText(t)}”` : '∅';
    const item = c => {
        const a = c.a_record_ids.includes(record.record_id);
        const other = a ? c.b_edition : c.a_edition;
        const here = a ? c.a_text : c.b_text;
        const there = a ? c.b_text : c.a_text;
        const anchor = a ? c.a_anchor_only : c.b_anchor_only;
        const label = COMPANION_DATA.editions[other]?.label || other;
        const url = 'Book_Edition_Comparison.html?pair=' + encodeURIComponent(c.pair_id) + '&change=' + encodeURIComponent(c.id);
        const confirmed = c.quality === 'EPUB wording comparison';
        const line = `<a href="${attrEscape(url)}" target="_blank" rel="noopener noreferrer">${escapeResultText(label)} ↗</a> · ${confirmed ? 'Text difference' : 'Unverified comparison'}${anchor ? ' · adjacent passage' : ''}: ${quote(here)} → ${quote(there)}`;
        return here.length + there.length > 320 ? `<details class="companion-long-change"><summary>${escapeResultText(label)} · ${confirmed ? 'Text difference' : 'Unverified comparison'}${anchor ? ' · adjacent passage' : ''}</summary><p>${line}</p></details>` : `<p>${line}</p>`;
    };
    return `<div class="companion-notes" aria-label="Edition differences">${notes.slice(0,3).map(item).join('')}${notes.length>3?`<details class="companion-more-changes"><summary>${notes.length-3} more edition differences</summary>${notes.slice(3).map(item).join('')}</details>`:''}</div>`;
}

// Search operates on one JSON record per tweet exchange, but rendering breaks
// each message into its own paragraph INSIDE the same result card.
function renderResultText(startIndex, endIndex, query, exact, isExactMatch) {
    const rendered = [];
    for (let k = startIndex; k <= endIndex; k++) {
        const record = hpData[k];
        if (record.old_site) { rendered.push(OLD_SITE.render(record, query, exact, isExactMatch)); continue; }
        const isTweet = TWEET_SOURCE_SET.has(record.book);
        const lines = String(record.text_content || '').split(/\n+/).filter(line => line.trim());
        const paragraphs = lines.map(line =>
            '<p class="archive-message">' +
            applyHighlighting(line, query, exact, isExactMatch) +
            '</p>'
        ).join('');
        rendered.push(
            '<div class="archive-record' + (isTweet ? ' archive-tweet-exchange' : '') + '">' +
            paragraphs + (record.ocr_review ? '<p class="companion-notes" style="font-size:.78em;opacity:.75">Scan transcription: '+escapeResultText(record.ocr_review)+'; verify the PDF before quoting.</p>' : '') + companionNote(record) + webWritingNote(record) +
            '</div>'
        );
    }
    return rendered.join('');
}

// 4. Core Search Logic
function performSearch() {
    if (!databasesReady) {
        resultsPanel.textContent = 'Loading the databases. Please search again when loading is complete.';
        return;
    }
    hasRunSearch = true;
    const query = normalizeText(mainSearch.value.toLowerCase());
    const exact = normalizeText(exactPhrase.value.toLowerCase());
    const without = normalizeText(withoutWord.value.toLowerCase());
    const scope = parseInt(searchScope.value);
    const isExactMatch = exactWordToggle.checked;
    const mode = searchMode.value;
    const selectedSources = getSelectedSources();

    resultsPanel.innerHTML = '<p style="padding: 20px;">Searching archive...</p>';

    if (!query && !exact) {
        resultsPanel.innerHTML = '<p style="padding: 20px;">Please enter a search term or exact phrase.</p>';
        return;
    }

    if (selectedSources.length === 0) {
        resultsPanel.innerHTML = '<p style="padding: 20px;">Please select at least one source material to search.</p>';
        return;
    }

    const results = [];

    for (let i = 0; i < hpData.length; i++) {
        let isSourceMatch = selectedSources.includes(hpData[i].book);
        if (!isSourceMatch) continue;

        let combinedText = hpData[i].text_content;
        let j = i + 1;
        let paragraphsAdded = 1;

        while (paragraphsAdded < scope && j < hpData.length && OLD_SITE.same(hpData[j], hpData[i]) && sameSearchSource(hpData[j], hpData[i])) {
            combinedText += " \n " + hpData[j].text_content;
            j++;
            paragraphsAdded++;
        }

        const textToSearch = normalizeText(combinedText.toLowerCase());
        let match = true;

        if (query) {
            const words = query.split(/\s+/);

            if (mode === 'and') {
                for (let word of words) {
                    if (isExactMatch) {
                        const rx = new RegExp('\\b' + escapeRegExp(word) + '\\b', 'i');
                        if (!rx.test(textToSearch)) { match = false; break; }
                    } else {
                        if (!textToSearch.includes(word)) { match = false; break; }
                    }
                }
            } else if (mode === 'or') {
                let anyMatch = false;
                for (let word of words) {
                    if (isExactMatch) {
                        const rx = new RegExp('\\b' + escapeRegExp(word) + '\\b', 'i');
                        if (rx.test(textToSearch)) { anyMatch = true; break; }
                    } else {
                        if (textToSearch.includes(word)) { anyMatch = true; break; }
                    }
                }
                if (!anyMatch) match = false;
            }
        }

        if (match && exact) {
            if (isExactMatch) {
                const rx = new RegExp('\\b' + escapeRegExp(exact) + '\\b', 'i');
                if (!rx.test(textToSearch)) match = false;
            } else {
                if (!textToSearch.includes(exact)) match = false;
            }
        }

        if (match && without) {
            if (isExactMatch) {
                const rx = new RegExp('\\b' + escapeRegExp(without) + '\\b', 'i');
                if (rx.test(textToSearch)) match = false;
            } else {
                if (textToSearch.includes(without)) match = false;
            }
        }

        if (match) {
            results.push({
                book: hpData[i].book,
                display_book: hpData[i].display_book || hpData[i].book,
                chapter: hpData[i].chapter,
                page_number: hpData[i].page_number,
                startIndex: i,
                endIndex: j - 1
            });
            i += (paragraphsAdded - 1);
        }
    }

    displayResults(results, query, exact, isExactMatch);
}

// 5. Display the Results
function displayResults(results, query, exact, isExactMatch) {
    resultsPanel.innerHTML = '';

    if (results.length === 0) {
        resultsPanel.innerHTML = '<p style="padding: 20px;">No matching records found in the selected sources.</p>';
        return;
    }

    let matchCounts = Object.create(null);

    if (query) {
        const words = query.split(/\s+/);
        words.forEach(word => {
            if (word) matchCounts[word] = 0;
        });
    }

    if (exact) {
        matchCounts[exact] = 0;
    }

    results.forEach(result => {
        let blockText = '';
        for (let k = result.startIndex; k <= result.endIndex; k++) {
            blockText += hpData[k].text_content + " ";
        }

        let normalizedBlock = normalizeText(blockText);

        for (let term in matchCounts) {
            const bound = isExactMatch ? '\\b' : '';
            const rx = new RegExp(bound + escapeRegExp(term) + bound, 'gi');
            const matches = normalizedBlock.match(rx);
            if (matches) {
                matchCounts[term] += matches.length;
            }
        }
    });

    let breakdownHTML = Object.keys(matchCounts)
        .map(term => `<span style="color: var(--text-main);">"${escapeResultText(term)}"</span>: ${matchCounts[term]}`)
        .join(' &nbsp;|&nbsp; ');

    const countMessage = document.createElement('p');
    countMessage.style.padding = '0 20px 20px 20px';
    countMessage.style.color = 'var(--text-muted)';
    countMessage.innerHTML = `Found <strong>${results.length} clusters</strong>.<br><span style="font-size: 0.9em; margin-top: 5px; display: inline-block;">Hits: &nbsp; ${breakdownHTML}</span>`;
    resultsPanel.appendChild(countMessage);

    results.forEach((result, index) => {
        const highlightedHTML = renderResultText(
            result.startIndex, result.endIndex, query, exact, isExactMatch
        );

        const card = document.createElement('div');
        card.className = 'result-card';

        const fileName = hpData[result.startIndex].pdf_path || pdfFiles[result.book];
        let pdfButtonHTML = '';

        if (fileName) {
            let searchTerm = '';
            if (exact) {
                searchTerm = exact;
            } else if (query) {
                searchTerm = query.split(/\s+/)[0];
            }

            const validPage = Number(result.page_number);
            const pageNum = Number.isInteger(validPage) && validPage > 0 ? validPage : 1;
            const unknownPage = COMPANION_EDITIONS.has(result.book) && !(Number.isInteger(validPage) && validPage > 0);
            const pdfUrl = `${fileName}#page=${pageNum}&search=${encodeURIComponent(searchTerm)}`;

            pdfButtonHTML = `<a href="${encodeURI(fileName)}#page=${pageNum}&search=${encodeURIComponent(searchTerm)}" target="_blank" rel="noopener noreferrer" class="action-btn pdf-action" style="background-color: var(--accent-color); color: #fff;"><span class="desktop-label">${unknownPage ? "Open PDF (page unverified)" : "Open in PDF"}</span><span class="mobile-label">PDF ↗</span></a>`;
        }

        card.innerHTML = `
            <div class="result-meta">
                <span class="book-title">${escapeResultText(result.display_book || result.book)}${COMPANION_EDITIONS.has(result.book) ? ' · ' + escapeResultText(COMPANION_EDITIONS.get(result.book).label) : ''}</span><span class="meta-separator" aria-hidden="true">|</span>
                <span class="chapter-title">${escapeResultText(result.chapter || '')}</span><span class="meta-separator" aria-hidden="true">|</span>
                <span class="page-num">${result.page_number == null && COMPANION_EDITIONS.has(result.book) ? "Page unverified" : "Page " + escapeResultText(result.page_number)}</span>
            </div>
            <div class="result-text" id="text-block-${index}">
                ${highlightedHTML}
            </div>
            <div class="result-actions">
                <button class="action-btn expand-back-btn" data-block-id="${index}" data-start="${result.startIndex}" data-end="${result.endIndex}" aria-label="Expand backward"><span class="desktop-label">Expand Backward</span><span class="mobile-label">← Back</span></button>
                <button class="action-btn expand-fwd-btn" data-block-id="${index}" data-start="${result.startIndex}" data-end="${result.endIndex}" aria-label="Expand forward"><span class="desktop-label">Expand Forward</span><span class="mobile-label">Next →</span></button>
                ${pdfButtonHTML}
            </div>
        `;
        resultsPanel.appendChild(card);
    });

    document.querySelectorAll('.expand-back-btn').forEach(btn => {
        btn.addEventListener('click', function () { expandDynamic(this, 'backward', query, exact, isExactMatch); });
    });
    document.querySelectorAll('.expand-fwd-btn').forEach(btn => {
        btn.addEventListener('click', function () { expandDynamic(this, 'forward', query, exact, isExactMatch); });
    });
}

// 6. Dynamic Infinite "Expand Quote" with Highlight Retention
function expandDynamic(button, direction, query, exact, isExactMatch) {
    const blockId = button.getAttribute('data-block-id');
    const backBtn = button.parentNode.querySelector('.expand-back-btn');
    const fwdBtn = button.parentNode.querySelector('.expand-fwd-btn');

    let startIndex = parseInt(backBtn.getAttribute('data-start'));
    let endIndex = parseInt(fwdBtn.getAttribute('data-end'));

    if (direction === 'backward' && startIndex > 0 && OLD_SITE.same(hpData[startIndex-1],hpData[startIndex])) {
        if (sameSearchSource(hpData[startIndex - 1], hpData[startIndex])) {
            startIndex -= 1;
        }
    } else if (direction === 'forward' && endIndex < hpData.length - 1 && OLD_SITE.same(hpData[endIndex+1],hpData[endIndex])) {
        if (sameSearchSource(hpData[endIndex + 1], hpData[endIndex])) {
            endIndex += 1;
        }
    }

    backBtn.setAttribute('data-start', startIndex);
    fwdBtn.setAttribute('data-end', endIndex);

    const textContainer = document.getElementById(`text-block-${blockId}`);
    textContainer.innerHTML = renderResultText(
        startIndex, endIndex, query, exact, isExactMatch
    );
}

// 7. Dynamic Highlight Styling Controls
const markBold = document.getElementById('mark-bold');
const markItalic = document.getElementById('mark-italic');
const markColor = document.getElementById('mark-color');
const markOpacity = document.getElementById('mark-opacity');

function updateHighlightStyle() {
    const root = document.documentElement;
    root.style.setProperty('--mark-weight', markBold.checked ? 'bold' : 'normal');
    root.style.setProperty('--mark-style', markItalic.checked ? 'italic' : 'normal');

    const hex = markColor.value;
    const r = parseInt(hex.substr(1, 2), 16);
    const g = parseInt(hex.substr(3, 2), 16);
    const b = parseInt(hex.substr(5, 2), 16);
    const opacity = markOpacity.value;

    root.style.setProperty('--mark-bg', `rgba(${r}, ${g}, ${b}, ${opacity})`);

    if (parseFloat(opacity) > 0.4) {
        root.style.setProperty('--mark-text-color', '#fff');
    } else {
        root.style.setProperty('--mark-text-color', 'inherit');
    }
}

[markBold, markItalic, markColor, markOpacity].forEach(input => {
    input.addEventListener('input', updateHighlightStyle);
});
updateHighlightStyle();

// Old JKRowling.com: switch only the chosen website witness; preserve all other data.
OLD_SITE.bind(()=>{
    if(!hpData.length) return;
    hpData=hpData.filter(r=>!r.old_site).concat(OLD_SITE.records());
    OLD_SITE.register(ALLOWED_SOURCES,pdfFiles,bookStartPages);
    if(mainSearch.value.trim()||exactPhrase.value.trim()) performSearch();
});


(function removeReferenceBooks() {
    const root = document.querySelector('#source-checkboxes');
    if (!root) return;

    const titles = [
        'Harry Potter: A History of Magic',
        'Harry Potter: A Journey Through a History of Magic'
    ];

    const blocks = root.querySelectorAll(
        'div, section, article, li, p, tr, label'
    );

    [...blocks].reverse().forEach(block => {
        const text = block.textContent.replace(/\s+/g, ' ').trim();

        const matches = titles.filter(title =>
            text.includes(title)
        );

        if (
            matches.length === 1 &&
            text.includes('Reference only') &&
            !block.querySelector('input, select, button')
        ) {
            block.remove();
        }
    });
})();