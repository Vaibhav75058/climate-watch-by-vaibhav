// Weather app frontend

const API_KEY = 'eb8566974df9402d1379cad81de2efad';
const BASE_WEATHER = 'https://api.openweathermap.org/data/2.5/weather';
const BASE_FORECAST = 'https://api.openweathermap.org/data/2.5/forecast';

// UI elements
const searchForm = document.getElementById('searchForm');
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const loader = document.getElementById('loader');
const message = document.getElementById('message');
const content = document.querySelector('.content');
const locationName = document.getElementById('locationName');
const localTime = document.getElementById('localTime');
const tempVal = document.getElementById('tempVal');
const tempUnit = document.getElementById('tempUnit');
const weatherIcon = document.getElementById('weatherIcon');
const weatherDesc = document.getElementById('weatherDesc');
const humidity = document.getElementById('humidity');
const wind = document.getElementById('wind');
const feels = document.getElementById('feels');
const pressure = document.getElementById('pressure');
const forecastEl = document.getElementById('forecast');
const recentList = document.getElementById('recentList');
const unitToggle = document.getElementById('unitToggle');

let unit = localStorage.getItem('unit') || 'metric'; // metric == Celsius
let recents = JSON.parse(localStorage.getItem('recents') || '[]');

function showLoader() { 
    // show spinner (class + hidden attribute for compatibility)
    loader.hidden = false; 
    loader.classList.add('visible');
    content.hidden = true; 
    message.hidden = true; 
    const card = document.getElementById('weatherCard'); 
    if (card) card.setAttribute('aria-busy', 'true');
}

function hideLoader() { 
    // hide spinner
    loader.hidden = true; 
    loader.classList.remove('visible');
    const card = document.getElementById('weatherCard'); 
    if (card) card.removeAttribute('aria-busy');
}
function showMessage(text) { message.hidden = false; content.hidden = true; message.textContent = text; try { message.focus() } catch (e) { } }
function showContent() { content.hidden = false; message.hidden = true; if (message) message.setAttribute('aria-hidden', 'true') }

function formatTime(dt, timezoneOffset) {
    const local = new Date((dt + timezoneOffset) * 1000);
    return local.toLocaleString(undefined, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
}

async function fetchWeather(q) {
    if (!API_KEY || API_KEY.includes('YOUR_OPENWEATHERMAP')) {
        showMessage('Add your OpenWeatherMap API key in script.js to fetch real data.');
        return null;
    }
    const url = `${BASE_WEATHER}?q=${encodeURIComponent(q)}&units=${unit}&appid=${API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Weather fetch failed: ${res.status}`);
    return res.json();
}

async function fetchForecast(q) {
    const url = `${BASE_FORECAST}?q=${encodeURIComponent(q)}&units=${unit}&appid=${API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Forecast fetch failed: ${res.status}`);
    return res.json();
}

function renderWeather(data) {
    locationName.textContent = `${data.name}, ${data.sys.country}`;
    localTime.textContent = formatTime(data.dt, data.timezone);
    tempVal.textContent = Math.round(data.main.temp);
    tempUnit.textContent = unit === 'metric' ? '°C' : '°F';
    weatherDesc.textContent = data.weather[0].description;
    humidity.textContent = `${data.main.humidity}%`;
    wind.textContent = `${Math.round(data.wind.speed)} ${unit === 'metric' ? 'm/s' : 'mph'}`;
    feels.textContent = `${Math.round(data.main.feels_like)}°`;
    pressure.textContent = `${data.main.pressure} hPa`;
    setIcon(data.weather[0].icon);
    showContent();
}

function setIcon(iconId) {
    // Using OpenWeather's icon set (small and fast). You can swap for inline SVGs if you prefer.
    const url = `https://openweathermap.org/img/wn/${iconId}@2x.png`;
    weatherIcon.innerHTML = `<img src="${url}" alt="weather icon" width="72" height="72">`;
}

function renderForecast(data) {
    // Display next 4 day forecast (pick a snapshot near 12:00)
    const grouped = {};
    data.list.forEach(item => {
        const date = new Date(item.dt * 1000).toISOString().split('T')[0];
        if (!grouped[date]) grouped[date] = [];
        grouped[date].push(item);
    });
    const days = Object.keys(grouped).slice(0, 4);
    forecastEl.innerHTML = '';
    days.forEach(d => {
        const arr = grouped[d];
        // pick mid-day item or first
        const chosen = arr[Math.floor(arr.length / 2)];
        const dayName = new Date(d).toLocaleDateString(undefined, { weekday: 'short' });
        const iconUrl = `https://openweathermap.org/img/wn/${chosen.weather[0].icon}.png`;
        const temp = Math.round(chosen.main.temp);
        const el = document.createElement('div'); el.className = 'day';
        el.innerHTML = `<div class="day-name">${dayName}</div><img src="${iconUrl}" alt="" width="46" height="46"><div class="day-temp">${temp}°</div>`;
        forecastEl.appendChild(el);
    });
}

