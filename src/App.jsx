import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchForecast,
  fetchCurrentBatch,
  fetchAirQuality,
  searchCities,
  reverseGeocode,
} from './api.js';
import { describeWeather, windDirection, aqiLabel } from './weatherCodes.js';
import WeatherIcon from './components/WeatherIcon.jsx';
import HourlyChart from './components/HourlyChart.jsx';

const CASABLANCA = {
  id: 2553604,
  name: 'Casablanca',
  country: 'Morocco',
  countryCode: 'MA',
  admin1: 'Casablanca-Settat',
  latitude: 33.5883,
  longitude: -7.6114,
  timezone: 'Africa/Casablanca',
};

const MOROCCAN_CITIES = [
  CASABLANCA,
  { id: 2542007, name: 'Rabat', country: 'Morocco', latitude: 34.0132, longitude: -6.8326 },
  { id: 2542997, name: 'Marrakech', country: 'Morocco', latitude: 31.6342, longitude: -7.9999 },
  { id: 2559859, name: 'Agadir', country: 'Morocco', latitude: 30.4202, longitude: -9.5982 },
  { id: 2530333, name: 'Tangier', country: 'Morocco', latitude: 35.7673, longitude: -5.7998 },
  { id: 2548885, name: 'Fes', country: 'Morocco', latitude: 34.0331, longitude: -5.0 },
  { id: 2553455, name: 'Chefchaouen', country: 'Morocco', latitude: 35.1688, longitude: -5.2636 },
  { id: 2549526, name: 'Essaouira', country: 'Morocco', latitude: 31.5125, longitude: -9.7700 },
];

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(`skycast:${key}`)) ?? fallback;
  } catch {
    return fallback;
  }
}
function save(key, value) {
  try {
    localStorage.setItem(`skycast:${key}`, JSON.stringify(value));
  } catch {
    /* ignore */
  }
}

const fmtTime = (iso) =>
  iso ? new Date(iso).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '—';
const fmtDay = (iso, i) =>
  i === 0
    ? 'Today'
    : new Date(`${iso}T12:00:00`).toLocaleDateString([], { weekday: 'short', day: 'numeric', month: 'short' });

