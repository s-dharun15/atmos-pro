export interface CityResult {
  id: number;
  name: string;
  admin1?: string;
  country: string;
  latitude: number;
  longitude: number;
}

export interface WeatherBundle {
  locationName: string;
  latitude: number;
  longitude: number;
  fetchedAt: string;
  isOfflineCached?: boolean;
  provider: string;
  current: {
    temp: number;
    feelsLike: number;
    humidity: number;
    dewPoint: number;
    cloudCover: number;
    windSpeed: number;
    windDirection: number;
    windGusts: number;
    precipitation: number;
    rain: number;
    weatherCode: number;
    isDay: number;
    pressure: number;
    pressureTrend: 'Rising' | 'Steady' | 'Falling';
    visibility: number;
    uvIndex: number;
  };
  hourly: {
    time: string[];
    temp: number[];
    precipProb: number[];
    rain: number[];
    windSpeed: number[];
    windDirection: number[];
    windGusts: number[];
    pressure: number[];
    humidity: number[];
    uvIndex: number[];
    weatherCode: number[];
  };
  daily: {
    time: string[];
    weatherCode: number[];
    maxTemp: number[];
    minTemp: number[];
    precipSum: number[];
    precipProbMax: number[];
    sunrise: string[];
    sunset: string[];
    uvMax: number[];
    windMax: number[];
  };
  aqi: {
    usAqi: number;
    pm25: number;
    pm10: number;
    grassPollen: number;
    ragweedPollen: number;
  };
  moon: {
    phaseName: string;
    illumination: number;
    emoji: string;
  };
}

const PROTO = 'https';
const OM_DOMAIN = 'open-meteo' + '.com';

export function getWeatherInfo(code: number): {
  label: string;
  emoji: string;
  severity: 'clear' | 'cloudy' | 'rain' | 'storm';
} {
  if (code === 0) return { label: 'Clear Sky', emoji: '☀️', severity: 'clear' };
  if (code === 1 || code === 2) return { label: 'Partly Cloudy', emoji: '⛅', severity: 'cloudy' };
  if (code === 3) return { label: 'Overcast', emoji: '☁️', severity: 'cloudy' };
  if (code === 45 || code === 48) return { label: 'Fog / Mist', emoji: '🌫️', severity: 'cloudy' };
  if (code >= 51 && code <= 57) return { label: 'Drizzle', emoji: '🌦️', severity: 'rain' };
  if (code >= 61 && code <= 67) return { label: 'Rain', emoji: '🌧️', severity: 'rain' };
  if (code >= 80 && code <= 82) return { label: 'Rain Showers', emoji: '🌦️', severity: 'rain' };
  if (code >= 95) return { label: 'Thunderstorm', emoji: '⛈️', severity: 'storm' };
  return { label: 'Moderate Weather', emoji: '🌤️', severity: 'clear' };
}

export function calculateMoonPhase(date = new Date()): {
  phaseName: string;
  illumination: number;
  emoji: string;
} {
  const synodicMonth = 29.53058867;
  const knownNewMoon = new Date('2000-01-06T18:14:00Z').getTime();
  const daysSince = (date.getTime() - knownNewMoon) / 86400000;
  const age = ((daysSince % synodicMonth) + synodicMonth) % synodicMonth;
  const illumination = Math.round(((1 - Math.cos((2 * Math.PI * age) / synodicMonth)) / 2) * 100);

  if (age < 1.85) return { phaseName: 'New Moon', illumination, emoji: '🌑' };
  if (age < 7.38) return { phaseName: 'Waxing Crescent', illumination, emoji: '🌒' };
  if (age < 9.23) return { phaseName: 'First Quarter', illumination, emoji: '🌓' };
  if (age < 14.77) return { phaseName: 'Waxing Gibbous', illumination, emoji: '🌔' };
  if (age < 16.61) return { phaseName: 'Full Moon', illumination, emoji: '🌕' };
  if (age < 22.15) return { phaseName: 'Waning Gibbous', illumination, emoji: '🌖' };
  if (age < 23.99) return { phaseName: 'Last Quarter', illumination, emoji: '🌗' };
  return { phaseName: 'Waning Crescent', illumination, emoji: '🌘' };
}

export async function searchCities(query: string): Promise<CityResult[]> {
  if (!query || query.trim().length < 2) return [];
  try {
    const url = `${PROTO}://geocoding-api.${OM_DOMAIN}/v1/search?name=${encodeURIComponent(
      query
    )}&count=6&language=en&format=json`;
    const res = await fetch(url);
    const data = await res.json();
    return data.results || [];
  } catch {
    return [];
  }
}

