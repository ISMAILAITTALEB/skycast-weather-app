# SkyCast — Live Weather App

A premium weather app built with **React** that consumes **real free public APIs** — no API key, no backend, no mock data. Search any city in the world and get live conditions, an hourly temperature curve, a 7-day forecast and air quality.

Built by **Ismail Ait taleb** (OFPPT Développement digital Full Stack, ISGI Casablanca) as project #10 of his portfolio series.

## Public APIs used

| API | Endpoint | Used for |
| --- | --- | --- |
| [Open-Meteo Forecast](https://open-meteo.com/en/docs) | `api.open-meteo.com/v1/forecast` | Current conditions, hourly + 7-day forecast |
| [Open-Meteo Geocoding](https://open-meteo.com/en/docs/geocoding-api) | `geocoding-api.open-meteo.com/v1/search` | City autocomplete search worldwide |
| [Open-Meteo Air Quality](https://open-meteo.com/en/docs/air-quality-api) | `air-quality-api.open-meteo.com/v1/air-quality` | European AQI, PM2.5, PM10 |
| BigDataCloud (best-effort) | `api.bigdatacloud.net/data/reverse-geocode-client` | Naming the "my location" result |

All are free and key-less. Responses are cached in `localStorage` for 10 minutes, and multi-city temperatures (Moroccan chips, favorites) are fetched in a **single batched request** using Open-Meteo's comma-separated coordinates.

## Features

- **Live weather** for Casablanca by default; **search any city** with debounced autocomplete
- **Moroccan city chips** (Casablanca, Rabat, Marrakech, Agadir, Tangier, Fes, Chefchaouen, Essaouira) with live temperatures
- Hero current conditions: temperature, condition, feels-like, humidity, wind + direction, pressure, sunrise/sunset, **air quality (AQI)**
- **Day/night aware** navy-blue sky gradient theme
- **Hourly forecast (24 h)** with a hand-drawn SVG temperature curve + precipitation-probability bars
- **7-day forecast** with min/max temperature range bars
- **°C / °F toggle**, **geolocation** button with graceful fallback
- **Favorites** (star a city) and **recent searches**, persisted in `localStorage`
- Loading skeletons, error state with retry, last-updated time
- WMO weather-code mapping with hand-drawn inline **SVG weather icons** (no emoji, no icon library)

## Tech stack

- React 19 + Vite, plain CSS (glassmorphism cards, sky gradients)
- `fetch` with `AbortController` for search, request-id guard against race conditions
- No UI libraries, no chart libraries — the hourly chart is custom SVG

## Project structure

```
src/
  api.js                  API layer (forecast, geocoding, air quality, caching)
  weatherCodes.js         WMO code -> label/icon, wind direction, AQI labels
  App.jsx                 Main UI and state
  components/
    WeatherIcon.jsx       Hand-drawn SVG weather icons
    HourlyChart.jsx       SVG temperature curve + precipitation bars
  index.css               Sky gradient theme
```

## Run locally

```bash
npm install
npm run dev
```

Build for production (static, deployable to GitHub Pages):

```bash
npm run build
```

## Notes

- Weather data © [Open-Meteo](https://open-meteo.com) (CC BY 4.0).
- The free forecast API has a daily request limit per IP; SkyCast caches responses and batches multi-city requests to stay well within it, and shows a friendly retry state if a limit is ever hit.
