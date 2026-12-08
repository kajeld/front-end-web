// NYC 311 DATA PROJECT
// Get data from the NYC Open Data API


// 1. BASIC SETTINGS

const apiURL = "https://data.cityofnewyork.us/resource/erm2-nwe9.json";

const boroughNames = [
    "BROOKLYN",
    "MANHATTAN",
    "QUEENS",
    "BRONX",
    "STATEN ISLAND"
];

let boroughData = [];
let selectedBorough = "BROOKLYN";


// 2. GET THE DATE FROM 30 DAYS AGO

const today = new Date();

const thirtyDaysAgo = new Date();

thirtyDaysAgo.setDate(today.getDate() - 30);

// Format the date so the API understands it
const startDate = thirtyDaysAgo.toISOString().slice(0, 10);


// 3. FUNCTION TO GET DATA FROM THE API

async function getData(query) {

    const url = apiURL + "?" + query;

    const response = await fetch(url);

    if (!response.ok) {
        throw new Error("Could not load NYC data.");
    }

    const data = await response.json();

    return data;
}


// 4. GET THE TOTAL REQUESTS FOR EACH BOROUGH

async function loadBoroughData() {

    const query = new URLSearchParams({
        "$select": "borough, count(*) as total",
        "$where": `created_date >= '${startDate}' AND borough IS NOT NULL`,
        "$group": "borough"
    });

    const data = await getData(query);

    // Keep only the five boroughs we want
    boroughData = data.filter(function(item) {
        return boroughNames.includes(item.borough);
    });

    // Convert the totals from text into numbers
    boroughData = boroughData.map(function(item) {
        return {
            borough: item.borough,
            total: Number(item.total)
        };
    });

    // Sort boroughs from most requests to least requests
    boroughData.sort(function(a, b) {
        return b.total - a.total;
    });

    // Calculate the total number of requests
    const totalRequests = boroughData.reduce(function(sum, item) {
        return sum + item.total;
    }, 0);

    // Update the number on the page
    document.getElementById("total-requests").textContent =
        totalRequests.toLocaleString();

    // Find the borough with the most requests
    if (boroughData.length > 0) {
        document.getElementById("top-borough").textContent =
            boroughData[0].borough;
    }

    // Draw the borough chart
    drawBoroughChart();
}


// 5. DRAW THE BOROUGH BAR CHART

function drawBoroughChart() {

    const chart = document.getElementById("borough-chart");

    chart.innerHTML = "";

    // Find the largest number so the bars can scale correctly
    const largestNumber = Math.max(...boroughData.map(function(item) {
        return item.total;
    }));

    // Create one bar for each borough
    boroughData.forEach(function(item) {

        const barWidth = (item.total / largestNumber) * 100;

        chart.innerHTML += `
            <div class="bar-row">

                <div class="bar-label">
                    ${item.borough}
                </div>

                <div class="bar-background">
                    <div class="bar-fill"
                         style="width: ${barWidth}%">
                    </div>
                </div>

                <div class="bar-value">
                    ${item.total.toLocaleString()}
                </div>

            </div>
        `;
    });
}


// 6. GET THE TOP ISSUES FOR A SELECTED BOROUGH

async function loadIssues(borough) {

    selectedBorough = borough;

    // Update the borough heading
    const heading = document.getElementById("selected-borough");

    heading.textContent = borough;

    // Show a loading message
    document.getElementById("issue-chart").textContent =
        "Loading issues...";

    // Build the API query
    const query = new URLSearchParams({
        "$select": "complaint_type, count(*) as total",
        "$where": `created_date >= '${startDate}' AND borough = '${borough}' AND complaint_type IS NOT NULL`,
        "$group": "complaint_type"
    });

    try {

        const data = await getData(query);

        // Remove empty complaint names
        let issues = data.filter(function(item) {
            return item.complaint_type &&
                   item.complaint_type.trim() !== "";
        });

        // Turn the totals into numbers
        issues = issues.map(function(item) {
            return {
                name: item.complaint_type,
                total: Number(item.total)
            };
        });

        // Sort from most reported to least reported
        issues.sort(function(a, b) {
            return b.total - a.total;
        });

        // Only keep the top five issues
        issues = issues.slice(0, 5);

        // Draw the chart
        drawIssueChart(issues);

    } catch (error) {

        document.getElementById("issue-chart").textContent =
            "Sorry, the issue data could not load.";

        console.log(error);
    }
}


// 7. DRAW THE SELECTED BOROUGH'S TOP ISSUES

function drawIssueChart(issues) {

    const chart = document.getElementById("issue-chart");

    chart.innerHTML = "";

    if (issues.length === 0) {
        chart.textContent = "No requests found for this borough.";
        return;
    }

    const largestNumber = issues[0].total;

    issues.forEach(function(item) {

        const barWidth = (item.total / largestNumber) * 100;

        chart.innerHTML += `
            <div class="bar-row">

                <div class="bar-label">
                    ${item.name}
                </div>

                <div class="bar-background">
                    <div class="bar-fill"
                         style="width: ${barWidth}%">
                    </div>
                </div>

                <div class="bar-value">
                    ${item.total.toLocaleString()}
                </div>

            </div>
        `;
    });

    // Update the most common issue
    document.getElementById("top-issue").textContent =
        issues[0].name;
}


// 8. MAKE THE BOROUGH BUTTONS WORK

const boroughButtons = document.querySelectorAll(".borough-button");

boroughButtons.forEach(function(button) {

    button.addEventListener("click", function() {

        // Remove the active style from every button
        boroughButtons.forEach(function(otherButton) {
            otherButton.classList.remove("active");
        });

        // Highlight the button that was clicked
        button.classList.add("active");

        // Get the selected borough
        const borough = button.dataset.borough;

        // Load that borough's issues
        loadIssues(borough);
    });
});


// 9. START THE WEBSITE

async function startWebsite() {

    try {

        await loadBoroughData();

        await loadIssues(selectedBorough);

    } catch (error) {

        document.getElementById("borough-chart").textContent =
            "Sorry, the NYC data could not load.";

        console.log(error);
    }
}

startWebsite();