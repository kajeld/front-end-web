
// ARRAYS FOR THE TWO INDEXES

let discoveryTracks = [];
let personalTracks = [];

// Information about the currently selected song.

let selectedTrack = null;
let selectedNumber = 0;
let selectedBar = null;

let openedTrack = null;
let openedBar = null;
let openedPage = "";

let currentPage = "discovery";
let hoverTimer;
let requestNumber = 0;

let audio = document.getElementById("audio");


// A shorter way to select an HTML element by its ID.

function get(id) {
    return document.getElementById(id);
}


// FORMAT NUMBERS

// Turns numbers such as 1 and 12 into 001 and 012.

function indexNumber(number) {
    return String(number).padStart(3, "0");
}


// Turns seconds into minutes and seconds.

function formatTime(seconds) {

    if (!Number.isFinite(seconds) || seconds < 0) {
        return "--:--";
    }

    let minutes = Math.floor(seconds / 60);
    let remainingSeconds = Math.floor(seconds % 60);

    return String(minutes).padStart(2, "0") + ":" +
           String(remainingSeconds).padStart(2, "0");
}


// ========================================
// LOADING ANIMATION
// ========================================

let loadingColors = [
    "#A4A95B",
    "#91AAB4",
    "#6D3F61",
    "#C9A0B0",
    "#594635",
    "#3D6391",
    "#CE985E",
    "#D6D0A5",
    "#547762"
];

let loadingSquares = document.querySelectorAll(".loading-grid span");

let colorPosition = 0;


function changeLoadingColors() {

    for (let i = 0; i < loadingSquares.length; i++) {

        let position = (i + colorPosition) % loadingColors.length;

        loadingSquares[i].style.backgroundColor = loadingColors[position];
    }

    colorPosition++;
}


changeLoadingColors();

let loadingAnimation;

if (!window.matchMedia("(prefers-reduced-motion: reduce)").matches) {

    loadingAnimation = setInterval(changeLoadingColors, 400);
}


// End the loading screen after five seconds.

setTimeout(function() {

    clearInterval(loadingAnimation);

    get("loading").hidden = true;
    get("site").hidden = false;

}, 5000);


// ========================================
// ITUNES SEARCH API
// ========================================

// Requests music information from Apple's catalog.
// JSONP allows the request to work on a static website.

function requestSongs(endpoint, parameters) {

    return new Promise(function(resolve) {

        requestNumber++;

        let callbackName = "musicCallback" + requestNumber;

        let script = document.createElement("script");

        let query = new URLSearchParams(parameters);

        query.set("country", "US");
        query.set("callback", callbackName);


        function finish(results) {

            clearTimeout(timer);

            script.remove();

            delete window[callbackName];

            let songs = [];

            for (let i = 0; i < results.length; i++) {

                if (results[i].kind === "song") {

                    songs.push(results[i]);
                }
            }

            resolve(songs);
        }


        window[callbackName] = function(data) {

            finish(data.results || []);
        };


        script.onerror = function() {

            finish([]);
        };


        let timer = setTimeout(function() {

            finish([]);

        }, 12000);


        script.src = "https://itunes.apple.com/" +
                     endpoint + "?" + query.toString();

        document.head.appendChild(script);

    });
}


// ========================================
// ORGANIZE MUSIC INFORMATION
// ========================================

// Convert Apple's property names into shorter names
// that are easier to use throughout the website.

function createTrack(song) {

    let thumbnail = song.artworkUrl100 || song.artworkUrl60 || "";

    // Request larger, higher-quality album artwork.

    let largeArtwork = thumbnail.replace("100x100", "600x600");
    largeArtwork = largeArtwork.replace("60x60", "600x600");

    let track = {

        id: song.trackId,

        title: song.trackName,

        artist: song.artistName,

        album: song.collectionName || "—",

        length: song.trackTimeMillis,

        date: song.releaseDate,

        rating: song.trackExplicitness,

        thumbnail: thumbnail,

        artwork: largeArtwork,

        preview: song.previewUrl || "",

        store: song.trackViewUrl || "",

        color: "",

        hue: 361,

        lightness: 0,

        textColor: "#202020"

    };

    return track;
}