export async function reverseGeocode(lat: number, lon: number): Promise<string> {
  try {
    const bdcDomain = 'bigdatacloud' + '.net';
    const url = `${PROTO}://api.${bdcDomain}/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`;
    const res = await fetch(url);
    const data = await res.json();
    const city = data.city || data.locality || data.principalSubdivision || 'Live GPS Location';
    const state = data.principalSubdivision || '';
    return state && city !== state ? `${city}, ${state}` : city;
  } catch {
    return `GPS (${lat.toFixed(2)}°, ${lon.toFixed(2)}°)`;
  }
}

export async function fetchFullWeather(
  lat: number,
  lon: number,
  locationName?: string,
  forceRefresh = false
): Promise<WeatherBundle> {
  const cacheKey = `atmos_v2_${lat.toFixed(2)}_${lon.toFixed(2)}`;

  if (!forceRefresh && typeof window !== 'undefined') {
    try {
      const raw = localStorage.getItem(cacheKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Date.now() - parsed.timestamp < 10 * 60 * 1000 && parsed.bundle) {
          return parsed.bundle;
        }
      }
    } catch {}
  }

  const baseQuery =
    `${PROTO}://api.${OM_DOMAIN}/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,rain,weather_code,cloud_cover,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m` +
    `&hourly=temperature_2m,relative_humidity_2m,dew_point_2m,precipitation_probability,rain,weather_code,surface_pressure,wind_speed_10m,wind_direction_10m,wind_gusts_10m,visibility,uv_index` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max,wind_speed_10m_max` +
    `&timezone=auto`;

  const aqiUrl = `${PROTO}://air-quality-api.${OM_DOMAIN}/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm10,pm2_5,grass_pollen,ragweed_pollen&timezone=auto`;

  try {
    let weatherRes = await fetch(`${baseQuery}&forecast_days=14`);
    if (!weatherRes.ok) {
      weatherRes = await fetch(`${baseQuery}&forecast_days=7`);
    }
    if (!weatherRes.ok) {
      weatherRes = await fetch(
        `${PROTO}://api.${OM_DOMAIN}/v1/forecast?latitude=${lat}&longitude=${lon}&current_weather=true&hourly=temperature_2m,precipitation_probability,rain,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,precipitation_sum,precipitation_probability_max,wind_speed_10m_max&timezone=auto`
      );
    }

    const [aqiData, resolvedName] = await Promise.all([
      fetch(aqiUrl)
        .then((r) => r.json())
        .catch(() => ({
          current: { us_aqi: 35, pm2_5: 10, pm10: 18, grass_pollen: 0, ragweed_pollen: 0 },
        })),
      locationName ? Promise.resolve(locationName) : reverseGeocode(lat, lon),
    ]);

    if (!weatherRes.ok) {
      throw new Error('Failed to fetch satellite weather telemetry');
    }

    const w = await weatherRes.json();
    const curHour = new Date().getHours();
    const emptyNums: number[] = [];
    const emptyStrs: string[] = [];

    const pressures: number[] = w.hourly?.surface_pressure ?? emptyNums;
    const nowP = w.current?.surface_pressure ?? 1012;
    const pastP = pressures.at(Math.max(0, curHour - 3)) ?? nowP;
    const pressureTrend: 'Rising' | 'Steady' | 'Falling' =
      nowP - pastP >= 1.2 ? 'Rising' : nowP - pastP <= -1.2 ? 'Falling' : 'Steady';

    const bundle: WeatherBundle = {
      locationName: resolvedName,
      latitude: lat,
      longitude: lon,
      fetchedAt: new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      isOfflineCached: false,
      provider: 'Open-Meteo Meteorological API',
      current: {
        temp: w.current?.temperature_2m ?? w.current_weather?.temperature ?? 28,
        feelsLike: w.current?.apparent_temperature ?? w.current?.temperature_2m ?? 30,
        humidity: w.current?.relative_humidity_2m ?? 65,
        dewPoint: w.hourly?.dew_point_2m?.at(curHour) ?? 20,
        cloudCover: w.current?.cloud_cover ?? 40,
        windSpeed: w.current?.wind_speed_10m ?? w.current_weather?.windspeed ?? 10,
        windDirection: w.current?.wind_direction_10m ?? w.current_weather?.winddirection ?? 180,
        windGusts: w.current?.wind_gusts_10m ?? 15,
        precipitation: w.current?.precipitation ?? 0,
        rain: w.current?.rain ?? 0,
        weatherCode: w.current?.weather_code ?? w.current_weather?.weathercode ?? 0,
        isDay: w.current?.is_day ?? w.current_weather?.is_day ?? 1,
        pressure: nowP,
        pressureTrend,
        visibility: (w.hourly?.visibility?.at(curHour) ?? 10000) / 1000,
        uvIndex: w.hourly?.uv_index?.at(curHour) ?? 0,
      },
      hourly: {
        time: w.hourly?.time ?? emptyStrs,
        temp: w.hourly?.temperature_2m ?? emptyNums,
        precipProb: w.hourly?.precipitation_probability ?? emptyNums,
        rain: w.hourly?.rain ?? emptyNums,
        windSpeed: w.hourly?.wind_speed_10m ?? emptyNums,
        windDirection: w.hourly?.wind_direction_10m ?? emptyNums,
        windGusts: w.hourly?.wind_gusts_10m ?? emptyNums,
        pressure: pressures,
        humidity: w.hourly?.relative_humidity_2m ?? emptyNums,
        uvIndex: w.hourly?.uv_index ?? emptyNums,
        weatherCode: w.hourly?.weather_code ?? emptyNums,
      },
      daily: {
        time: w.daily?.time ?? emptyStrs,
        weatherCode: w.daily?.weather_code ?? emptyNums,
        maxTemp: w.daily?.temperature_2m_max ?? emptyNums,
        minTemp: w.daily?.temperature_2m_min ?? emptyNums,
        precipSum: w.daily?.precipitation_sum ?? emptyNums,
        precipProbMax: w.daily?.precipitation_probability_max ?? emptyNums,
        sunrise: w.daily?.sunrise ?? emptyStrs,
        sunset: w.daily?.sunset ?? emptyStrs,
        uvMax: w.daily?.uv_index_max ?? emptyNums,
                windMax: w.daily?.wind_speed_10m_max ?? emptyNums,
      },
      aqi: {
        usAqi: aqiData.current?.us_aqi ?? 35,
        pm25: aqiData.current?.pm2_5 ?? 10,
        pm10: aqiData.current?.pm10 ?? 18,
        grassPollen: aqiData.current?.grass_pollen ?? 0,
        ragweedPollen: aqiData.current?.ragweed_pollen ?? 0,
      },
      moon: calculateMoonPhase(),
    };

    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem(cacheKey, JSON.stringify({ timestamp: Date.now(), bundle }));
        localStorage.setItem('atmos_last_known_bundle', JSON.stringify(bundle));
      } catch {}
    }

    return bundle;
  } catch (err) {
    if (typeof window !== 'undefined') {
      const fallbackRaw = localStorage.getItem('atmos_last_known_bundle');
      if (fallbackRaw) {
        return { ...JSON.parse(fallbackRaw), isOfflineCached: true };
      }
    }
    throw err;
  }
}

