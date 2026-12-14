'use client';

import React from 'react';
import dynamic from 'next/dynamic';
import { WeatherBundle } from '@/lib/weatherApi';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from 'recharts';
import { CloudRain, Clock, Droplets, Umbrella } from 'lucide-react';

const DopplerMap = dynamic(() => import('./DopplerMap'), {
  ssr: false,
  loading: () => (
    <div className="h-96 rounded-2xl bg-black/30 border border-white/10 flex items-center justify-center text-xs text-sky-300 animate-pulse">
      Loading Live Doppler Satellite Tiles...
    </div>
  ),
});

interface RainTabProps {
  weather: WeatherBundle;
}

export default function RainTab({ weather }: RainTabProps) {
  const nowHour = new Date().getHours();
  const next18Hours = weather.hourly.time.slice(nowHour, nowHour + 18).map((t, idx) => {
    const realIndex = nowHour + idx;
    const dateObj = new Date(t);
    return {
      time: dateObj.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      rainMm: Number((weather.hourly.rain[realIndex] ?? 0).toFixed(2)),
      prob: weather.hourly.precipProb[realIndex] ?? 0,
      hoursFromNow: idx,
    };
  });

  const isRainingNow = weather.current.rain > 0 || weather.current.precipitation > 0;
  const firstRainSlot = next18Hours.find((slot) => slot.rainMm > 0.1 || slot.prob >= 50);

  let rainStatusTitle = 'Dry Skies Ahead';
  let rainStatusDetail = 'No measurable rainfall predicted in the next 18 hours.';

  if (isRainingNow) {
    rainStatusTitle = `Raining Now (${weather.current.rain.toFixed(1)} mm/h)`;
    rainStatusDetail = 'Active precipitation detected at your current coordinates.';
  } else if (firstRainSlot) {
    rainStatusTitle =
      firstRainSlot.hoursFromNow === 0
        ? 'Rain Imminent (Within 1 Hour)'
        : `Rain Starts Around ${firstRainSlot.time}`;
    rainStatusDetail = `Expected in ~${firstRainSlot.hoursFromNow} hr(s) • ${firstRainSlot.prob}% chance • ~${firstRainSlot.rainMm} mm/h volume.`;
  }

  const total24hRain = weather.daily.precipSum[0] ?? 0;

  return (
    <div className="space-y-6">
      {/* Top 3 Rain Intelligence Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-3xl bg-gradient-to-br from-sky-500/20 to-blue-600/5 border border-sky-400/25 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-sky-300 text-xs font-semibold uppercase tracking-wider mb-3">
            <Clock className="w-4 h-4" />
            <span>Rain Start Prediction</span>
          </div>
          <h3 className="text-xl font-bold text-white">{rainStatusTitle}</h3>
          <p className="text-xs text-slate-300 mt-2 leading-relaxed">{rainStatusDetail}</p>
        </div>

        <div className="p-6 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-indigo-300 text-xs font-semibold uppercase tracking-wider mb-3">
            <Droplets className="w-4 h-4" />
            <span>24-Hour Total Rainfall</span>
          </div>
          <h3 className="text-3xl font-extrabold text-white">{total24hRain.toFixed(1)} mm</h3>
          <p className="text-xs text-slate-400 mt-2">
            Current rate: <span className="text-white font-semibold">{weather.current.rain.toFixed(1)} mm/h</span>
          </p>
        </div>

        <div className="p-6 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-xl">
          <div className="flex items-center gap-2 text-emerald-300 text-xs font-semibold uppercase tracking-wider mb-3">
            <Umbrella className="w-4 h-4" />
            <span>Umbrella & Gear Verdict</span>
          </div>
          <h3 className="text-xl font-bold text-white">
            {isRainingNow || firstRainSlot ? 'Carry Umbrella / Raincoat' : 'No Umbrella Needed'}
          </h3>
          <p className="text-xs text-slate-400 mt-2">
            Peak probability today: <span className="text-white font-semibold">{weather.daily.precipProbMax[0]}%</span>
          </p>
        </div>
      </div>

      {/* Live Animated Doppler Radar Map */}
      <div className="p-6 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-xl">
                <DopplerMap
          lat={weather.latitude}
          lon={weather.longitude}
          locationName={weather.locationName}
          dailyRainMm={total24hRain}
          weatherCode={weather.current.weatherCode}
        />

      </div>

      {/* Hourly Millimeter Volume Chart */}
      <div className="p-6 sm:p-8 rounded-3xl bg-white/[0.04] border border-white/10 backdrop-blur-xl">
        <div className="mb-6">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <CloudRain className="w-5 h-5 text-sky-400" />
            <span>Hourly Rainfall Volume (mm) & Chance (%)</span>
          </h3>
          <p className="text-xs text-slate-400 mt-0.5">
            Exact millimeter accumulation projected over the next 18 hours
          </p>
        </div>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={next18Hours} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="time" stroke="#94a3b8" fontSize={11} tickLine={false} />
              <YAxis stroke="#94a3b8" fontSize={11} tickLine={false} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#0f172a',
                  borderColor: 'rgba(255,255,255,0.15)',
                  borderRadius: '12px',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="rainMm" name="Rainfall (mm)" fill="#38bdf8" radius={[6, 6, 0, 0]} />
              <Bar dataKey="prob" name="Probability (%)" fill="#6366f1" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}