// Display high-resolution artwork.
// Use the original thumbnail only if the large image fails.

function showArtwork(image, track) {

    image.alt = "Album artwork for " + track.album;

    image.hidden = !track.artwork;

    if (!track.artwork) {

        image.removeAttribute("src");
        return;
    }

    image.onerror = function() {

        image.onerror = null;

        image.src = track.thumbnail;
    };

    image.src = track.artwork;
}


// ========================================
// COLOR THIEF
// ========================================

// Extract the dominant color from a song's album cover.

async function extractColor(track) {

    try {

        let image = new Image();

        image.crossOrigin = "anonymous";

        // A small image is enough for extracting color.
        // The large image is only needed for displaying artwork.

        image.src = track.thumbnail;

        await image.decode();

        let color = await ColorThief.getColor(image, {
            quality: 10,
            ignoreWhite: false
        });

        if (color) {

            // Get the hexadecimal color.

            track.color = color.hex().toUpperCase();

            // Get hue, saturation and lightness.

            let hsl = color.hsl();

            track.hue = hsl.h;

            track.lightness = hsl.l;

            // Move nearly black, white and gray colors
            // to the end of the spectrum.

            if (hsl.s < 12 || hsl.l < 7 || hsl.l > 95) {

                track.hue = 360;
            }

            // Color Thief chooses black or white text for us.

            track.textColor = color.textColor;
        }

    } catch (error) {

        console.log("Could not extract color for " + track.title);
    }

    return track;
}


// ========================================
// SORT SONGS BY COLOR
// ========================================

function sortByColor(a, b) {

    // Arrange neutral colors from light to dark.

    if (a.hue === 360 && b.hue === 360) {

        return b.lightness - a.lightness;
    }

    // If two colors have the same hue,
    // arrange them according to lightness.

    if (a.hue === b.hue) {

        return a.lightness - b.lightness;
    }

    // Otherwise, sort from the lowest to highest hue.

    return a.hue - b.hue;
}


// ========================================
// FIND THE CORRECT SONG
// ========================================

// Remove differences in capitalization,
// punctuation and accents when comparing titles.