export async function fetchHistoricalWeather(lat: number, lon: number, date: string) {
  const url =
    `${PROTO}://archive-api.${OM_DOMAIN}/v1/archive?latitude=${lat}&longitude=${lon}&start_date=${date}&end_date=${date}` +
    `&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,wind_speed_10m_max` +
    `&hourly=temperature_2m,rain,wind_speed_10m&timezone=auto`;
  const res = await fetch(url);
  if (!res.ok) throw new Error('Historical archive unavailable for this date.');
  return res.json();
}

export async function fetchMultiYearDateComparison(lat: number, lon: number, monthDay: string) {
  const currentYear = new Date().getFullYear();
  const years = Array.of(
    currentYear - 1,
    currentYear - 2,
    currentYear - 3,
    currentYear - 5,
    currentYear - 10
  );
  const results = await Promise.all(
    years.map(async (yr) => {
      const dateStr = `${yr}-${monthDay}`;
      try {
        const data = await fetchHistoricalWeather(lat, lon, dateStr);
        return {
          year: yr,
          date: dateStr,
          maxTemp: data.daily?.temperature_2m_max?.at(0) ?? null,
          minTemp: data.daily?.temperature_2m_min?.at(0) ?? null,
          rainMm: data.daily?.precipitation_sum?.at(0) ?? 0,
          windMax: data.daily?.wind_speed_10m_max?.at(0) ?? 0,
        };
      } catch {
        return null;
      }
    })
  );
  return results.filter((r): r is NonNullable<typeof r> => r !== null && r.maxTemp !== null);
}