function addRecent(q) {
    recents = [q, ...recents.filter(x => x.toLowerCase() !== q.toLowerCase())].slice(0, 6);
    localStorage.setItem('recents', JSON.stringify(recents));
    renderRecents();
}

function renderRecents() {
    recentList.innerHTML = '';
    recents.forEach(city => {
        const li = document.createElement('li'); li.textContent = city; li.tabIndex = 0;
        li.addEventListener('click', () => search(city));
        li.addEventListener('keypress', e => { if (e.key === 'Enter') search(city) });
        recentList.appendChild(li);
    });
}

async function search(q) {
    try {
        showLoader();
        const w = await fetchWeather(q);
        if (!w) return;
        renderWeather(w);
        const f = await fetchForecast(q);
        renderForecast(f);
        addRecent(q);
    } catch (err) {
        console.error(err);
        showMessage('Could not retrieve data. Check the city name or your API key.');
    } finally {
        hideLoader();
    }
}

// Bind events
searchForm.addEventListener('submit', e => { e.preventDefault(); const q = cityInput.value.trim(); if (q) search(q); });
unitToggle.addEventListener('change', e => {
    unit = e.target.checked ? 'imperial' : 'metric'; localStorage.setItem('unit', unit); tempUnit.textContent = unit === 'metric' ? '°C' : '°F'; // refresh if there is a last search
    const last = recents[0]; if (last) search(last);
});

// quick keyboard accessibility: Ctrl+K focuses search
window.addEventListener('keydown', e => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); cityInput.focus(); } });

// Check whether the page load was caused by a browser reload/refresh
function isPageReload() {
    try {
        const navEntries = performance.getEntriesByType && performance.getEntriesByType('navigation');
        if (navEntries && navEntries.length > 0) return navEntries[0].type === 'reload';
        if (performance.navigation) return performance.navigation.type === performance.navigation.TYPE_RELOAD;
    } catch (e) {/* ignore */ }
    return false;
}

// Fetch by coordinates (latitude, longitude)
async function fetchWeatherByCoords(lat, lon) {
    if (!API_KEY || API_KEY.includes('YOUR_OPENWEATHERMAP')) {
        showMessage('Add your OpenWeatherMap API key in script.js to fetch real data.');
        return null;
    }
    const url = `${BASE_WEATHER}?lat=${lat}&lon=${lon}&units=${unit}&appid=${API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Weather fetch failed: ${res.status}`);
    return res.json();
}

async function fetchForecastByCoords(lat, lon) {
    if (!API_KEY || API_KEY.includes('YOUR_OPENWEATHERMAP')) {
        return null;
    }
    const url = `${BASE_FORECAST}?lat=${lat}&lon=${lon}&units=${unit}&appid=${API_KEY}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Forecast fetch failed: ${res.status}`);
    return res.json();
}

// Try to get user's current location and show local weather on the home page
function attemptGeolocation() {
    if (!('geolocation' in navigator)) {
        if (recents[0]) return search(recents[0]);
        return showMessage('Geolocation not supported. Start by searching for a city above ✨');
    }

    // Ask for permission without showing the loading spinner yet
    showMessage('Requesting location… Please allow location access to show local weather.');

    navigator.geolocation.getCurrentPosition(async pos => {
        const { latitude, longitude } = pos.coords;
        showLoader(); // show spinner only when we start network fetch
        try {
            const w = await fetchWeatherByCoords(latitude, longitude);
            if (!w) return;
            renderWeather(w);
            // Save resolved location to recents for quick access
            addRecent(`${w.name}, ${w.sys.country}`);
            const f = await fetchForecastByCoords(latitude, longitude);
            if (f) renderForecast(f);
        } catch (err) {
            console.error(err);
            showMessage('Could not retrieve local weather. Start by searching for a city.');
            if (recents[0]) search(recents[0]);
        } finally {
            hideLoader();
        }
    }, err => {
        if (err && err.code === err.PERMISSION_DENIED) {
            showMessage('Location access denied. Start by searching for a city.');
        } else {
            showMessage('Could not access location. Start by searching for a city.');
        }
        if (recents[0]) search(recents[0]);
    }, { timeout: 10000 });
}

// Initialization
(function init() {
    unitToggle.checked = (unit !== 'metric');
    document.querySelector('.unit-label').textContent = unit === 'metric' ? '°C' : '°F';
    renderRecents();

    // Ensure loader is hidden on startup (prevents persistent spinner)
    hideLoader();

    // If this load resulted from a browser refresh, treat it as a 'go home' action and request location
    if (isPageReload()) {
        if (location.search || location.hash) history.replaceState(null, '', location.pathname);
        cityInput.value = '';
        showMessage('Page reloaded — back to home.');
        attemptGeolocation();
    } else {
        // Normal load: try geolocation first; if it fails, fallback to recent search
        attemptGeolocation();
    }
})();
