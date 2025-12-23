const statusEl = document.getElementById('status');
const forecastEl = document.getElementById('forecast');
const cityInput = document.getElementById('cityInput');
const searchBtn = document.getElementById('searchBtn');
const locBtn = document.getElementById('locBtn');
const unitSelect = document.getElementById('unitSelect');
const themeToggle = document.getElementById('themeToggle');
const screenEl = document.querySelector('.screen');
const bgMainDay = document.getElementById('bgMainDay');
const bgMainNight = document.getElementById('bgMainNight');

const OPENWEATHER_API_KEY = '9b4b339006520dffd92c03351f1701f7';

function getApiKey(){
  const key = OPENWEATHER_API_KEY || localStorage.getItem('OWM_API_KEY') || '';
  console.log('API Key retrieved:', key ? `${key.substring(0, 8)}...` : 'NOT SET');
  return key;
}

(function checkApiKey(){
  const key = OPENWEATHER_API_KEY || localStorage.getItem('OWM_API_KEY');
  if (key) {
    console.log('✓ OpenWeatherMap API Key is configured');
    console.log('  Full Key:', key);
    console.log('  Key Length:', key.length);
    console.log('  Key Format Valid:', /^[a-f0-9]{32}$/i.test(key) ? '✓' : '✗ (should be 32 hex chars)');
    testApiKey(key);
  } else {
    console.warn('⚠️ OpenWeatherMap API Key is NOT set');
  }
})();

async function testApiKey(key) {
  const testUrl = `https://api.openweathermap.org/data/2.5/weather?q=London&appid=${key}&units=metric`;
  try {
    const resp = await fetch(testUrl);
    console.log('API Test Response Status:', resp.status);
    const data = await resp.json();
    if (resp.ok) {
      console.log('✓ API Key is VALID - got weather for:', data.name);
    } else {
      console.error('✗ API Key issue - API responded with:', data);
    }
  } catch(err) {
    console.error('✗ API Test Failed:', err.message);
  }
}

function setStatus(text){ 
  statusEl.textContent = text; 
}

searchBtn.addEventListener('click', () => {
  const city = (cityInput && cityInput.value || '').trim();
  if (!city) return setStatus('Please enter a city name.');
  fetchWeatherByCity(city);
});

cityInput && cityInput.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    const city = (cityInput && cityInput.value || '').trim();
    if (!city) return setStatus('Please enter a city name.');
    fetchWeatherByCity(city);
  }
});

locBtn.addEventListener('click', () => {
  if (!navigator.geolocation) return setStatus('Geolocation not supported.');
  setStatus('Getting your location...');
  navigator.geolocation.getCurrentPosition(pos => {
    const { latitude, longitude } = pos.coords;
    fetchWeatherByCoords(latitude, longitude);
  }, err => setStatus('Unable to get location.'));
});

themeToggle && themeToggle.addEventListener('click', () => {
  const target = screenEl || document.body;
  const currentlyNight = target.classList.contains('night');
  const newNight = !currentlyNight;
  target.classList.toggle('night', newNight);
  target.classList.toggle('day', !newNight);
  
  document.body.classList.toggle('night', newNight);
  document.body.classList.toggle('day', !newNight);
  themeToggle.setAttribute('aria-pressed', String(newNight));
  themeToggle.textContent = newNight ? '🌙' : '☀️';
  
  try {
    if (newNight) {
      if (bgMainNight) { bgMainNight.loop = false; bgMainNight.currentTime = 0; bgMainNight.play().catch(e=>console.warn('Night video play prevented:', e.message)); }
    } else {
      if (bgMainDay) { bgMainDay.loop = false; bgMainDay.currentTime = 0; bgMainDay.play().catch(e=>console.warn('Day video play prevented:', e.message)); }
    }
  } catch(e) { console.warn('Error playing theme video:', e); }
});