function cleanText(text) {

    return String(text || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}


function findSong(seed, songs) {

    let wantedTitle = cleanText(seed.title);
    let wantedArtist = cleanText(seed.artist);

    // First look for the exact track ID.

    for (let i = 0; i < songs.length; i++) {

        if (seed.trackId === songs[i].trackId) {

            return songs[i];
        }
    }

    // If the ID is unavailable, compare the title and artist.

    for (let i = 0; i < songs.length; i++) {

        let title = cleanText(songs[i].trackName);
        let artist = cleanText(songs[i].artistName);

        let sameArtist = artist.includes(wantedArtist) ||
                         wantedArtist.includes(artist);

        if (sameArtist && title === wantedTitle) {

            return songs[i];
        }

        // Allow remastered versions of the same song.

        if (sameArtist &&
            title.startsWith(wantedTitle + " ") &&
            title.includes("remaster")) {

            return songs[i];
        }
    }

    return null;
}


// ========================================
// LOAD THE DISCOVERY INDEX
// ========================================

async function loadDiscovery() {

    get("discovery-status").textContent = "loading records…";

    try {

        let response = await fetch("tracks.json");

        if (!response.ok) {

            throw new Error("Could not load tracks.json");
        }

        let seeds = await response.json();

        let trackIds = [];
        let albumIds = [];
        let requests = [];


        // Separate track IDs from album IDs.

        for (let i = 0; i < seeds.length; i++) {

            if (seeds[i].trackId) {

                trackIds.push(seeds[i].trackId);
            }

            if (seeds[i].albumId &&
                !albumIds.includes(seeds[i].albumId)) {

                albumIds.push(seeds[i].albumId);
            }
        }


        // Retrieve all known track IDs in one request.

        if (trackIds.length > 0) {

            requests.push(requestSongs("lookup", {
                id: trackIds.join(",")
            }));
        }


        // Retrieve the tracks from any specified albums.

        for (let i = 0; i < albumIds.length; i++) {

            requests.push(requestSongs("lookup", {
                id: albumIds[i],
                entity: "song",
                limit: 200
            }));
        }


        // Run the requests together instead of one at a time.

        let results = await Promise.all(requests);

        let allSongs = [];

        for (let i = 0; i < results.length; i++) {

            allSongs = allSongs.concat(results[i]);
        }


        let missingSongs = [];
        let colorRequests = [];


        // Match each song in tracks.json to Apple's results.

        for (let i = 0; i < seeds.length; i++) {

            let song = findSong(seeds[i], allSongs);

            if (song) {

                let track = createTrack(song);

                colorRequests.push(extractColor(track));

            } else {

                missingSongs.push(seeds[i]);
            }
        }


        // Automatically search for missing songs.
        // Limit fallback searches to avoid too many API calls.

        let missingRequests = [];

        let fallbackLimit = Math.min(missingSongs.length, 10);

        for (let i = 0; i < fallbackLimit; i++) {

            missingRequests.push(requestSongs("search", {

                term: missingSongs[i].title + " " + missingSongs[i].artist,

                media: "music",

                entity: "song",

                limit: 25

            }));
        }


        // Display the successfully retrieved tracks.

        discoveryTracks = await Promise.all(colorRequests);

        renderSpectrum("discovery");


        // Add the tracks found through the automatic searches.

        let extraResults = await Promise.all(missingRequests);

        let extraColors = [];

        for (let i = 0; i < extraResults.length; i++) {

            let song = findSong(missingSongs[i], extraResults[i]);

            if (song) {

                let track = createTrack(song);

                extraColors.push(extractColor(track));

            } else {

                console.log(
                    "Song unavailable: " + missingSongs[i].title
                );
            }
        }


        let extraTracks = await Promise.all(extraColors);

        discoveryTracks = discoveryTracks.concat(extraTracks);

        renderSpectrum("discovery");


        // Only display an error if songs are still missing
        // after the automatic searches.

        if (discoveryTracks.length < seeds.length) {

            get("discovery-status").textContent =
                (seeds.length - discoveryTracks.length) +
                " records currently unavailable.";

        } else {

            get("discovery-status").textContent = "";
        }

    } catch (error) {

        console.log(error);

        get("discovery-status").textContent =
            "The index could not load. Please refresh the page.";
    }
}


// ========================================
// CREATE THE COLORED BARS
// ========================================

function renderSpectrum(page) {

    let tracks;

    if (page === "discovery") {

        tracks = discoveryTracks;

    } else {

        tracks = personalTracks;
    }


    // Sort the selected array by color.

    tracks.sort(sortByColor);


    let spectrum = get(page + "-spectrum");

    hideHover();

    spectrum.innerHTML = "";


    // Create one button for each song.

    for (let i = 0; i < tracks.length; i++) {

        let track = tracks[i];

        let bar = document.createElement("button");

        bar.className = "swatch";

        bar.type = "button";

        bar.setAttribute("aria-label", track.title + " by " + track.artist);


        // The button's background is the album's dominant color.

        if (track.color) {

            bar.style.backgroundColor = track.color;

        } else {

            bar.classList.add("unavailable");
        }


        // Display the preview when hovering.

        bar.addEventListener("mouseenter", function() {

            showHover(track, i + 1, bar);
        });


        bar.addEventListener("mouseleave", function() {

            scheduleHide();
        });


        // Clicking also works for touchscreen devices.

        bar.addEventListener("click", function() {

            showHover(track, i + 1, bar);
        });


        // Allow keyboard users to explore the same songs.

        bar.addEventListener("focus", function() {

            showHover(track, i + 1, bar);
        });


        bar.addEventListener("keydown", function(event) {

            if (event.key === "ArrowDown") {

                event.preventDefault();

                showHover(track, i + 1, bar);

                get("open-record").focus();
            }
        });


        bar.addEventListener("blur", scheduleHide);


        // Add the new colored bar to the spectrum.

        spectrum.appendChild(bar);


        // Update the record number if the index changes
        // while a record is open.

        if (openedTrack === track && openedPage === page) {

            openedBar = bar;

            get("entry-number").textContent =
                "entry no. " + indexNumber(i + 1);
        }
    }


    // Update the numbers below the spectrum.

    get(page + "-numbers").hidden = tracks.length === 0;

    get(page + "-total").textContent = indexNumber(tracks.length);


    // Update the personal collection count.

    if (page === "personal") {

        if (tracks.length > 0) {

            get("personal-count").textContent =
                "001 – " + indexNumber(tracks.length);

        } else {

            get("personal-count").textContent = "";
        }
    }
}


// ========================================
// HOVER CARD
// ========================================

function showHover(track, number, bar) {

    clearTimeout(hoverTimer);

    selectedTrack = track;
    selectedNumber = number;
    selectedBar = bar;


    get("hover-number").textContent = indexNumber(number);

    get("hover-hex").textContent = track.color || "unavailable";

    get("hover-title").textContent = track.title;

    get("hover-artist").textContent = track.artist;


    showArtwork(get("hover-art"), track);


    get("hover-card").hidden = false;

    positionHover();
}


// Position the card underneath the selected colored bar.

function positionHover() {

    let card = get("hover-card");

    if (!selectedBar || card.hidden) {

        return;
    }

    let barPosition = selectedBar.getBoundingClientRect();

    let center = barPosition.left + barPosition.width / 2;

    let left = center - card.offsetWidth / 2;


    // Prevent the card from going off the left of the screen.

    if (left < 12) {

        left = 12;
    }


    // Prevent the card from going off the right of the screen.

    if (left + card.offsetWidth > window.innerWidth - 12) {

        left = window.innerWidth - card.offsetWidth - 12;
    }


    let top = barPosition.bottom + 7;

    let above = barPosition.top - card.offsetHeight - 7;

    card.classList.remove("above");


    // Put the card above the bar if there is not enough
    // space below it but there is enough space above it.

    if (top + card.offsetHeight > window.innerHeight && above >= 12) {

        top = above;

        card.classList.add("above");

    } else if (top + card.offsetHeight > window.innerHeight) {

        top = Math.max(12, window.innerHeight - card.offsetHeight - 12);
    }


    card.style.left = left + "px";

    card.style.top = top + "px";


    // Keep the little pointer aligned with the selected bar.

    let pointer = center - left - 6;

    pointer = Math.max(4, pointer);

    pointer = Math.min(card.offsetWidth - 16, pointer);

    get("hover-pointer").style.left = pointer + "px";
}


function hideHover() {

    clearTimeout(hoverTimer);

    get("hover-card").hidden = true;

    selectedTrack = null;

    selectedBar = null;
}


// Give the user time to move the mouse from the bar
// into the hover card without it disappearing.

function scheduleHide() {

    clearTimeout(hoverTimer);

    hoverTimer = setTimeout(function() {

        let card = get("hover-card");

        if (!card.matches(":hover") &&
            !card.contains(document.activeElement)) {

            hideHover();
        }

    }, 250);
}


get("hover-card").addEventListener("mouseenter", function() {

    clearTimeout(hoverTimer);
});


get("hover-card").addEventListener("mouseleave", scheduleHide);

get("hover-card").addEventListener("focusout", scheduleHide);

get("hover-art").addEventListener("load", positionHover);

window.addEventListener("resize", positionHover);

window.addEventListener("scroll", positionHover, true);


// Close the hover card when clicking elsewhere.

document.addEventListener("click", function(event) {

    if (!event.target.closest(".swatch") &&
        !event.target.closest("#hover-card")) {

        hideHover();
    }
});


// Open the expanded record.

get("open-record").addEventListener("click", function() {

    if (selectedTrack) {

        openRecord(selectedTrack, selectedNumber, selectedBar);
    }
});


// ========================================
// EXPANDED RECORD VIEW
// ========================================

function openRecord(track, number, bar) {

    hideHover();

    stopAudio();

    openedTrack = track;

    openedBar = bar;

    openedPage = currentPage;


    // Change the background and text colors.

    let record = get("record");

    record.style.backgroundColor = track.color || "#e5e5df";

    record.style.color = track.textColor;


    // Fill in the song's information.

    get("entry-number").textContent =
        "entry no. " + indexNumber(number);

    get("record-hex").textContent = track.color || "unavailable";

    get("record-artist").textContent = track.artist;

    get("record-album").textContent = track.album;

    get("record-title").textContent = track.title;

    get("record-length").textContent = formatTime(track.length / 1000);


    // Format the release date.

    if (track.date) {

        get("record-date").textContent =
            track.date.substring(0, 10).replaceAll("-", ".");

    } else {

        get("record-date").textContent = "—";
    }


    // Format the explicit rating.

    if (track.rating === "explicit") {

        get("record-rating").textContent = "Explicit";

    } else if (track.rating === "cleaned") {

        get("record-rating").textContent = "Cleaned";

    } else if (track.rating === "notExplicit") {

        get("record-rating").textContent = "Clean";

    } else {

        get("record-rating").textContent = "—";
    }


    // Show high-resolution album artwork.

    showArtwork(get("record-art"), track);


    // Add the iTunes link.

    get("store-link").href = track.store;

    get("store-link").hidden = !track.store;


    // Prepare the audio preview.

    if (track.preview) {

        audio.src = track.preview;

        get("play").disabled = false;

        get("attribution").hidden = false;

    } else {

        get("play").disabled = true;

        get("attribution").hidden = true;

        get("audio-status").textContent = "audio preview unavailable";
    }


    // Collapse the rest of the page.

    record.hidden = false;

    document.body.classList.add("record-open");

    window.scrollTo(0, 0);

    get("close-record").focus();
}


// Close the expanded record.

function closeRecord(restoreFocus) {

    stopAudio();

    get("record").hidden = true;

    document.body.classList.remove("record-open");

    if (restoreFocus && openedBar) {

        openedBar.focus();

        hideHover();
    }

    openedTrack = null;

    openedBar = null;

    openedPage = "";
}


get("close-record").addEventListener("click", function() {

    closeRecord(true);
});


// Allow the Escape key to close the hover card or record.

document.addEventListener("keydown", function(event) {

    if (event.key === "Escape") {

        if (!get("hover-card").hidden) {

            hideHover();

        } else if (!get("record").hidden) {

            closeRecord(true);
        }
    }
});


// ========================================
// AUDIO PLAYER
// ========================================

function stopAudio() {

    audio.pause();

    audio.removeAttribute("src");

    audio.load();

    get("play").textContent = "▶";

    get("play").setAttribute("aria-label", "Play preview");

    get("elapsed").textContent = "00:00";

    get("preview-duration").textContent = "--:--";

    get("seek").value = 0;

    get("seek").disabled = true;

    get("audio-status").textContent = "";
}


// Play or pause the song preview.

get("play").addEventListener("click", async function() {

    try {

        if (audio.paused) {

            await audio.play();

        } else {

            audio.pause();
        }

    } catch (error) {

        get("audio-status").textContent = "preview could not play";
    }
});


audio.addEventListener("play", function() {

    get("play").textContent = "Ⅱ";

    get("play").setAttribute("aria-label", "Pause preview");
});


audio.addEventListener("pause", function() {

    get("play").textContent = "▶";

    get("play").setAttribute("aria-label", "Play preview");
});


audio.addEventListener("ended", function() {

    audio.currentTime = 0;
});


// Update the playback time and progress bar.

function updateAudioTime() {

    get("elapsed").textContent = formatTime(audio.currentTime);

    get("preview-duration").textContent = formatTime(audio.duration);

    if (Number.isFinite(audio.duration) && audio.duration > 0) {

        get("seek").disabled = false;

        get("seek").value =
            audio.currentTime / audio.duration * 100;

    } else {

        get("seek").disabled = true;
    }
}


audio.addEventListener("timeupdate", updateAudioTime);

audio.addEventListener("loadedmetadata", updateAudioTime);

audio.addEventListener("durationchange", updateAudioTime);


audio.addEventListener("error", function() {

    if (openedTrack && audio.getAttribute("src")) {

        get("audio-status").textContent = "audio preview unavailable";
    }
});


// Let the user move through the audio preview.

get("seek").addEventListener("input", function() {

    if (Number.isFinite(audio.duration)) {

        audio.currentTime =
            Number(this.value) / 100 * audio.duration;
    }
});


// ========================================
// NAVIGATION
// ========================================

function showPage() {

    hideHover();

    closeRecord(false);


    get("discovery-link").classList.remove("active");

    get("personal-link").classList.remove("active");


    if (window.location.hash === "#personal") {

        currentPage = "personal";

        get("discovery").hidden = true;

        get("personal").hidden = false;

        get("personal-link").classList.add("active");

    } else {

        currentPage = "discovery";

        get("discovery").hidden = false;

        get("personal").hidden = true;

        get("discovery-link").classList.add("active");
    }
}


window.addEventListener("hashchange", showPage);


// ========================================
// YOUR INDEX — SEARCH FUNCTIONALITY
// ========================================

get("search-form").addEventListener("submit", async function(event) {

    // Prevent the form from refreshing the website.

    event.preventDefault();

    let searchTerm = get("search-input").value.trim();

    if (searchTerm === "" || get("search-button").disabled) {

        return;
    }


    get("search-button").disabled = true;

    get("search-status").textContent = "searching…";

    get("search-results").innerHTML = "";


    // Search Apple's catalog.

    let results = await requestSongs("search", {

        term: searchTerm,

        media: "music",

        entity: "song",

        limit: 16

    });


    if (results.length === 0) {

        get("search-status").textContent =
            "no songs found or search unavailable.";

    } else {

        get("search-status").textContent = "";

        displaySearchResults(results);
    }


    get("search-button").disabled = false;
});


// Check whether the user already added a song.

function alreadyAdded(track) {

    for (let i = 0; i < personalTracks.length; i++) {

        if (personalTracks[i].id === track.id) {

            return true;
        }
    }

    return false;
}


// Display the songs returned by the search.

function displaySearchResults(results) {

    let container = get("search-results");

    container.innerHTML = "";


    for (let i = 0; i < results.length; i++) {

        let track = createTrack(results[i]);


        // Create a row for the song.

        let row = document.createElement("div");

        row.className = "search-result";


        // Create the album cover.

        let image = document.createElement("img");

        image.src = track.thumbnail;

        image.alt = "Album artwork for " + track.album;


        // Create the song information.

        let information = document.createElement("div");

        let title = document.createElement("p");

        title.textContent = track.title;

        let details = document.createElement("small");

        details.textContent = track.artist + " · " + track.album;

        information.appendChild(title);

        information.appendChild(details);


        // Add the iTunes link.

        if (track.store) {

            let link = document.createElement("a");

            link.href = track.store;

            link.target = "_blank";

            link.rel = "noopener noreferrer";

            link.textContent = "view on iTunes ↗";

            information.appendChild(link);
        }


        // Create the add button.

        let button = document.createElement("button");

        button.textContent = "+ add";


        if (alreadyAdded(track)) {

            button.textContent = "added ✓";

            button.disabled = true;
        }


        // Add the selected song to the personal index.

        button.addEventListener("click", async function() {

            button.disabled = true;

            button.textContent = "adding…";


            await extractColor(track);


            if (!alreadyAdded(track)) {

                personalTracks.push(track);

                renderSpectrum("personal");
            }


            button.textContent = "added ✓";
        });


        // Put the image, information and button into the row.

        row.appendChild(image);

        row.appendChild(information);

        row.appendChild(button);


        // Display the completed search result.

        container.appendChild(row);
    }
}


// ========================================
// START THE WEBSITE
// ========================================

showPage();

renderSpectrum("personal");

loadDiscovery();
