'use client';

import React, { useEffect, useRef } from 'react';
import { WeatherBundle } from '@/lib/weatherApi';
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import {
  Wind,
  Compass,
  Gauge,
  Navigation,
  AlertTriangle,
  Waves,
  ThermometerSnowflake,
} from 'lucide-react';

interface WindTabProps {
  weather: WeatherBundle;
  unit: 'C' | 'F';
}

function getCardinalDirection(deg: number): string {
  const dirs = Array.of(
    'N',
    'NNE',
    'NE',
    'ENE',
    'E',
    'ESE',
    'SE',
    'SSE',
    'S',
    'SSW',
    'SW',
    'WSW',
    'W',
    'WNW',
    'NW',
    'NNW'
  );
  const idx = Math.round(deg / 22.5) % 16;
  return dirs.at(idx) ?? 'N';
}

function getWindArrow(deg: number): string {
  const arrows = Array.of('↓', '↙', '←', '↖', '↑', '↗', '→', '↘');
  const idx = Math.round(deg / 45) % 8;
  return arrows.at(idx) ?? '↑';
}

function getWindScale(kmh: number): { label: string; isWarning: boolean } {
  if (kmh < 12) return { label: 'Light Breeze', isWarning: false };
  if (kmh < 29) return { label: 'Moderate Wind', isWarning: false };
  if (kmh < 45) return { label: 'Strong Gusty Wind', isWarning: true };
  return { label: 'Gale / Storm Force Warning', isWarning: true };
}

function calculateWindChill(tempC: number, windKmh: number): number {
  if (tempC > 15 || windKmh < 5) return tempC;
  const v016 = Math.pow(windKmh, 0.16);
  return 13.12 + 0.6215 * tempC - 11.37 * v016 + 0.3965 * tempC * v016;
}