(function initTheme(){
  const hour = new Date().getHours();
  const night = hour < 6 || hour >= 18;
  const target = screenEl || document.body;
  target.classList.toggle('night', night);
  target.classList.toggle('day', !night);
 
  document.body.classList.toggle('night', night);
  document.body.classList.toggle('day', !night);
  if (themeToggle) {
    themeToggle.setAttribute('aria-pressed', String(night));
    themeToggle.textContent = night ? '🌙' : '☀️';
  }
  try {
    if (night) {
      if (bgMainNight) { bgMainNight.loop = false; bgMainNight.currentTime = 0; bgMainNight.play().catch(()=>{}); }
    } else {
      if (bgMainDay) { bgMainDay.loop = false; bgMainDay.currentTime = 0; bgMainDay.play().catch(()=>{}); }
    }
  } catch(e) {}
})();

async function fetchWeatherByCity(city){
  const key = getApiKey();
  if (!key) { 
    setStatus('⚠️ API key not configured'); 
    return; 
  }
  
  try{
    setStatus(`Fetching weather for ${city}...`);
    const units = 'metric';
    
    const curUrl = `https://api.openweathermap.org/data/2.5/weather?q=${encodeURIComponent(city)}&appid=${key}&units=${units}`;
    console.log('Current Weather URL:', curUrl);
    const curResp = await fetch(curUrl);
    
    if (!curResp.ok) {
      const err = await curResp.json();
      console.error('API Error Response:', err);
      console.error('HTTP Status:', curResp.status);
      console.error('Full Response:', curResp);
      setStatus(`API Error (${curResp.status}): ${err.message || 'Check API key'}`);
      return;
    }
    
    const current = await curResp.json();
    
    const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?q=${encodeURIComponent(city)}&appid=${key}&units=${units}`;
    console.log('Forecast URL:', forecastUrl);
    const forecastResp = await fetch(forecastUrl);
    
    if (!forecastResp.ok) {
      const err = await forecastResp.json();
      console.error('Forecast Error:', err);
      setStatus('Forecast data not available');
      return;
    }
    
    const forecast = await forecastResp.json();
    renderWeather(current, forecast);
    setStatus(`5-day forecast for ${current.name}, ${current.sys.country}`);
    
  }catch(err){
    console.error('Error fetching weather:', err);
    setStatus(`Error: ${err.message}`);
  }
}

async function fetchWeatherByCoords(lat, lon){
  const key = getApiKey();
  if (!key) { 
    setStatus('⚠️ API key not configured'); 
    return; 
  }
  
  try{
    setStatus('Fetching weather for your location...');
    const units = 'metric';
    
    const curUrl = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${key}&units=${units}`;
    console.log('Current Weather URL:', curUrl);
    const curResp = await fetch(curUrl);
    
    if (!curResp.ok) {
      const err = await curResp.json();
      console.error('API Error Response:', err);
      console.error('HTTP Status:', curResp.status);
      setStatus(`API Error (${curResp.status}): ${err.message || 'Check API key'}`);
      return;
    }
    
    const current = await curResp.json();
    
    const forecastUrl = `https://api.openweathermap.org/data/2.5/forecast?lat=${lat}&lon=${lon}&appid=${key}&units=${units}`;
    console.log('Forecast URL:', forecastUrl);
    const forecastResp = await fetch(forecastUrl);
    
    if (!forecastResp.ok) {
      const err = await forecastResp.json();
      console.error('Forecast Error:', err);
      setStatus('Forecast data not available');
      return;
    }
    
    const forecast = await forecastResp.json();
    renderWeather(current, forecast);
    setStatus(`5-day forecast for ${current.name}, ${current.sys.country}`);
    
  }catch(err){
    console.error('Error fetching weather:', err);
    setStatus(`Error: ${err.message}`);
  }
}

