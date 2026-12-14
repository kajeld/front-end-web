
'use strict';


/* =========================================
   01. SELECT WEBSITE ELEMENTS
========================================= */

const site = document.querySelector('#site');

const home = document.querySelector('#home');

const nav = document.querySelector('#main-nav');

const menu = document.querySelector('.menu-toggle');

const revealButton = document.querySelector('.reveal-toggle');

const grid = document.querySelector('#article-grid');

const reader = document.querySelector('#article-reader');

const articlesPage = document.querySelector('#articles');

const articleStatus = document.querySelector('#article-status');

const closeButton = document.querySelector('#close-article');

const brandMark = document.querySelector('.brand-mark');

const brandMobile = document.querySelector('.brand-mobile');


const mobile = window.matchMedia('(max-width: 760px)');

const hover = window.matchMedia(
    '(hover: hover) and (pointer: fine)'
);


/* =========================================
   02. WEBSITE DATA AND FILE PATHS
========================================= */

let articles = [];

let previousPage = null;

let currentArticle = null;

let restoreArticleFocus = null;

let lastPointer = null;

let swipeStart = null;


/* Article images are inside assets/images */

const imageFolder = 'assets/images/';


/* =========================================
   03. PRELOAD DISPLAY FONT
========================================= */

if (document.fonts) {

    document.fonts.load('400 24px MaszynaAEG')

        .catch(console.warn);

}


/* =========================================
   04. CREATE VERTICAL NAVIGATION
========================================= */


/* Each word has a fixed outer container.

   The inner word holds all the letters.

   CSS handles the font change, sizing
   and tighter vertical spacing.
*/

for (const link of nav.querySelectorAll('.nav-link')) {

    const word = link.dataset.label;

    link.setAttribute('aria-label', word);

    link.style.setProperty('--letters', word.length);


    const wordContainer = document.createElement('span');

    wordContainer.className = 'nav-word';

    wordContainer.setAttribute('aria-hidden', 'true');


    for (const character of word) {

        const letter = document.createElement('span');

        letter.className = 'nav-letter';

        letter.textContent = character;

        wordContainer.append(letter);

    }


    link.replaceChildren(wordContainer);

}


/* =========================================
   05. LOAD ARTICLES FROM JSON
========================================= */

async function loadArticles() {

    articleStatus.textContent = 'Loading articles...';


    try {

        const response = await fetch('articles.json');

        if (!response.ok) {

            throw new Error(
                `Could not load articles.json: ${response.status}`
            );

        }


        const data = await response.json();


        if (!Array.isArray(data)) {

            throw new Error(
                'articles.json must contain an array of articles.'
            );

        }


        articles = data;

        articleStatus.textContent = '';


        if (articles.length === 0) {

            articleStatus.textContent = 'No articles yet.';

        }


        renderArticleGrid();

        route();


    } catch (error) {

        console.error(error);

        articleStatus.textContent =
            'Articles could not be loaded.';


    }

}


/* =========================================
   06. GENERATE ARTICLE GRID
========================================= */

function renderArticleGrid() {

    grid.replaceChildren();


    for (const article of articles) {


        /* Article link */

        const card = document.createElement('a');

        card.href = `#articles/${article.id}`;

        card.className = 'article-card';

        card.dataset.article = String(article.id);

        card.setAttribute(
            'aria-label',
            `Read ${article.title}`
        );


        /* Article thumbnail */

        const img = document.createElement('img');

        img.src = imageFolder + article.image;

        img.alt = article.alt || '';

        img.loading = 'lazy';

        img.decoding = 'async';


        /* Helpful console message if an image is missing */

        img.addEventListener('error', () => {

            console.warn(
                `Article image could not load: ${img.src}`
            );

        });


        /* Article title */

        const title = document.createElement('h2');

        title.textContent = article.title;


        /* Article author */

        const author = document.createElement('p');

        author.textContent = article.author;


        /* Add everything to the article grid */

        card.append(img, title, author);

        grid.append(card);

    }

}


/* =========================================
   07. OPEN ARTICLE READING PANEL
========================================= */

