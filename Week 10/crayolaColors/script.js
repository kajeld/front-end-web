

const api = "https://raw.githubusercontent.com/dariusk/corpora/master/data/colors/crayola.json";




const search = document.querySelector("#search");
const suggestions = document.querySelector("#suggestions");
const hexCode = document.querySelector("#hex-code");
const addButton = document.querySelector("#add-color");
const clearButton = document.querySelector("#clear-palette");
const swatches = document.querySelectorAll(".swatch");
const message = document.querySelector("#message");



let colors = [];
let paletteColors = [];
let selectedColor = null;



search.disabled = true;
search.placeholder = "Loading colors...";

fetch(api)
    .then(function(response) {

        if (!response.ok) {
            throw new Error("Could not load colors");
        }

        return response.json();

    })
    .then(function(data) {

        colors = data.colors;

        search.disabled = false;
        search.placeholder = "Find a color...";

    })
    .catch(function(error) {

        console.log(error);
        search.placeholder = "Could not load colors.";

    });



search.addEventListener("input", function() {

    let userInput = search.value.toLowerCase().trim();

    suggestions.innerHTML = "";
    addButton.hidden = true;
    selectedColor = null;
    hexCode.textContent = "";
    message.textContent = "";

    if (userInput === "") {
        document.body.style.backgroundColor = "white";
        document.body.style.color = "#222222";
        return;
    }

    let matches = colors.filter(function(item) {

        return item.color.toLowerCase().includes(userInput);

    });

    for (let item of matches) {

        let button = document.createElement("button");

        button.classList.add("suggestion");

        let dot = document.createElement("span");

        dot.classList.add("color-dot");
        dot.style.backgroundColor = item.hex;

        let name = document.createElement("span");

        name.textContent = item.color;

        button.appendChild(dot);
        button.appendChild(name);

        suggestions.appendChild(button);

        button.addEventListener("click", function() {

            selectColor(item);

        });

    }

    if (matches.length === 0) {

        let noResults = document.createElement("p");

        noResults.textContent = "No colors found!";
        noResults.style.padding = "10px";

        suggestions.appendChild(noResults);

    }

});




function selectColor(item) {

    selectedColor = item;

    document.body.style.backgroundColor = item.hex;

    search.value = item.color;

    hexCode.textContent = item.hex;

    suggestions.innerHTML = "";

    addButton.hidden = false;

    message.textContent = "";

   

    let red = parseInt(item.hex.slice(1, 3), 16);
    let green = parseInt(item.hex.slice(3, 5), 16);
    let blue = parseInt(item.hex.slice(5, 7), 16);

    let brightness = (red * 299 + green * 587 + blue * 114) / 1000;

    if (brightness < 128) {
        document.body.style.color = "white";
    } else {
        document.body.style.color = "#222222";
    }

}




addButton.addEventListener("click", function() {

    if (selectedColor === null) {
        return;
    }

    if (paletteColors.length >= swatches.length) {

        message.textContent = "Your palette is full!";
        return;

    }



    for (let item of paletteColors) {

        if (item.color === selectedColor.color) {

            message.textContent = "You already have this color!";
            return;

        }

    }

    paletteColors.push(selectedColor);

    updatePalette();

    message.textContent = "Color added!";

});




function updatePalette() {

    for (let i = 0; i < swatches.length; i++) {

        if (i < paletteColors.length) {

            swatches[i].style.backgroundColor = paletteColors[i].hex;

            swatches[i].title = paletteColors[i].color;

        } else {

            swatches[i].style.backgroundColor = "white";

            swatches[i].title = "Empty color";

        }

    }

}




for (let i = 0; i < swatches.length; i++) {

    swatches[i].addEventListener("click", function() {

        if (i < paletteColors.length) {

            selectColor(paletteColors[i]);

        }

    });

}




clearButton.addEventListener("click", function() {

    paletteColors = [];

    updatePalette();

    message.textContent = "";

});




document.addEventListener("click", function(event) {

    if (!event.target.closest(".search-section")) {

        suggestions.innerHTML = "";

    }

});