export default function WindTab({ weather, unit }: WindTabProps) {
  const flowCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const formatSpeed = (kmh: number) =>
    unit === 'C' ? Math.round(kmh) : Math.round(kmh * 0.621371);
  const formatTemp = (c: number) =>
    unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32);

  const speedUnit = unit === 'C' ? 'km/h' : 'mph';
  const cardinal = getCardinalDirection(weather.current.windDirection);
  const scale = getWindScale(weather.current.windSpeed);
  const windChillC = calculateWindChill(weather.current.temp, weather.current.windSpeed);

  // Animated Wind-Flow Streamline Canvas
  useEffect(() => {
    const canvas = flowCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId: number;
    const w = (canvas.width = canvas.offsetWidth || 600);
    const h = (canvas.height = 220);

    // Convert meteorological wind direction (coming FROM deg) to flow vector (going TO deg + 180)
    const flowRad = ((weather.current.windDirection + 180) * Math.PI) / 180;
    const speedFactor = Math.max(1.2, Math.min(6, weather.current.windSpeed / 6));
    const vx = Math.sin(flowRad) * speedFactor;
    const vy = -Math.cos(flowRad) * speedFactor;

    const streamlines = Array.from({ length: 55 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      age: Math.random() * 60,
    }));

    const draw = () => {
      ctx.fillStyle = 'rgba(8, 15, 29, 0.22)';
      ctx.fillRect(0, 0, w, h);

      for (const s of streamlines) {
        const prevX = s.x;
        const prevY = s.y;
        s.x += vx;
        s.y += vy;
        s.age += 1;

        ctx.beginPath();
        ctx.strokeStyle =
          weather.current.windGusts >= 40 ? 'rgba(251, 191, 36, 0.65)' : 'rgba(0, 184, 232, 0.65)';
        ctx.lineWidth = 1.6;
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(s.x, s.y);
        ctx.stroke();

        if (s.x < 0 || s.x > w || s.y < 0 || s.y > h || s.age > 75) {
          s.x = Math.random() * w;
          s.y = Math.random() * h;
          s.age = 0;
        }
      }

      animId = requestAnimationFrame(draw);
    };

    draw();
    return () => cancelAnimationFrame(animId);
  }, [weather.current.windDirection, weather.current.windSpeed, weather.current.windGusts]);

  const nowHour = new Date().getHours();
  const next18Hourly = weather.hourly.time.slice(nowHour, nowHour + 18).map((t, idx) => {
    const realIndex = nowHour + idx;
    const dateObj = new Date(t);
    const dir = weather.hourly.windDirection.at(realIndex) ?? weather.current.windDirection;
    return {
      time: dateObj.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' }),
      shortHour: dateObj.toLocaleTimeString('en-US', { hour: 'numeric' }),
      speed: formatSpeed(weather.hourly.windSpeed.at(realIndex) ?? weather.current.windSpeed),
      gusts: formatSpeed(weather.hourly.windGusts.at(realIndex) ?? weather.current.windGusts),
      pressure: Math.round(weather.hourly.pressure.at(realIndex) ?? weather.current.pressure),
      temp: formatTemp(weather.hourly.temp.at(realIndex) ?? weather.current.temp),
      dirDeg: dir,
      arrow: getWindArrow(dir),
    };
  });

  const hasWindWarning =
    weather.current.windGusts >= 40 ||
    weather.current.pressureTrend === 'Falling' ||
    weather.current.pressure < 1006;

  return (
    <div className="space-y-6">
      {/* Storm / Strong-Wind / Pressure Drop Alert Banner */}
      {hasWindWarning && (
        <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-400/35 flex items-start gap-3 text-amber-200 text-sm">
          <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-amber-300">Atmospheric Wind & Pressure Alert</p>
            <p className="text-xs text-amber-100/90 mt-0.5">
              {weather.current.windGusts >= 40
                ? `Strong wind gusts reaching ${formatSpeed(weather.current.windGusts)} ${speedUnit}. Secure loose outdoor items.`
                : `Barometric pressure is ${weather.current.pressureTrend.toLowerCase()} (${Math.round(weather.current.pressure)} hPa) — approaching weather front possible.`}
            </p>
          </div>
        </div>
      )}

      {/* Top Row: Live Rotating Compass + Animated Wind-Flow Streamline Map */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Rotating Compass Card (Preserved & Refined) */}
        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-col items-center justify-center text-center">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00B8E8] mb-5">
            <Compass className="w-4 h-4" />
            <span>Live Wind Vector Compass</span>
          </div>

          <div className="relative w-44 h-44 rounded-full border-2 border-white/15 bg-[#080F1D] flex items-center justify-center">
            <span className="absolute top-2 text-xs font-bold text-amber-400">N</span>
            <span className="absolute bottom-2 text-xs font-semibold text-[#91A2BA]">S</span>
            <span className="absolute left-3 text-xs font-semibold text-[#91A2BA]">W</span>
            <span className="absolute right-3 text-xs font-semibold text-[#91A2BA]">E</span>

            <div
              className="transition-transform duration-700 ease-out flex items-center justify-center"
              style={{ transform: `rotate(${weather.current.windDirection}deg)` }}
            >
              <Navigation className="w-14 h-14 text-[#00B8E8] fill-[#00B8E8]/25" />
            </div>

            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-3 h-3 rounded-full bg-[#F5F8FF]" />
            </div>
          </div>

          <p className="text-2xl font-bold text-[#F5F8FF] mt-5">
            {weather.current.windDirection}° ({cardinal})
          </p>
          <p className={`text-xs font-semibold mt-1 ${scale.isWarning ? 'text-amber-400' : 'text-[#20D6B5]'}`}>
            {scale.label}
          </p>
        </div>

        {/* Animated Wind-Flow Vector Field + Core Wind Telemetry */}
        <div className="lg:col-span-2 p-6 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-col justify-between space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-[#F5F8FF] flex items-center gap-2">
                <Wind className="w-4 h-4 text-[#00B8E8]" />
                <span>Live Animated Wind-Flow Field • {weather.locationName}</span>
              </h3>
              <p className="text-xs text-[#91A2BA]">
                Real-time particle trajectory aligned to {weather.current.windDirection}° ({cardinal}) flow vector
              </p>
            </div>
            <span className="px-3 py-1 rounded-full bg-[#080F1D] border border-white/10 text-xs font-semibold text-[#20D6B5]">
              {formatSpeed(weather.current.windSpeed)} {speedUnit}
            </span>
          </div>

          <canvas
            ref={flowCanvasRef}
            className="w-full h-52 rounded-xl bg-[#080F1D] border border-white/10"
          />

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="p-3 rounded-xl bg-[#080F1D] border border-white/5">
              <span className="text-[#91A2BA]">Sustained Wind</span>
              <p className="text-base font-bold text-[#00B8E8] mt-1">
                {formatSpeed(weather.current.windSpeed)} {speedUnit}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#080F1D] border border-white/5">
              <span className="text-[#91A2BA]">Peak Gusts</span>
              <p className="text-base font-bold text-amber-400 mt-1">
                {formatSpeed(weather.current.windGusts)} {speedUnit}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#080F1D] border border-white/5">
              <span className="text-[#91A2BA] flex items-center gap-1">
                <ThermometerSnowflake className="w-3.5 h-3.5 text-[#00B8E8]" /> Wind Chill
              </span>
              <p className="text-base font-bold text-[#F5F8FF] mt-1">
                                {formatTemp(windChillC)}°{unit}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-[#080F1D] border border-white/5">
              <span className="text-[#91A2BA] flex items-center gap-1">
                <Waves className="w-3.5 h-3.5 text-[#20D6B5]" /> Coastal Breeze
              </span>
              <p className="text-base font-bold text-[#20D6B5] mt-1">
                {weather.current.windSpeed >= 25 ? 'Choppy Sea' : 'Calm / Moderate'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Dual Chart Row: Sustained Wind vs. Gusts + Atmospheric Pressure Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10">
          <div className="mb-5">
            <h3 className="text-base font-bold text-[#F5F8FF]">
              Sustained Wind & Gust Prediction ({speedUnit})
            </h3>
            <p className="text-xs text-[#91A2BA]">Cyan: Sustained speed • Amber: Peak gusts</p>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={next18Hourly} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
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
                <Line
                  type="monotone"
                  dataKey="speed"
                  name={`Wind (${speedUnit})`}
                  stroke="#00B8E8"
                  strokeWidth={2.5}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="gusts"
                  name={`Gusts (${speedUnit})`}
                  stroke="#fbbf24"
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10">
          <div className="flex items-center justify-between mb-5">
            <div>
              <h3 className="text-base font-bold text-[#F5F8FF] flex items-center gap-2">
                <Gauge className="w-4 h-4 text-[#20D6B5]" />
                <span>Barometric Pressure Trend (hPa)</span>
              </h3>
              <p className="text-xs text-[#91A2BA]">
                Rapid drops indicate incoming low-pressure weather fronts
              </p>
            </div>
            <span className="text-xs font-semibold text-[#20D6B5]">
              {Math.round(weather.current.pressure)} hPa ({weather.current.pressureTrend})
            </span>
          </div>

          <div className="h-60 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={next18Hourly} margin={{ top: 10, right: 10, left: -15, bottom: 0 }}>
                <defs>
                  <linearGradient id="pressGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#20D6B5" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#20D6B5" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
                <XAxis dataKey="time" stroke="#91A2BA" fontSize={11} tickLine={false} />
                <YAxis domain={['auto', 'auto']} stroke="#91A2BA" fontSize={11} tickLine={false} />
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
                  dataKey="pressure"
                  name="Pressure (hPa)"
                  stroke="#20D6B5"
                  strokeWidth={2.5}
                  fillOpacity={1}
                  fill="url(#pressGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Color-Coded Hourly Wind Matrix Table */}
      <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10">
        <div className="mb-4">
          <h3 className="text-base font-bold text-[#F5F8FF]">Hourly Wind & Gust Forecast Matrix</h3>
          <p className="text-xs text-[#91A2BA]">
            Scroll horizontally to inspect hourly speeds, gusts, vector arrows, and temperature
          </p>
        </div>

        <div className="overflow-x-auto pb-2">
          <div className="min-w-[640px] space-y-2 text-xs">
            <div className="grid grid-cols-13 gap-1.5 items-center text-center">
              <span className="text-left font-semibold text-[#91A2BA]">Hour</span>
              {next18Hourly.slice(0, 12).map((h, i) => (
                <div key={i} className="py-1.5 rounded bg-[#080F1D] text-[#91A2BA] font-medium">
                  {h.shortHour}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-13 gap-1.5 items-center text-center font-bold">
              <span className="text-left font-semibold text-[#91A2BA]">Wind</span>
              {next18Hourly.slice(0, 12).map((h, i) => (
                <div
                  key={i}
                  className={`py-1.5 rounded ${
                    h.speed >= 30
                      ? 'bg-amber-500/25 text-amber-300'
                      : h.speed >= 18
                      ? 'bg-[#00B8E8]/20 text-[#00B8E8]'
                      : 'bg-[#20D6B5]/15 text-[#20D6B5]'
                  }`}
                >
                  {h.speed}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-13 gap-1.5 items-center text-center font-bold">
              <span className="text-left font-semibold text-[#91A2BA]">Gusts</span>
              {next18Hourly.slice(0, 12).map((h, i) => (
                <div
                  key={i}
                  className={`py-1.5 rounded ${
                    h.gusts >= 40 ? 'bg-amber-500/30 text-amber-300' : 'bg-[#080F1D] text-[#F5F8FF]'
                  }`}
                >
                  {h.gusts}
                </div>
              ))}
            </div>

            <div className="grid grid-cols-13 gap-1.5 items-center text-center">
              <span className="text-left font-semibold text-[#91A2BA]">Dir</span>
              {next18Hourly.slice(0, 12).map((h, i) => (
                <div key={i} className="py-1.5 rounded bg-[#080F1D] text-[#00B8E8] font-bold">
                  {h.arrow}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