function openArticle(article) {

    currentArticle = String(article.id);


    /* Update article image */

    const image = document.querySelector('#article-image');

    image.src = imageFolder + article.image;

    image.alt = article.alt || '';


    /* Update title */

    document.querySelector('#article-title').textContent =

        article.title;


    /* Update author */

    document.querySelector('#article-author').textContent =

        article.author;


    /* Update article body */

    const body = document.querySelector('#article-body');

    body.replaceChildren();


    for (const paragraph of article.body || []) {

        const p = document.createElement('p');

        p.textContent = paragraph;

        body.append(p);

    }


    /* Open the white reading panel */

    reader.hidden = false;

    articlesPage.classList.add('reading');

    document.body.classList.add('article-open');


    /* Indicate which article is selected */

    for (const card of grid.children) {

        if (card.dataset.article === currentArticle) {

            card.setAttribute('aria-current', 'true');

        } else {

            card.removeAttribute('aria-current');

        }

    }


    /* Start at the top of the new article */

    reader.scrollTop = 0;


    if (mobile.matches) {

        window.scrollTo(0, 0);

    }

}


/* =========================================
   08. HIDE ARTICLE READING PANEL
========================================= */

function hideArticle() {


    /* Hide the right-hand reading pane */

    reader.hidden = true;


    /* Restore the full blue background */

    articlesPage.classList.remove('reading');

    document.body.classList.remove('article-open');


    /* Remove selected article state */

    for (const card of grid.children) {

        card.removeAttribute('aria-current');

    }


    currentArticle = null;

}


/* =========================================
   09. CLOSE ARTICLE BUTTON
========================================= */

function closeArticle() {

    if (!currentArticle) {

        return;

    }


    /* Remember which article was opened */

    restoreArticleFocus = currentArticle;


    /* Return to the article index */

    location.hash = 'articles';

}


closeButton.addEventListener('click', closeArticle);


/* =========================================
   10. CHANGE LOGO COLORS BY PAGE
========================================= */

function updateBrand(page) {


    /* Articles and Archives use white logos.

       Homepage and About use pink logos.
    */

    const useWhiteLogo =

        page === 'articles' ||

        page === 'archives';


    brandMark.src = useWhiteLogo

        ? 'assets/images/logo-mark-white.svg'

        : 'assets/images/logo-mark-pink.svg';


    brandMobile.src = useWhiteLogo

        ? 'assets/images/logo-full-white.svg'

        : 'assets/images/logo-full-pink.svg';

}


/* =========================================
   11. MOBILE HAMBURGER MENU
========================================= */

function setMenu(open) {

    menu.setAttribute(

        'aria-expanded',

        String(open)

    );


    menu.setAttribute(

        'aria-label',

        open ? 'Close menu' : 'Open menu'

    );


    nav.classList.toggle('menu-open', open);

}


menu.addEventListener('click', () => {

    const isOpen =

        menu.getAttribute('aria-expanded') === 'true';

    setMenu(!isOpen);

});


nav.addEventListener('click', event => {

    if (event.target.closest('a')) {

        setMenu(false);

    }

});


/* =========================================
   12. TAGLINE VISIBILITY
========================================= */

function setTagline(visible) {

    home.classList.toggle(

        'tagline-visible',

        visible

    );


    revealButton.setAttribute(

        'aria-pressed',

        String(visible)

    );

}


function isHome() {

    return document.body.dataset.page === 'home';

}


function interactive(target) {

    return Boolean(

        target.closest(

            'a, button, input, select, textarea'

        )

    );

}


/* =========================================
   13. DESKTOP TAGLINE HOVER
========================================= */

site.addEventListener('pointermove', event => {


    /* Only activate on the desktop homepage */

    if (

        !isHome() ||

        mobile.matches ||

        !hover.matches ||

        event.pointerType !== 'mouse'

    ) {

        return;

    }


    /* Detect actual cursor movement */

    const moved =

        event.movementX !== 0 ||

        event.movementY !== 0 ||

        (

            lastPointer !== null &&

            (

                lastPointer.x !== event.clientX ||

                lastPointer.y !== event.clientY

            )

        );


    lastPointer = {

        x: event.clientX,

        y: event.clientY

    };


    if (!moved) {

        return;

    }


    /* Reveal tagline over white space.

       Hide it over links, logos and buttons.
    */

    setTagline(!interactive(event.target));

});


/* Hide tagline when cursor leaves website */

site.addEventListener('pointerleave', () => {

    if (!mobile.matches) {

        setTagline(false);

        lastPointer = null;

    }

});


/* Hide tagline while using keyboard navigation */

nav.addEventListener('focusin', () => {

    if (!mobile.matches) {

        setTagline(false);

    }

});


/* =========================================
   14. MOBILE SWIPE INTERACTION
========================================= */


/* Record where the user starts swiping */