function renderWeather(current, forecast){
  forecastEl.innerHTML = '';
  const unit = (unitSelect && unitSelect.value) || 'C';
  const isFahrenheit = unit === 'F';
  
  const convertTemp = (celsius) => isFahrenheit ? Math.round((celsius * 9/5) + 32) : Math.round(celsius);
  const tempUnit = isFahrenheit ? '°F' : '°C';
  
  const nowCard = document.createElement('article');
  nowCard.className = 'card';
  
  const nowTitle = document.createElement('div');
  nowTitle.className = 'date';
  nowTitle.textContent = `${current.name} — Now`;
  nowCard.appendChild(nowTitle);
  
  const nowIcon = document.createElement('div');
  nowIcon.className = 'icon';
  nowIcon.textContent = getWeatherIcon(current.weather[0].id);
  nowCard.appendChild(nowIcon);
  
  const nowDesc = document.createElement('div');
  nowDesc.className = 'desc';
  nowDesc.textContent = current.weather[0].description;
  nowCard.appendChild(nowDesc);
  
  const nowTemps = document.createElement('div');
  nowTemps.className = 'temps';
  nowTemps.innerHTML = `<div class="temp-max">${convertTemp(current.main.temp)}${tempUnit}</div><div class="temp-min">💧 ${current.main.humidity}%</div>`;
  nowCard.appendChild(nowTemps);
  
  forecastEl.appendChild(nowCard);
  
  const daysForecast = groupByDay(forecast.list);
  
  Object.keys(daysForecast).slice(0, 5).forEach(dateKey => {
    const dayData = daysForecast[dateKey];
    const temps = dayData.temps;
    const maxTemp = Math.max(...temps);
    const minTemp = Math.min(...temps);
    
    const card = document.createElement('article');
    card.className = 'card';
    
    const dateEl = document.createElement('div');
    dateEl.className = 'date';
    const date = new Date(dateKey + 'T00:00:00');
    dateEl.textContent = date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
    card.appendChild(dateEl);
    
    const iconEl = document.createElement('div');
    iconEl.className = 'icon';
    iconEl.textContent = getWeatherIcon(dayData.mainWeatherId);
    card.appendChild(iconEl);
    
    const descEl = document.createElement('div');
    descEl.className = 'desc';
    descEl.textContent = dayData.description;
    card.appendChild(descEl);
    
    const tempsEl = document.createElement('div');
    tempsEl.className = 'temps';
    tempsEl.innerHTML = `<div class="temp-max">${convertTemp(maxTemp)}${tempUnit}</div><div class="temp-min">${convertTemp(minTemp)}${tempUnit}</div>`;
    card.appendChild(tempsEl);
    
    const humEl = document.createElement('div');
    humEl.className = 'desc';
    humEl.textContent = `💧 ${Math.round(dayData.avgHumidity)}%`;
    card.appendChild(humEl);
    
    forecastEl.appendChild(card);
  });
}

function groupByDay(list){
  const groups = {};
  list.forEach(item => {
    const dateKey = item.dt_txt.split(' ')[0];
    if (!groups[dateKey]) {
      groups[dateKey] = { temps: [], humidities: [], weatherIds: [], descriptions: [], mainWeatherId: null, description: '' };
    }
    groups[dateKey].temps.push(item.main.temp);
    groups[dateKey].humidities.push(item.main.humidity);
    groups[dateKey].weatherIds.push(item.weather[0].id);
    groups[dateKey].descriptions.push(item.weather[0].main);
    
    if (item.dt_txt.includes('12:00:00')) {
      groups[dateKey].mainWeatherId = item.weather[0].id;
      groups[dateKey].description = item.weather[0].main;
    }
  });
  
  Object.keys(groups).forEach(dateKey => {
    const g = groups[dateKey];
    g.avgHumidity = g.humidities.reduce((a, b) => a + b, 0) / g.humidities.length;
    if (!g.mainWeatherId) {
      g.mainWeatherId = g.weatherIds[0];
      g.description = g.descriptions[0];
    }
  });
  
  return groups;
}

function getWeatherIcon(id){
  if (id >= 200 && id < 300) return '⛈️';
  if (id >= 300 && id < 400) return '🌧️';
  if (id >= 500 && id < 600) return '🌧️';
  if (id >= 600 && id < 700) return '❄️';
  if (id >= 700 && id < 800) return '🌫️';
  if (id === 800) return '☀️';
  if (id === 801) return '🌤️';
  if (id === 802) return '⛅';
  if (id === 803 || id === 804) return '☁️';
  return '🌈';
}