export default function App() {
  const [place, setPlace] = useState(() => load('place', CASABLANCA));
  const [forecast, setForecast] = useState(null);
  const [air, setAir] = useState(null);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const [error, setError] = useState('');
  const [updatedAt, setUpdatedAt] = useState(null);
  const [unit, setUnit] = useState(() => load('unit', 'C'));
  const [theme, setTheme] = useState(() => load('theme', 'auto')); // auto | light | dark
  const [favorites, setFavorites] = useState(() => load('favorites', []));
  const [recents, setRecents] = useState(() => load('recents', []));
  const [chipTemps, setChipTemps] = useState({});
  const [favTemps, setFavTemps] = useState({});
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searching, setSearching] = useState(false);
  const [geoBusy, setGeoBusy] = useState(false);
  const searchTimer = useRef(null);
  const searchAbort = useRef(null);
  const requestId = useRef(0);

  const convert = useCallback(
    (c) => (c == null ? '—' : `${Math.round(unit === 'C' ? c : c * 1.8 + 32)}°`),
    [unit],
  );

  const loadWeather = useCallback(async (target) => {
    const id = ++requestId.current;
    setStatus((s) => (s === 'ready' ? s : 'loading'));
    setError('');
    try {
      const [data, aqi] = await Promise.all([fetchForecast(target), fetchAirQuality(target)]);
      if (id !== requestId.current) return;
      setForecast(data);
      setAir(aqi);
      setUpdatedAt(new Date());
      setStatus('ready');
    } catch (err) {
      if (id !== requestId.current) return;
      setError(err.message);
      setStatus('error');
    }
  }, []);

  useEffect(() => {
    loadWeather(place);
  }, [place, loadWeather]);

  // Live temperatures for the Moroccan quick chips (one batched request).
  useEffect(() => {
    let alive = true;
    fetchCurrentBatch(MOROCCAN_CITIES)
      .then((rows) => {
        if (!alive) return;
        const map = {};
        MOROCCAN_CITIES.forEach((city, i) => {
          if (rows[i]?.current) map[city.name] = rows[i].current;
        });
        setChipTemps(map);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // Live temperatures for favorite cities.
  useEffect(() => {
    if (!favorites.length) return;
    let alive = true;
    fetchCurrentBatch(favorites)
      .then((rows) => {
        if (!alive) return;
        const map = {};
        favorites.forEach((fav, i) => {
          if (rows[i]?.current) map[fav.id] = rows[i].current;
        });
        setFavTemps(map);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [favorites]);

  const selectPlace = useCallback(
    (next) => {
      setPlace(next);
      save('place', next);
      setQuery('');
      setResults([]);
      setSearchOpen(false);
      setRecents((prev) => {
        const updated = [next, ...prev.filter((r) => r.id !== next.id)].slice(0, 5);
        save('recents', updated);
        return updated;
      });
    },
    [],
  );

  const onQueryChange = (value) => {
    setQuery(value);
    setSearchOpen(true);
    clearTimeout(searchTimer.current);
    searchAbort.current?.abort();
    if (value.trim().length < 2) {
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    searchTimer.current = setTimeout(async () => {
      const controller = new AbortController();
      searchAbort.current = controller;
      try {
        const found = await searchCities(value.trim(), controller.signal);
        setResults(found);
      } catch (err) {
        if (err.name !== 'AbortError') setResults([]);
      } finally {
        setSearching(false);
      }
    }, 300);
  };

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Geolocation is not supported by this browser.');
      setStatus('error');
      return;
    }
    setGeoBusy(true);
    navigator.geolocation.getCurrentPosition(
      async ({ coords }) => {
        const found = await reverseGeocode(coords.latitude, coords.longitude);
        setGeoBusy(false);
        selectPlace(
          found || {
            id: `geo:${coords.latitude.toFixed(3)},${coords.longitude.toFixed(3)}`,
            name: 'My location',
            country: '',
            admin1: '',
            latitude: coords.latitude,
            longitude: coords.longitude,
          },
        );
      },
      () => {
        setGeoBusy(false);
        setError('Location permission denied — search for your city instead.');
        setStatus(forecast ? 'ready' : 'error');
      },
      { timeout: 10000 },
    );
  };

  const isFavorite = favorites.some((f) => f.id === place.id);
  const toggleFavorite = () => {
    setFavorites((prev) => {
      const updated = isFavorite ? prev.filter((f) => f.id !== place.id) : [...prev, place].slice(0, 8);
      save('favorites', updated);
      return updated;
    });
  };

  const toggleUnit = () => {
    const next = unit === 'C' ? 'F' : 'C';
    setUnit(next);
    save('unit', next);
  };

  const setThemeMode = (mode) => {
    setTheme(mode);
    save('theme', mode);
  };

  const current = forecast?.current;
  const isDay = theme === 'light' ? 1 : theme === 'dark' ? 0 : (current?.is_day ?? 1);
  const condition = current ? describeWeather(current.weather_code, isDay) : null;

  const hours = useMemo(() => {
    if (!forecast?.hourly) return [];
    const { time, temperature_2m, weather_code, precipitation_probability } = forecast.hourly;
    const nowKey = (current?.time || '').slice(0, 13);
    let start = time.findIndex((t) => t.slice(0, 13) >= nowKey);
    if (start < 0) start = 0;
    return time.slice(start, start + 24).map((t, i) => ({
      time: t,
      label: fmtTime(t),
      temp: temperature_2m[start + i],
      code: weather_code[start + i],
      precip: precipitation_probability?.[start + i] ?? 0,
    }));
  }, [forecast, current]);

  const days = useMemo(() => {
    if (!forecast?.daily) return [];
    const d = forecast.daily;
    return d.time.map((date, i) => ({
      date,
      code: d.weather_code[i],
      max: d.temperature_2m_max[i],
      min: d.temperature_2m_min[i],
      sunrise: d.sunrise[i],
      sunset: d.sunset[i],
      precip: d.precipitation_probability_max?.[i],
      wind: d.wind_speed_10m_max?.[i],
    }));
  }, [forecast]);

  const weekMin = days.length ? Math.min(...days.map((d) => d.min)) : 0;
  const weekMax = days.length ? Math.max(...days.map((d) => d.max)) : 1;
  const aqi = air?.european_aqi;
  const aqiInfo = aqiLabel(aqi);

  return (
    <div className={`app ${isDay ? 'is-day' : 'is-night'}`}>
      <div className="sky-orbs" aria-hidden="true">
        <span className="orb orb-1" />
        <span className="orb orb-2" />
        <span className="orb orb-3" />
      </div>

      <header className="topbar">
        <div className="brand">
          <span className="brand-mark">
            <WeatherIcon kind="partly" size={34} />
          </span>
          <div>
            <strong>Sky<em>Cast</em></strong>
            <small>The Weather Issue · Live, Anywhere</small>
          </div>
        </div>

        <div className="search-wrap">
          <div className="search-box">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
              <circle cx="11" cy="11" r="7" />
              <line x1="16.5" y1="16.5" x2="21" y2="21" />
            </svg>
            <input
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              onFocus={() => setSearchOpen(true)}
              onBlur={() => setTimeout(() => setSearchOpen(false), 180)}
              placeholder="Search any city in the world…"
              aria-label="Search city"
            />
            {searching && <span className="spinner" aria-label="Searching" />}
          </div>
          {searchOpen && results.length > 0 && (
            <ul className="search-results">
              {results.map((r) => (
                <li key={r.id}>
                  <button type="button" onMouseDown={() => selectPlace(r)}>
                    <span className="result-name">{r.name}</span>
                    <span className="result-meta">
                      {[r.admin1, r.country].filter(Boolean).join(', ')}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          {searchOpen && query.trim().length >= 2 && !searching && results.length === 0 && (
            <div className="search-empty">No city found for “{query}”</div>
          )}
        </div>

        <div className="top-actions">
          <button type="button" className="ghost-btn" onClick={useMyLocation} disabled={geoBusy}>
            {geoBusy ? 'Locating…' : '◎ My location'}
          </button>
          <button type="button" className="unit-toggle" onClick={toggleUnit} aria-label="Toggle temperature unit">
            <span className={unit === 'C' ? 'active' : ''}>°C</span>
            <span className={unit === 'F' ? 'active' : ''}>°F</span>
          </button>
          <div className="theme-toggle" role="group" aria-label="Color mode">
            <button type="button" className={theme === 'light' ? 'active' : ''} onClick={() => setThemeMode('light')} aria-label="Light mode" title="Light mode">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" /></svg>
            </button>
            <button type="button" className={theme === 'auto' ? 'active' : ''} onClick={() => setThemeMode('auto')} aria-label="Auto mode (follows day and night)" title="Auto — follows day/night">Auto</button>
            <button type="button" className={theme === 'dark' ? 'active' : ''} onClick={() => setThemeMode('dark')} aria-label="Dark mode" title="Dark mode">
              <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" /></svg>
            </button>
          </div>
        </div>
      </header>

      <div className="ticker" aria-hidden="true">
        <div className="ticker-track">
          <span><em>Casablanca</em> — Rabat — <em>Marrakech</em> — Agadir — <em>Tangier</em> — Fes — <em>Chefchaouen</em> — Essaouira — Live from Open-Meteo —&nbsp;</span>
          <span><em>Casablanca</em> — Rabat — <em>Marrakech</em> — Agadir — <em>Tangier</em> — Fes — <em>Chefchaouen</em> — Essaouira — Live from Open-Meteo —&nbsp;</span>
        </div>
      </div>

      <nav className="city-chips" aria-label="Moroccan cities">
        {MOROCCAN_CITIES.map((city) => {
          const live = chipTemps[city.name];
          return (
            <button
              key={city.name}
              type="button"
              className={`chip ${place.name === city.name ? 'chip-active' : ''}`}
              onClick={() => selectPlace({ ...city, countryCode: 'MA', admin1: '' })}
            >
              {live && (
                <WeatherIcon
                  kind={describeWeather(live.weather_code, live.is_day).icon}
                  size={20}
                />
              )}
              {city.name}
              {live && <strong>{convert(live.temperature_2m)}</strong>}
            </button>
          );
        })}
      </nav>

      {recents.length > 1 && (
        <div className="recents">
          <span>Recent:</span>
          {recents.slice(0, 5).map((r) => (
            <button key={r.id} type="button" onClick={() => selectPlace(r)}>
              {r.name}
            </button>
          ))}
        </div>
      )}

      <main className="layout">
        {status === 'loading' && (
          <section className="card hero skeleton-card" aria-busy="true">
            <div className="skeleton skeleton-title" />
            <div className="skeleton skeleton-temp" />
            <div className="skeleton skeleton-line" />
            <p className="loading-note">Loading live weather for {place.name}…</p>
          </section>
        )}

        {status === 'error' && (
          <section className="card error-card">
            <WeatherIcon kind="storm" size={56} />
            <h2>Couldn’t load the weather</h2>
            <p>{error}</p>
            <button type="button" className="primary-btn" onClick={() => loadWeather(place)}>
              Try again
            </button>
          </section>
        )}

        {status === 'ready' && current && (
          <>
            <section className="card hero">
              <p className="eyebrow"><b>01</b> Now — Live Conditions</p>
              <div className="hero-main">
                <div>
                  <div className="hero-place">
                    <h1>{place.name}</h1>
                    <button
                      type="button"
                      className={`fav-btn ${isFavorite ? 'fav-on' : ''}`}
                      onClick={toggleFavorite}
                      aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                      title={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                    >
                      <svg viewBox="0 0 24 24" width="22" height="22" fill={isFavorite ? '#1B2A6B' : 'none'} stroke="#1B2A6B" strokeWidth="1.8" strokeLinejoin="round">
                        <path d="M12 3.6l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.6 9.7l5.8-.8Z" />
                      </svg>
                    </button>
                  </div>
                  <p className="hero-sub">
                    {[place.admin1, place.country].filter(Boolean).join(', ')}
                    {forecast.timezone ? ` · ${forecast.timezone.replace('_', ' ')}` : ''}
                  </p>
                  <div className="hero-temp">{convert(current.temperature_2m)}<span>{unit}</span></div>
                  <p className="hero-condition">{condition.label}</p>
                  <p className="hero-feels">
                    Feels like {convert(current.apparent_temperature)}
                    {days[0] && <> · H {convert(days[0].max)} / L {convert(days[0].min)}</>}
                  </p>
                </div>
                <WeatherIcon kind={condition.icon} size={150} className="hero-icon" />
              </div>

              <div className="stat-grid">
                <div className="stat">
                  <span>Humidity</span>
                  <strong>{Math.round(current.relative_humidity_2m)}%</strong>
                </div>
                <div className="stat">
                  <span>Wind</span>
                  <strong>
                    {Math.round(current.wind_speed_10m)} km/h {windDirection(current.wind_direction_10m)}
                  </strong>
                </div>
                <div className="stat">
                  <span>Pressure</span>
                  <strong>{Math.round(current.pressure_msl)} hPa</strong>
                </div>
                <div className="stat">
                  <span>Sunrise</span>
                  <strong>{fmtTime(days[0]?.sunrise)}</strong>
                </div>
                <div className="stat">
                  <span>Sunset</span>
                  <strong>{fmtTime(days[0]?.sunset)}</strong>
                </div>
                <div className="stat">
                  <span>Air quality</span>
                  <strong>
                    {aqi != null ? `${Math.round(aqi)} · ${aqiInfo.label}` : '—'}
                  </strong>
                  {air && (
                    <small>
                      PM2.5 {air.pm2_5} · PM10 {air.pm10} µg/m³
                    </small>
                  )}
                </div>
              </div>
              <p className="updated">
                Updated {updatedAt?.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })} ·
                live data from Open-Meteo
              </p>
            </section>

            <section className="card">
              <h2 className="card-title"><b>02</b> Next 24 hours</h2>
              <HourlyChart hours={hours} formatTemp={convert} />
              <div className="hourly-icons">
                {hours.filter((_, i) => i % 3 === 0).map((h) => (
                  <span key={h.time} title={`${h.label} — ${describeWeather(h.code).label}`}>
                    <WeatherIcon kind={describeWeather(h.code).icon} size={26} />
                  </span>
                ))}
              </div>
            </section>

            <section className="card">
              <h2 className="card-title"><b>03</b> 7-day forecast</h2>
              <div className="days">
                {days.map((day, i) => {
                  const left = ((day.min - weekMin) / Math.max(weekMax - weekMin, 1)) * 100;
                  const width = Math.max(((day.max - day.min) / Math.max(weekMax - weekMin, 1)) * 100, 6);
                  const info = describeWeather(day.code);
                  return (
                    <div className="day-row" key={day.date}>
                      <span className="day-name">{fmtDay(day.date, i)}</span>
                      <span className="day-icon" title={info.label}>
                        <WeatherIcon kind={info.icon} size={30} />
                      </span>
                      <span className="day-precip">{day.precip != null ? `${day.precip}%` : ''}</span>
                      <span className="day-min">{convert(day.min)}</span>
                      <span className="range-track">
                        <span className="range-bar" style={{ left: `${left}%`, width: `${width}%` }} />
                      </span>
                      <span className="day-max">{convert(day.max)}</span>
                    </div>
                  );
                })}
              </div>
            </section>

            {favorites.length > 0 && (
              <section className="card fav-section">
                <h2 className="card-title"><b>04</b> Favorite cities</h2>
                <div className="fav-grid">
                  {favorites.map((fav) => {
                    const live = favTemps[fav.id];
                    return (
                      <button key={fav.id} type="button" className="fav-card" onClick={() => selectPlace(fav)}>
                        <span className="fav-name">{fav.name}</span>
                        <span className="fav-country">{fav.country}</span>
                        {live ? (
                          <>
                            <WeatherIcon
                              kind={describeWeather(live.weather_code, live.is_day).icon}
                              size={44}
                            />
                            <strong>{convert(live.temperature_2m)}</strong>
                            <small>{describeWeather(live.weather_code, live.is_day).label}</small>
                          </>
                        ) : (
                          <small>Loading…</small>
                        )}
                      </button>
                    );
                  })}
                </div>
              </section>
            )}
          </>
        )}
      </main>

      <footer className="footer">
        <p>
          Weather data by{' '}
          <a href="https://open-meteo.com" target="_blank" rel="noreferrer">
            Open-Meteo
          </a>{' '}
          (free public API, no key) · Built by <strong>Ismail Ait taleb</strong> with React
        </p>
      </footer>
    </div>
  );
}