home.addEventListener('pointerdown', event => {

    if (

        !mobile.matches ||

        event.pointerType === 'mouse' ||

        !event.isPrimary ||

        interactive(event.target)

    ) {

        return;

    }


    swipeStart = {

        id: event.pointerId,

        x: event.clientX,

        y: event.clientY

    };


    home.setPointerCapture(event.pointerId);

});


/* Determine whether the user swiped */

home.addEventListener('pointerup', event => {

    if (

        !swipeStart ||

        swipeStart.id !== event.pointerId

    ) {

        return;

    }


    const distance = Math.hypot(

        event.clientX - swipeStart.x,

        event.clientY - swipeStart.y

    );


    swipeStart = null;


    /* Swipe once to reveal.

       Swipe again to hide.
    */

    if (distance >= 45) {

        setTagline(

            !home.classList.contains('tagline-visible')

        );

    }

});


home.addEventListener('pointercancel', () => {

    swipeStart = null;

});


/* Accessible alternative to swiping */

revealButton.addEventListener('click', () => {

    setTagline(

        !home.classList.contains('tagline-visible')

    );

});


/* =========================================
   15. ESCAPE KEY
========================================= */

document.addEventListener('keydown', event => {

    if (event.key !== 'Escape') {

        return;

    }


    /* Close hamburger menu first */

    if (menu.getAttribute('aria-expanded') === 'true') {

        setMenu(false);

        menu.focus();

        return;

    }


    /* Close selected article */

    if (

        document.body.dataset.page === 'articles' &&

        currentArticle

    ) {

        closeArticle();

        return;

    }


    /* Otherwise hide the tagline */

    setTagline(false);

});


/* =========================================
   16. PAGE ROUTING
========================================= */

function route() {


    /* Read current URL hash */

    let [page, articleID] =

        location.hash.slice(1).split('/');


    const validPages = [

        'home',

        'articles',

        'archives',

        'about'

    ];


    /* Default to homepage */

    if (!validPages.includes(page)) {

        page = 'home';

    }


    const pageChanged = previousPage !== page;


    /* Update page state for CSS colors */

    document.body.dataset.page = page;


    /* Show only the selected section */

    for (const section of document.querySelectorAll('.page')) {

        section.hidden = section.id !== page;

    }


    /* Update logo colors */

    updateBrand(page);


    /* Update current navigation link */

    for (const link of nav.querySelectorAll('.nav-link')) {

        if (link.getAttribute('href') === `#${page}`) {

            link.setAttribute('aria-current', 'page');

        } else {

            link.removeAttribute('aria-current');

        }

    }


    /* Close the mobile menu */

    setMenu(false);


    /* Reset tagline when changing pages */

    if (pageChanged) {

        setTagline(false);

        lastPointer = null;

        swipeStart = null;

        window.scrollTo(0, 0);

    }


    /* =====================================
       ARTICLES PAGE BEHAVIOR
    ===================================== */

    if (page === 'articles') {


        if (pageChanged) {

            document.querySelector('.article-index')

                .scrollTop = 0;

        }


        /* Find the selected article */

        const selected = articles.find(

            article => String(article.id) === articleID

        );


        if (selected) {


            /* Open article on right */

            if (currentArticle !== String(selected.id)) {

                openArticle(selected);

                closeButton.focus({
                    preventScroll: true
                });

            }


            document.title =

                `${selected.title} — STATIC Magazine`;


        } else {


            /* No article selected:

               Keep right side completely empty.
            */

            hideArticle();

            document.title = 'Articles — STATIC Magazine';


            /* Return keyboard focus to the selected card */

            if (restoreArticleFocus !== null) {

                const card = [...grid.children].find(

                    item =>

                        item.dataset.article === restoreArticleFocus

                );


                if (card) {

                    card.focus();

                }


                restoreArticleFocus = null;

            }

        }


    } else {


        /* Close article when leaving articles page */

        hideArticle();

        restoreArticleFocus = null;


        /* Update browser tab title */

        document.title = page === 'home'

            ? 'STATIC Magazine'

            : `${page[0].toUpperCase()}${page.slice(1)} — STATIC Magazine`;

    }


    previousPage = page;

}


/* =========================================
   17. WEBSITE EVENTS
========================================= */


/* Handle page navigation and browser history */

window.addEventListener('hashchange', route);


/* Reset interactive states when resizing */

mobile.addEventListener('change', () => {

    setMenu(false);

    setTagline(false);

    swipeStart = null;

});


/* =========================================
   18. INITIALIZE WEBSITE
========================================= */


/* Show the current page */

route();


/* Load article data in the background */

loadArticles();
