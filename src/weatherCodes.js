// WMO weather interpretation codes used by Open-Meteo.
// https://open-meteo.com/en/docs — "WMO Weather interpretation codes (WW)"
const CODES = {
  0: { label: 'Clear sky', icon: 'sun' },
  1: { label: 'Mainly clear', icon: 'sun' },
  2: { label: 'Partly cloudy', icon: 'partly' },
  3: { label: 'Overcast', icon: 'cloud' },
  45: { label: 'Fog', icon: 'fog' },
  48: { label: 'Depositing rime fog', icon: 'fog' },
  51: { label: 'Light drizzle', icon: 'drizzle' },
  53: { label: 'Drizzle', icon: 'drizzle' },
  55: { label: 'Dense drizzle', icon: 'drizzle' },
  56: { label: 'Freezing drizzle', icon: 'drizzle' },
  57: { label: 'Freezing drizzle', icon: 'drizzle' },
  61: { label: 'Light rain', icon: 'rain' },
  63: { label: 'Rain', icon: 'rain' },
  65: { label: 'Heavy rain', icon: 'rain' },
  66: { label: 'Freezing rain', icon: 'rain' },
  67: { label: 'Freezing rain', icon: 'rain' },
  71: { label: 'Light snow', icon: 'snow' },
  73: { label: 'Snow', icon: 'snow' },
  75: { label: 'Heavy snow', icon: 'snow' },
  77: { label: 'Snow grains', icon: 'snow' },
  80: { label: 'Light rain showers', icon: 'rain' },
  81: { label: 'Rain showers', icon: 'rain' },
  82: { label: 'Violent rain showers', icon: 'rain' },
  85: { label: 'Snow showers', icon: 'snow' },
  86: { label: 'Snow showers', icon: 'snow' },
  95: { label: 'Thunderstorm', icon: 'storm' },
  96: { label: 'Thunderstorm with hail', icon: 'storm' },
  99: { label: 'Thunderstorm with hail', icon: 'storm' },
};

export function describeWeather(code, isDay = 1) {
  const entry = CODES[code] || { label: 'Unknown', icon: 'cloud' };
  let icon = entry.icon;
  if (!isDay && (icon === 'sun' || icon === 'partly')) icon = 'moon';
  if (!isDay && code === 0) return { label: 'Clear night', icon };
  return { label: entry.label, icon };
}

export function windDirection(degrees) {
  if (degrees == null) return '—';
  const dirs = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
  return dirs[Math.round(degrees / 45) % 8];
}

export function aqiLabel(aqi) {
  if (aqi == null) return { label: '—', tone: 'muted' };
  if (aqi <= 20) return { label: 'Good', tone: 'good' };
  if (aqi <= 40) return { label: 'Fair', tone: 'fair' };
  if (aqi <= 60) return { label: 'Moderate', tone: 'moderate' };
  if (aqi <= 80) return { label: 'Poor', tone: 'poor' };
  if (aqi <= 100) return { label: 'Very poor', tone: 'poor' };
  return { label: 'Extremely poor', tone: 'poor' };
}
