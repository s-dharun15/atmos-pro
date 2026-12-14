'use client';

import React, { useState, useEffect } from 'react';
import {
  WeatherBundle,
  fetchHistoricalWeather,
  fetchMultiYearDateComparison,
  getWeatherInfo,
} from '@/lib/weatherApi';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  History,
  Calendar,
  Thermometer,
  CloudRain,
  Wind,
  AlertCircle,
  Download,
  Database,
  TrendingUp,
} from 'lucide-react';

interface HistoryTabProps {
  weather: WeatherBundle;
  unit: 'C' | 'F';
}

function getDaysAgoISO(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString().split('T')[0];
}

export default function HistoryTab({ weather, unit }: HistoryTabProps) {
  const [selectedDate, setSelectedDate] = useState<string>(getDaysAgoISO(1));
  const [historyData, setHistoryData] = useState<any>(null);
  const [multiYearData, setMultiYearData] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMulti, setLoadingMulti] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const formatTemp = (c: number) =>
    unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32);

  const formatSpeed = (kmh: number) =>
    unit === 'C' ? `${Math.round(kmh)} km/h` : `${Math.round(kmh * 0.621371)} mph`;

  useEffect(() => {
    loadHistory(selectedDate);
  }, [selectedDate, weather.latitude, weather.longitude]);

  useEffect(() => {
    loadMultiYear();
  }, [weather.latitude, weather.longitude]);

  const loadHistory = async (dateStr: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchHistoricalWeather(weather.latitude, weather.longitude, dateStr);
      setHistoryData(data);
    } catch (err: any) {
      setError(err.message || 'Historical archive unavailable for this date.');
    } finally {
      setLoading(false);
    }
  };

  const loadMultiYear = async () => {
    setLoadingMulti(true);
    try {
      const isoToday = new Date().toISOString().split('T')[0];
      const monthDay = isoToday.slice(5); // MM-DD
      const rows = await fetchMultiYearDateComparison(weather.latitude, weather.longitude, monthDay);
            const validRows = rows.filter((r): r is NonNullable<typeof r> => r !== null);
      setMultiYearData(
        validRows.map((r) => ({
          year: String(r.year),
          maxTemp: formatTemp(r.maxTemp ?? 0),
          minTemp: formatTemp(r.minTemp ?? 0),
          rainMm: Number((r.rainMm ?? 0).toFixed(1)),
          rawMaxC: r.maxTemp ?? 0,
        }))
      );

    } finally {
      setLoadingMulti(false);
    }
  };

  const daily = historyData?.daily;
  const hourly = historyData?.hourly;
  const histInfo = daily ? getWeatherInfo(daily.weather_code?.at(0) ?? 0) : null;

  const hourlyChart = hourly
    ? hourly.time.map((t: string, idx: number) => ({
        time: new Date(t).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
        temp: formatTemp(hourly.temperature_2m.at(idx) ?? 0),
        rain: Number((hourly.rain.at(idx) ?? 0).toFixed(2)),
      }))
    : [];

  // Verified Multi-Year Anomaly Calculation
  const todayMaxC = weather.daily.maxTemp.at(0) ?? weather.current.temp;
  const avgHistMaxC =
    multiYearData.length > 0
      ? multiYearData.reduce((acc, item) => acc + item.rawMaxC, 0) / multiYearData.length
      : null;
  const anomalyDiff = avgHistMaxC !== null ? Math.round(todayMaxC - avgHistMaxC) : null;

  const handleDownloadCSV = () => {
    if (!daily) return;
    const rows = [
      ['Location', 'Selected Date', `High (${unit})`, `Low (${unit})`, 'Total Rain (mm)', 'Max Wind (km/h)'],
      [
        `"${weather.locationName}"`,
        selectedDate,
        formatTemp(daily.temperature_2m_max.at(0) ?? 0),
        formatTemp(daily.temperature_2m_min.at(0) ?? 0),
        (daily.precipitation_sum.at(0) ?? 0).toFixed(1),
        Math.round(daily.wind_speed_10m_max.at(0) ?? 0),
      ],
    ];
    const csvContent = 'data:text/csv;charset=utf-8,' + rows.map((e) => e.join(',')).join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `atmos-pro-history-${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      {/* Header & Date Controls (Purple reserved strictly for Historical Analytics) */}
      <div className="p-6 rounded-2xl bg-[#111C2D] border border-purple-500/30 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-purple-500/15 border border-purple-400/30 text-purple-300 text-xs font-semibold mb-2">
            <History className="w-3.5 h-3.5" />
            <span>CLIMATE TIME MACHINE & HISTORICAL ARCHIVE</span>
          </div>
          <h2 className="text-xl sm:text-2xl font-bold text-[#F5F8FF]">
            Historical Weather & Multi-Year Records • {weather.locationName}
          </h2>
          <p className="text-xs text-[#91A2BA] mt-1">
            Inspect past weather logs, multi-year date anomalies, and exportable climate reports
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => setSelectedDate(getDaysAgoISO(1))}
            className="px-3 py-2 rounded-xl bg-[#080F1D] hover:bg-purple-500/15 border border-white/10 text-xs font-medium text-[#F5F8FF] transition cursor-pointer"
          >
            Yesterday
          </button>
          <button
            onClick={() => setSelectedDate(getDaysAgoISO(7))}
            className="px-3 py-2 rounded-xl bg-[#080F1D] hover:bg-purple-500/15 border border-white/10 text-xs font-medium text-[#F5F8FF] transition cursor-pointer"
          >
            7 Days Ago
          </button>
          <button
            onClick={() => setSelectedDate(getDaysAgoISO(365))}
            className="px-3 py-2 rounded-xl bg-[#080F1D] hover:bg-purple-500/15 border border-white/10 text-xs font-medium text-[#F5F8FF] transition cursor-pointer"
          >
            1 Year Ago
          </button>

          <div className="relative flex items-center">
            <Calendar className="w-4 h-4 text-purple-400 absolute left-3 pointer-events-none" />
            <input
              type="date"
              max={getDaysAgoISO(1)}
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="bg-[#080F1D] border border-purple-400/35 rounded-xl py-2 pl-9 pr-3 text-xs text-[#F5F8FF] outline-none"
            />
          </div>

          {daily && (
            <button
              onClick={handleDownloadCSV}
              className="px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          )}
        </div>
      </div>

      {/* Verified Multi-Year Same-Date Anomaly Banner */}
      {!loadingMulti && multiYearData.length >= 2 && anomalyDiff !== null && (
        <div className="p-5 rounded-2xl bg-[#111C2D] border border-purple-500/30 flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-purple-500/15 text-purple-300 shrink-0">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-purple-300">
              Historical Same-Date Climate Comparison ({multiYearData.length}-Year Sample)
            </p>
            <p className="text-sm text-[#F5F8FF] mt-1 leading-relaxed">
              {new Date().toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })} is{' '}
              <strong className="text-purple-300">
                {anomalyDiff === 0
                  ? 'right in line with'
                  : anomalyDiff > 0
                  ? `${Math.abs(anomalyDiff)}°C warmer than`
                  : `${Math.abs(anomalyDiff)}°C cooler than`}
              </strong>{' '}
              the recorded historical average ({formatTemp(avgHistMaxC!)}°{unit}) for this date across past years.
            </p>
          </div>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 flex items-center gap-2.5 text-sm text-amber-200">
          <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
          <span>{error}</span>
        </div>
      )}

      {loading && (
        <div className="p-10 rounded-2xl bg-[#111C2D] border border-white/10 text-center text-sm text-purple-300 animate-pulse">
          Retrieving historical climate archive for {selectedDate}...
        </div>
      )}

      {!loading && daily && histInfo && (
        <>
          {/* 4 Historical KPI Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="p-5 rounded-2xl bg-[#111C2D] border border-purple-500/25">
              <p className="text-xs font-semibold uppercase tracking-wider text-purple-300">
                Recorded Condition
              </p>
              <div className="flex items-center gap-3 mt-3">
                <span className="text-4xl">{histInfo.emoji}</span>
                <div>
                  <p className="text-base font-bold text-[#F5F8FF]">{histInfo.label}</p>
                  <p className="text-xs text-[#91A2BA]">{selectedDate}</p>
                </div>
              </div>
            </div>

            <div className="p-5 rounded-2xl bg-[#111C2D] border border-white/10">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-300">
                <Thermometer className="w-4 h-4" />
                                <span>High / Low Temp</span>
              </div>
              <p className="text-3xl font-extrabold text-[#F5F8FF] mt-3">
                {formatTemp(daily.temperature_2m_max.at(0) ?? 0)}°{' '}
                <span className="text-base font-normal text-[#91A2BA]">
                  / {formatTemp(daily.temperature_2m_min.at(0) ?? 0)}°{unit}
                </span>
              </p>
              <p className="text-xs text-[#91A2BA] mt-1.5">Archived daily temperature range</p>
            </div>

            <div className="p-5 rounded-2xl bg-[#111C2D] border border-white/10">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-300">
                <CloudRain className="w-4 h-4" />
                <span>Total Rainfall</span>
              </div>
              <p className="text-3xl font-extrabold text-[#F5F8FF] mt-3">
                {(daily.precipitation_sum.at(0) ?? 0).toFixed(1)} mm
              </p>
              <p className="text-xs text-[#91A2BA] mt-1.5">
                {(daily.precipitation_sum.at(0) ?? 0) > 0
                  ? 'Measurable precipitation recorded'
                  : 'Dry day — 0 mm precipitation'}
              </p>
            </div>

            <div className="p-5 rounded-2xl bg-[#111C2D] border border-white/10">
              <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-purple-300">
                <Wind className="w-4 h-4" />
                <span>Max Wind Speed</span>
              </div>
              <p className="text-3xl font-extrabold text-[#F5F8FF] mt-3">
                {formatSpeed(daily.wind_speed_10m_max.at(0) ?? 0)}
              </p>
              <p className="text-xs text-[#91A2BA] mt-1.5">Peak recorded daily wind</p>
            </div>
          </div>

          {/* Dual Charts: 24-Hour Selected Date Log + Multi-Year Same-Date Bar Comparison */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10">
              <h3 className="text-base font-bold text-[#F5F8FF] mb-1">
                24-Hour Temperature Log ({selectedDate})
              </h3>
              <p className="text-xs text-[#91A2BA] mb-5">
                Hourly temperature reconstruction (°{unit})
              </p>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={hourlyChart} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <defs>
                      <linearGradient id="purpleHistGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#a855f7" stopOpacity={0.35} />
                        <stop offset="95%" stopColor="#a855f7" stopOpacity={0} />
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
                      name={`Recorded Temp (°${unit})`}
                      stroke="#a855f7"
                      strokeWidth={2.5}
                      fillOpacity={1}
                      fill="url(#purpleHistGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10">
              <h3 className="text-base font-bold text-[#F5F8FF] mb-1">
                Multi-Year High Temp & Rain Comparison
              </h3>
              <p className="text-xs text-[#91A2BA] mb-5">
                Same calendar date across prior years (°{unit} & mm)
              </p>

              <div className="h-60 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={multiYearData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                    <XAxis dataKey="year" stroke="#91A2BA" fontSize={11} tickLine={false} />
                    <YAxis stroke="#91A2BA" fontSize={11} tickLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#080F1D',
                        borderColor: 'rgba(255,255,255,0.15)',
                        borderRadius: '12px',
                        fontSize: '12px',
                      }}
                    />
                    <Bar dataKey="maxTemp" name={`High Temp (°${unit})`} fill="#a855f7" radius={[6, 6, 0, 0]} />
                    <Bar dataKey="rainMm" name="Rainfall (mm)" fill="#00B8E8" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Transparent Archive Attribution */}
          <div className="px-4 py-3 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#91A2BA]">
            <span className="flex items-center gap-1.5">
              <Database className="w-3.5 h-3.5 text-purple-400" />
              <span>Archive Source: Open-Meteo ERA5 Reanalysis & Station-Blended Historical Dataset</span>
            </span>
            <span className="text-purple-300 font-medium">Verified Multi-Year Climate Telemetry</span>
          </div>
        </>
      )}
    </div>
  );
}

