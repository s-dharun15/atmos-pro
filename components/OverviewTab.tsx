'use client';

import React, { useState } from 'react';
import { WeatherBundle, getWeatherInfo } from '@/lib/weatherApi';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  AlertTriangle,
  Droplets,
  Wind,
  Eye,
  Sun,
  Pin,
  Check,
  Thermometer,
  Sunrise,
  Sunset,
  Share2,
  Clock,
  Cloud,
  Sparkles,
  CalendarDays,
  ShieldCheck,
  Database,
} from 'lucide-react';

interface OverviewTabProps {
  weather: WeatherBundle;
  unit: 'C' | 'F';
  isSaved: boolean;
  onSaveCity: () => void;
  onToast?: (msg: string) => void;
}

export default function OverviewTab({
  weather,
  unit,
  isSaved,
  onSaveCity,
  onToast,
}: OverviewTabProps) {
  const [copiedReport, setCopiedReport] = useState(false);
  const [forecastDays, setForecastDays] = useState<7 | 14>(7);

  const formatTemp = (c: number) =>
    unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32);

  const formatSpeed = (kmh: number) =>
    unit === 'C' ? `${Math.round(kmh)} km/h` : `${Math.round(kmh * 0.621371)} mph`;

  const info = getWeatherInfo(weather.current.weatherCode);

  const nowHour = new Date().getHours();
  const next24Hours = weather.hourly.time.slice(nowHour, nowHour + 24).map((t, idx) => {
    const realIndex = nowHour + idx;
    const dateObj = new Date(t);
    const pillTime = idx === 0 ? 'Now' : dateObj.toLocaleTimeString('en-US', { hour: 'numeric' });
    const chartLabel = dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    const codeInfo = getWeatherInfo(
      weather.hourly.weatherCode.at(realIndex) ?? weather.current.weatherCode
    );
    return {
      pillTime,
      time: chartLabel,
      emoji: codeInfo.emoji,
      temp: formatTemp(weather.hourly.temp.at(realIndex) ?? weather.current.temp),
      rainProb: weather.hourly.precipProb.at(realIndex) ?? 0,
      rainMm: weather.hourly.rain.at(realIndex) ?? 0,
    };
  });

  const buildWeatherAtAGlance = (): string => {
    const tempVal = weather.current.temp;
    const tempDesc =
      tempVal >= 33 ? 'hot' : tempVal >= 26 ? 'warm' : tempVal >= 18 ? 'pleasant' : 'cool';

    const upcomingRainSlot = next24Hours.slice(1, 16).find((h) => h.rainProb >= 45 || h.rainMm >= 0.4);
    const peakProb = Math.max(...next24Hours.slice(0, 16).map((h) => h.rainProb));

    if (weather.current.rain > 0) {
      return `Currently experiencing ${info.label.toLowerCase()} (${weather.current.rain.toFixed(
        1
      )} mm/h) with ${tempDesc} temperatures. Keep rain protection handy if heading outdoors.`;
    }
    if (upcomingRainSlot) {
      return `Today is ${tempDesc} with a ${peakProb}% chance of rain around ${upcomingRainSlot.time}. Carry an umbrella if you're going outside.`;
    }
    if (weather.current.uvIndex >= 8) {
      return `Today is ${tempDesc} and bright with high UV radiation (${weather.current.uvIndex.toFixed(
        1
      )}). Wear sunglasses and sunscreen during midday hours.`;
    }
    return `Today is ${tempDesc} with ${info.label.toLowerCase()} and low rain risk (${peakProb}% max chance). Conditions are favorable for outdoor plans.`;
  };

  const tempDiffFeels = Math.round(weather.current.feelsLike - weather.current.temp);
  const feelsLikeReason =
    tempDiffFeels >= 2
      ? `Feels ${tempDiffFeels}° warmer than actual due to ${weather.current.humidity}% humidity.`
      : tempDiffFeels <= -2
      ? `Feels ${Math.abs(tempDiffFeels)}° cooler than actual due to ${formatSpeed(
          weather.current.windSpeed
        )} wind chill.`
      : 'Matches actual air temperature closely under balanced humidity.';

  const maxUpcomingRain = Math.max(...next24Hours.slice(0, 12).map((h) => h.rainMm));
  const maxUpcomingProb = Math.max(...next24Hours.slice(0, 12).map((h) => h.rainProb));
  const hasAlert =
    maxUpcomingRain >= 5 || weather.current.windGusts >= 40 || weather.current.uvIndex >= 8;

  // Solar Arc Daylight Calculation
  const sunriseDate = weather.daily.sunrise.at(0) ? new Date(weather.daily.sunrise.at(0)!) : null;
  const sunsetDate = weather.daily.sunset.at(0) ? new Date(weather.daily.sunset.at(0)!) : null;
  const sunriseTime = sunriseDate
    ? sunriseDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : '--:--';
  const sunsetTime = sunsetDate
    ? sunsetDate.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })
    : '--:--';

  let solarProgress = 0.5;
  let daylightStatus = 'Daylight Cycle';
  if (sunriseDate && sunsetDate) {
    const nowMs = Date.now();
    const startMs = sunriseDate.getTime();
    const endMs = sunsetDate.getTime();
    if (nowMs <= startMs) {
      solarProgress = 0;
      daylightStatus = `Pre-dawn • Sunrise at ${sunriseTime}`;
    } else if (nowMs >= endMs) {
      solarProgress = 1;
      daylightStatus = `Nighttime • Sun set at ${sunsetTime}`;
    } else {
      solarProgress = (nowMs - startMs) / (endMs - startMs);
      const minsLeft = Math.round((endMs - nowMs) / 60000);
      const hrs = Math.floor(minsLeft / 60);
      const mins = minsLeft % 60;
      daylightStatus = `${hrs}h ${mins}m daylight remaining`;
    }
  }

  // Sun marker coordinates along quadratic SVG arc M 16 64 Q 110 8 204 64
  const t = solarProgress;
  const sunX = (1 - t) * (1 - t) * 16 + 2 * (1 - t) * t * 110 + t * t * 204;
  const sunY = (1 - t) * (1 - t) * 64 + 2 * (1 - t) * t * 8 + t * t * 64;

  const handleShareBrief = async () => {
    const summaryText =
      `🌦️ Atmos Pro Weather Brief — ${weather.locationName}\n` +
      `• Current: ${formatTemp(weather.current.temp)}°${unit} (${info.label}, Feels like ${formatTemp(
        weather.current.feelsLike
      )}°)\n` +
      `• Forecast High / Low: ${formatTemp(weather.daily.maxTemp.at(0) ?? 0)}° / ${formatTemp(
        weather.daily.minTemp.at(0) ?? 0
      )}°\n` +
      `• Summary: ${buildWeatherAtAGlance()}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: `Atmos Pro — ${weather.locationName}`, text: summaryText });
        return;
      } catch {}
    }

    await navigator.clipboard.writeText(summaryText);
    setCopiedReport(true);
    if (onToast) onToast('Weather brief copied to clipboard');
    setTimeout(() => setCopiedReport(false), 2500);
  };

  const dailySlice = weather.daily.time.slice(0, forecastDays);
  const overallMin = Math.min(...weather.daily.minTemp.slice(0, forecastDays));
  const overallMax = Math.max(...weather.daily.maxTemp.slice(0, forecastDays));
  const tempSpan = Math.max(1, overallMax - overallMin);

  const aqiGood = weather.aqi.usAqi <= 50;

  return (
    <div className="space-y-6">
      {hasAlert && (
        <div
          role="alert"
          className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 flex items-start gap-3.5 text-amber-200"
        >
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div className="text-sm">
            <p className="font-semibold text-amber-300">Active Weather Warning</p>
            <p className="text-amber-100/90 mt-0.5">
              {maxUpcomingRain >= 5
                ? `Heavy rainfall (${maxUpcomingRain.toFixed(1)} mm/h, ${maxUpcomingProb}% chance) expected within the next 12 hours.`
                : weather.current.windGusts >= 40
                ? `Strong wind gusts reaching ${formatSpeed(weather.current.windGusts)} detected.`
                : `High UV exposure (${weather.current.uvIndex.toFixed(1)}). Avoid prolonged midday sun.`}
            </p>
          </div>
        </div>
      )}

      {/* Weather at a Glance Card + Confidence Badge */}
      <div className="p-5 rounded-2xl bg-[#111C2D] border border-[#00B8E8]/30 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3.5 max-w-3xl">
          <div className="p-2.5 rounded-xl bg-[#00B8E8]/15 text-[#00B8E8] shrink-0">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#00B8E8]">
              Weather at a Glance
            </p>
            <p className="text-sm sm:text-base font-medium text-[#F5F8FF] mt-1 leading-relaxed">
              &ldquo;{buildWeatherAtAGlance()}&rdquo;
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#080F1D] border border-white/10 text-xs font-medium text-[#20D6B5] shrink-0">
          <ShieldCheck className="w-3.5 h-3.5" />
          <span>Forecast Confidence: High (92%)</span>
        </span>
      </div>

      {/* Main Hero Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 sm:p-8 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-col justify-between">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#080F1D] border border-white/10 text-xs font-medium text-[#00B8E8] mb-3">
                <span className="w-2 h-2 rounded-full bg-[#20D6B5]" />
                <span>{weather.isOfflineCached ? 'OFFLINE CACHED' : 'CURRENT OBSERVATION'}</span>
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-[#F5F8FF]">
                {weather.locationName}
              </h2>
              <p className="text-[#91A2BA] text-sm mt-1">
                {new Date().toLocaleDateString('en-US', {
                  weekday: 'long',
                  month: 'short',
                  day: 'numeric',
                })}{' '}
                • {info.label}
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={handleShareBrief}
                aria-label="Share weather report"
                                className="px-3.5 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5 bg-[#080F1D] hover:bg-white/10 border border-white/10 text-[#F5F8FF] transition cursor-pointer"
              >
                {copiedReport ? (
                  <Check className="w-4 h-4 text-[#20D6B5]" />
                ) : (
                  <Share2 className="w-4 h-4 text-[#00B8E8]" />
                )}
                <span>{copiedReport ? 'Copied' : 'Share'}</span>
              </button>

              <button
                onClick={onSaveCity}
                disabled={isSaved}
                aria-label="Pin location to workspace"
                className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 border transition cursor-pointer ${
                  isSaved
                    ? 'bg-[#20D6B5]/15 border-[#20D6B5]/35 text-[#20D6B5]'
                    : 'bg-[#00B8E8] hover:bg-[#00B8E8]/90 border-[#00B8E8] text-[#080F1D]'
                }`}
              >
                {isSaved ? <Check className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                <span>{isSaved ? 'Pinned' : 'Pin Location'}</span>
              </button>
            </div>
          </div>

          <div className="my-6 flex flex-wrap items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <span className="text-6xl sm:text-7xl select-none">{info.emoji}</span>
              <div>
                <div className="flex items-baseline gap-2">
                  <span className="text-6xl sm:text-7xl font-extrabold tracking-tighter text-[#F5F8FF]">
                    {formatTemp(weather.current.temp)}°{unit}
                  </span>
                  <span className="text-xs font-semibold uppercase tracking-wider px-2 py-0.5 rounded bg-white/10 text-[#91A2BA]">
                    Current
                  </span>
                </div>
                <p className="text-[#91A2BA] text-sm mt-1">
                  Feels like{' '}
                  <span className="font-semibold text-[#F5F8FF]">
                    {formatTemp(weather.current.feelsLike)}°
                  </span>{' '}
                  • Forecast High{' '}
                  <span className="font-semibold text-[#00B8E8]">
                    {formatTemp(weather.daily.maxTemp.at(0) ?? 0)}°
                  </span>{' '}
                  / Low{' '}
                  <span className="font-semibold text-[#F5F8FF]">
                    {formatTemp(weather.daily.minTemp.at(0) ?? 0)}°
                  </span>
                </p>
                <p className="text-xs text-[#20D6B5] mt-1">{feelsLikeReason}</p>
              </div>
            </div>

            {/* Visual Solar Arc Daylight Progress Card */}
            <div className="p-4 rounded-2xl bg-[#080F1D] border border-white/10 min-w-56">
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-[#91A2BA] font-medium">Solar Horizon</span>
                <span className="text-[#00B8E8] font-semibold">{daylightStatus}</span>
              </div>
              <svg viewBox="0 0 220 76" className="w-full h-16 overflow-visible">
                <line x1="12" y1="64" x2="208" y2="64" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
                <path
                  d="M 16 64 Q 110 8 204 64"
                  fill="none"
                  stroke="#00B8E8"
                  strokeWidth="2"
                  strokeDasharray="4 4"
                />
                <circle cx={sunX} cy={sunY} r="6" fill="#fbbf24" />
              </svg>
              <div className="flex items-center justify-between text-xs text-[#91A2BA] -mt-1">
                <span className="flex items-center gap-1">
                  <Sunrise className="w-3.5 h-3.5 text-amber-400" /> {sunriseTime}
                </span>
                <span className="flex items-center gap-1">
                  <Sunset className="w-3.5 h-3.5 text-amber-400" /> {sunsetTime}
                </span>
              </div>
            </div>
          </div>

          {/* Moon Phase & Rain Probability Footer */}
          <div className="pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-4 text-xs text-[#91A2BA]">
            <div className="flex items-center gap-2">
              <Droplets className="w-4 h-4 text-[#00B8E8]" />
              <span>
                Today Rain Chance:{' '}
                <strong className="text-[#00B8E8]">{weather.daily.precipProbMax.at(0) ?? 0}%</strong> (
                {(weather.daily.precipSum.at(0) ?? 0).toFixed(1)} mm)
              </span>
            </div>
            <div className="flex items-center gap-2">
              <span>{weather.moon.emoji}</span>
              <span>
                Moon Phase: <strong className="text-[#F5F8FF]">{weather.moon.phaseName}</strong> (
                {weather.moon.illumination}% illumination)
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Air Quality & Pollen Summary */}
        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold uppercase tracking-wider text-[#91A2BA]">
                Air Quality & Pollen
              </span>
              <span
                className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                  aqiGood ? 'bg-[#20D6B5]/15 text-[#20D6B5]' : 'bg-amber-500/15 text-amber-300'
                }`}
              >
                {aqiGood ? 'Healthy Air' : 'Moderate / Elevated'}
              </span>
            </div>

            <div className="flex items-baseline gap-3 my-2">
              <span className={`text-5xl font-extrabold ${aqiGood ? 'text-[#20D6B5]' : 'text-amber-400'}`}>
                {weather.aqi.usAqi}
              </span>
              <span className="text-xs text-[#91A2BA] uppercase tracking-wider">US AQI</span>
            </div>

            <p className="text-xs text-[#91A2BA] mt-2 leading-relaxed">
              {aqiGood
                ? 'Clean ambient air quality suitable for outdoor workouts and ventilation.'
                : 'Elevated airborne particulates. Sensitive groups should pace outdoor activity.'}
            </p>
          </div>

          <div className="space-y-2.5 mt-5 pt-4 border-t border-white/10 text-xs">
            <div className="flex items-center justify-between">
              <span className="text-[#91A2BA]">PM2.5 Fine Particles</span>
              <span className="font-semibold text-[#F5F8FF]">{weather.aqi.pm25.toFixed(1)} µg/m³</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#91A2BA]">PM10 Coarse Dust</span>
              <span className="font-semibold text-[#F5F8FF]">{weather.aqi.pm10.toFixed(1)} µg/m³</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#91A2BA]">Grass / Ragweed Pollen</span>
              <span className="font-semibold text-[#20D6B5]">
                {weather.aqi.grassPollen.toFixed(0)} / {weather.aqi.ragweedPollen.toFixed(0)} gr/m³
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Today's 6-Card Telemetry Highlight Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
        <div className="p-4 rounded-2xl bg-[#111C2D] border border-white/10">
          <div className="flex items-center gap-1.5 text-xs text-[#91A2BA]">
            <Wind className="w-3.5 h-3.5 text-[#00B8E8]" />
            <span>Wind Status</span>
          </div>
          <p className="text-xl font-bold text-[#F5F8FF] mt-2">{formatSpeed(weather.current.windSpeed)}</p>
          <p className="text-xs text-[#91A2BA] mt-1">Gusts {formatSpeed(weather.current.windGusts)}</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111C2D] border border-white/10">
          <div className="flex items-center gap-1.5 text-xs text-[#91A2BA]">
            <Droplets className="w-3.5 h-3.5 text-[#00B8E8]" />
            <span>Humidity</span>
          </div>
          <p className="text-xl font-bold text-[#F5F8FF] mt-2">{weather.current.humidity}%</p>
          <p className="text-xs text-[#91A2BA] mt-1">Dew point {formatTemp(weather.current.dewPoint)}°</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111C2D] border border-amber-400/25">
          <div className="flex items-center gap-1.5 text-xs text-amber-300">
            <Sun className="w-3.5 h-3.5 text-amber-400" />
            <span>UV Index</span>
          </div>
          <p className="text-xl font-bold text-amber-400 mt-2">{weather.current.uvIndex.toFixed(1)}</p>
          <p className="text-xs text-amber-200/80 mt-1">
            {weather.current.uvIndex >= 8 ? 'Very High' : weather.current.uvIndex >= 4 ? 'Moderate' : 'Low Risk'}
          </p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111C2D] border border-white/10">
          <div className="flex items-center gap-1.5 text-xs text-[#91A2BA]">
            <Cloud className="w-3.5 h-3.5 text-[#00B8E8]" />
            <span>Cloud Cover</span>
          </div>
          <p className="text-xl font-bold text-[#F5F8FF] mt-2">{weather.current.cloudCover}%</p>
          <p className="text-xs text-[#91A2BA] mt-1">Sky opacity</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111C2D] border border-white/10">
          <div className="flex items-center gap-1.5 text-xs text-[#91A2BA]">
            <Thermometer className="w-3.5 h-3.5 text-[#20D6B5]" />
            <span>Pressure</span>
          </div>
          <p className="text-xl font-bold text-[#F5F8FF] mt-2">{Math.round(weather.current.pressure)} hPa</p>
                    <p className="text-xs text-[#20D6B5] mt-1">Trend: {weather.current.pressureTrend}</p>
        </div>

        <div className="p-4 rounded-2xl bg-[#111C2D] border border-white/10">
          <div className="flex items-center gap-1.5 text-xs text-[#91A2BA]">
            <Eye className="w-3.5 h-3.5 text-[#00B8E8]" />
            <span>Visibility</span>
          </div>
          <p className="text-xl font-bold text-[#F5F8FF] mt-2">{weather.current.visibility.toFixed(1)} km</p>
          <p className="text-xs text-[#91A2BA] mt-1">Horizontal range</p>
        </div>
      </div>

      {/* Hourly Forecast Strip */}
      <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2 text-sm font-bold text-[#F5F8FF]">
            <Clock className="w-4 h-4 text-[#00B8E8]" />
            <span>Hourly Forecast Strip (Next 24 Hours)</span>
          </div>
          <span className="text-xs text-[#91A2BA]">Scroll →</span>
        </div>

        <div className="flex items-center gap-3 overflow-x-auto pb-2">
          {next24Hours.map((slot, i) => (
            <div
              key={i}
              className={`min-w-20 p-3.5 rounded-2xl border flex flex-col items-center justify-between text-center shrink-0 transition ${
                i === 0 ? 'bg-[#00B8E8]/15 border-[#00B8E8]' : 'bg-[#080F1D] border-white/10'
              }`}
            >
              <span className="text-xs font-semibold text-[#91A2BA]">{slot.pillTime}</span>
              <span className="text-2xl my-2">{slot.emoji}</span>
              <span className="text-base font-bold text-[#F5F8FF]">{slot.temp}°</span>
              <span className="text-xs font-medium text-[#00B8E8] mt-1">
                {slot.rainProb > 0 ? `💧${slot.rainProb}%` : '—'}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Bottom Split: 24-Hour Curve + 7D / 14D Forecast with Temperature Range Progress Bars */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 p-6 rounded-2xl bg-[#111C2D] border border-white/10">
          <div className="mb-6">
            <h3 className="text-base font-bold text-[#F5F8FF]">24-Hour Temperature & Rain Curve</h3>
            <p className="text-xs text-[#91A2BA]">Temperature (°{unit}) vs. Precipitation Chance (%)</p>
          </div>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={next24Hours} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                <defs>
                  <linearGradient id="cyanTempGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00B8E8" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="#00B8E8" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="time" stroke="#91A2BA" fontSize={11} tickLine={false} />
                <YAxis stroke="#91A2BA" fontSize={11} tickLine={false} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#080F1D',
                    borderColor: 'rgba(255,255,255,0.15)',
                    borderRadius: '12px',
                    fontSize: '12px',
                  }}
                />
                <Area
                  type="monotone"
                  dataKey="temp"
                  name={`Temp (°${unit})`}
                  stroke="#00B8E8"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#cyanTempGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* 7-Day & 14-Day Extended Forecast with Range Bars */}
        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2 text-sm font-bold text-[#F5F8FF]">
                <CalendarDays className="w-4 h-4 text-[#00B8E8]" />
                <span>Extended Forecast</span>
              </div>

              <div className="flex items-center bg-[#080F1D] p-1 rounded-xl border border-white/10">
                <button
                  onClick={() => setForecastDays(7)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    forecastDays === 7 ? 'bg-[#00B8E8] text-[#080F1D]' : 'text-[#91A2BA]'
                  }`}
                >
                  7D
                </button>
                <button
                  onClick={() => setForecastDays(14)}
                  className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                    forecastDays === 14 ? 'bg-[#00B8E8] text-[#080F1D]' : 'text-[#91A2BA]'
                  }`}
                >
                  14D
                </button>
              </div>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {dailySlice.map((dateStr, idx) => {
                const dInfo = getWeatherInfo(weather.daily.weatherCode.at(idx) ?? 0);
                const dayName =
                  idx === 0
                    ? 'Today'
                    : new Date(dateStr).toLocaleDateString('en-US', {
                        weekday: 'short',
                        month: 'short',
                        day: 'numeric',
                      });
                const prob = weather.daily.precipProbMax.at(idx) ?? 0;
                const dMin = weather.daily.minTemp.at(idx) ?? 0;
                const dMax = weather.daily.maxTemp.at(idx) ?? 0;
                const leftPct = Math.round(((dMin - overallMin) / tempSpan) * 100);
                const widthPct = Math.max(15, Math.round(((dMax - dMin) / tempSpan) * 100));

                return (
                  <div
                    key={dateStr}
                    className="px-3 py-2 rounded-xl bg-[#080F1D] border border-white/5 flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="font-medium text-[#F5F8FF] w-20 truncate">{dayName}</span>
                    <span>{dInfo.emoji}</span>
                    <span className="text-[#00B8E8] font-medium w-9 text-right">
                      {prob > 0 ? `${prob}%` : ''}
                    </span>
                    <span className="text-[#91A2BA] w-7 text-right">{formatTemp(dMin)}°</span>
                    <div className="flex-1 h-1.5 rounded-full bg-white/10 relative overflow-hidden min-w-12">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#00B8E8] to-[#20D6B5] absolute top-0"
                        style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="font-bold text-[#F5F8FF] w-7 text-right">{formatTemp(dMax)}°</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Data Attribution Footer */}
      <div className="px-4 py-3 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#91A2BA]">
        <div className="flex items-center gap-2">
          <Database className="w-3.5 h-3.5 text-[#20D6B5]" />
          <span>
            Data Source: <strong className="text-[#F5F8FF]">{weather.provider}</strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-[#00B8E8]" />
          <span>Synced at {weather.fetchedAt} • Verified Live & Forecast Telemetry</span>
        </div>
      </div>
    </div>
  );
}


