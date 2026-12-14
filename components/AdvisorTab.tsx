'use client';

import React, { useState } from 'react';
import { WeatherBundle } from '@/lib/weatherApi';
import {
  Sparkles,
  Wind,
  Shirt,
  Car,
  Sun,
  ShieldAlert,
  CheckCircle2,
  MessageSquare,
  Send,
  Bike,
  Sprout,
  Clock,
} from 'lucide-react';

interface AdvisorTabProps {
  weather: WeatherBundle;
  unit: 'C' | 'F';
}

function getAqiStatus(aqi: number): { label: string; isGood: boolean; advice: string } {
  if (aqi <= 50) {
    return {
      label: 'Good Air Quality',
      isGood: true,
      advice: 'Clean ambient air. Optimal for outdoor running, cycling, and open-window ventilation.',
    };
  }
  if (aqi <= 100) {
    return {
      label: 'Moderate Air Quality',
      isGood: false,
      advice: 'Acceptable air quality. Sensitive individuals should pace prolonged outdoor exertion.',
    };
  }
  return {
    label: 'Poor / Unhealthy Air',
    isGood: false,
    advice: 'High particulate concentration. Wear an N95 mask outdoors and limit heavy exercise.',
  };
}

export default function AdvisorTab({ weather, unit }: AdvisorTabProps) {
  const [question, setQuestion] = useState('');
  const [aiAnswer, setAiAnswer] = useState<string>(
    'Ask me anything about your plans today or tomorrow — for example: "Can I go for a bike ride at 5 PM?" or "When is the best time to dry clothes?"'
  );

  const formatTemp = (c: number) =>
    unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32);

  const aqiInfo = getAqiStatus(weather.aqi.usAqi);

  // Build next 24 hours telemetry lookup for real-data Q&A and best time windows
  const nowHour = new Date().getHours();
  const next24Slots = weather.hourly.time.slice(nowHour, nowHour + 24).map((t, idx) => {
    const realIndex = nowHour + idx;
    const d = new Date(t);
    return {
      dateObj: d,
      hour24: d.getHours(),
      label: d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' }),
      tempC: weather.hourly.temp.at(realIndex) ?? weather.current.temp,
      rainProb: weather.hourly.precipProb.at(realIndex) ?? 0,
      rainMm: weather.hourly.rain.at(realIndex) ?? 0,
      windKmh: weather.hourly.windSpeed.at(realIndex) ?? weather.current.windSpeed,
      uv: weather.hourly.uvIndex.at(realIndex) ?? 0,
    };
  });

  // Find Best Window for Walking / Running / Cycling
  const daytimeOutdoorSlots = next24Slots.filter((s) => s.hour24 >= 5 && s.hour24 <= 20);
  const bestActivitySlot =
    [...daytimeOutdoorSlots].sort((a, b) => {
      const scoreA = a.rainProb * 1.5 + Math.abs(a.tempC - 24) * 2 + a.uv * 2;
      const scoreB = b.rainProb * 1.5 + Math.abs(b.tempC - 24) * 2 + b.uv * 2;
      return scoreA - scoreB;
    }).at(0) ?? next24Slots.at(0);

  // Natural-Language Weather Assistant Engine (strictly driven by actual forecast arrays)
  const answerWeatherQuestion = (rawQ: string) => {
    const q = rawQ.trim();
    if (!q) return;
    setQuestion(q);
    const lower = q.toLowerCase();

    // Parse target hour if user mentions e.g. "5 pm" or "7 am"
    let targetSlot = next24Slots.at(0);
    const timeMatch = lower.match(/(\d{1,2})\s*(am|pm)/);
    if (timeMatch) {
      let hr = parseInt(timeMatch[1], 10);
      const meridiem = timeMatch[2];
      if (meridiem === 'pm' && hr < 12) hr += 12;
      if (meridiem === 'am' && hr === 12) hr = 0;
      const found = next24Slots.find((s) => s.hour24 === hr);
      if (found) targetSlot = found;
    }

    if (lower.includes('garden') || lower.includes('plant') || lower.includes('water') || lower.includes('farm')) {
      const rainNext24 = weather.daily.precipSum.at(0) ?? 0;
      const probNext24 = weather.daily.precipProbMax.at(0) ?? 0;
      if (rainNext24 >= 3 || probNext24 >= 60) {
        setAiAnswer(
          `Hold off on heavy watering today. Forecast models indicate a ${probNext24}% chance of rain (${rainNext24.toFixed(
            1
          )} mm expected), which should naturally hydrate outdoor soil. Note: Short-range convective showers can vary locally.`
        );
      } else {
        setAiAnswer(
          `Good day to water your garden in the early morning or after sunset. Rain probability is low (${probNext24}%, ${rainNext24.toFixed(
            1
          )} mm) with ${weather.current.humidity}% ambient humidity.`
        );
      }
      return;
    }

    if (lower.includes('cloth') || lower.includes('wear') || lower.includes('outfit')) {
      const high = weather.daily.maxTemp.at(0) ?? weather.current.temp;
      const prob = weather.daily.precipProbMax.at(0) ?? 0;
      setAiAnswer(
        `Wear light, breathable fabrics today (forecast high ${formatTemp(high)}°${unit}, humidity ${
          weather.current.humidity
        }%). ${
          prob >= 40
            ? `Carry a compact umbrella or water-resistant layer due to a ${prob}% chance of rain.`
            : 'No heavy rain layers are needed based on current short-range guidance.'
        }`
      );
      return;
    }

    if (targetSlot) {
      const windDesc =
        targetSlot.windKmh >= 30 ? 'strong' : targetSlot.windKmh >= 15 ? 'moderate' : 'light';
      const rainNote =
        targetSlot.rainProb >= 50 || targetSlot.rainMm >= 0.4
          ? `there is a ${targetSlot.rainProb}% chance of rain (${targetSlot.rainMm.toFixed(1)} mm/h) — carry a raincoat or keep an indoor backup.`
          : targetSlot.rainProb >= 25
          ? `there is a slight ${targetSlot.rainProb}% chance of passing drizzle, though models lean mostly dry.`
          : `rain probability is low (${targetSlot.rainProb}%).`;

      setAiAnswer(
        `Around ${targetSlot.label}, temperature is projected near ${formatTemp(targetSlot.tempC)}°${unit}. ` +
          `Wind speed is ${windDesc} (${Math.round(targetSlot.windKmh)} km/h), and ${rainNote} ` +
          `(Forecast guidance carries normal hour-by-hour uncertainty.)`
      );
    }
  };

  // 1. Cloth-Drying Score Calculation (0 - 100)
  const isRaining = weather.current.rain > 0 || (weather.daily.precipProbMax.at(0) ?? 0) >= 60;
  let dryingScore = 85;
  if (isRaining) {
    dryingScore = 10;
  } else {
    dryingScore = Math.min(
      98,
      Math.max(
        20,
        Math.round(
          weather.current.temp * 1.8 +
            weather.current.windSpeed * 0.9 -
            weather.current.humidity * 0.45 +
            25
        )
      )
    );
  }

  const dryingVerdict =
    dryingScore >= 75
      ? 'Excellent — Clothes dry outdoors in ~1.5 to 2 hours.'
      : dryingScore >= 45
      ? 'Moderate — Dries in ~3 to 4 hours; bring inside before evening.'
      : 'Poor / Rain Risk — Dry clothes indoors under airflow.';

  // 2. Road & Commute Safety Calculation (0 - 100)
  let commuteScore = 95;
  if (weather.current.rain > 2) commuteScore -= 30;
  else if (weather.current.rain > 0) commuteScore -= 15;
  if (weather.current.visibility < 4) commuteScore -= 30;
  else if (weather.current.visibility < 8) commuteScore -= 10;
  if (weather.current.windGusts > 45) commuteScore -= 20;
  commuteScore = Math.max(15, commuteScore);

  const commuteVerdict =
    commuteScore >= 80
      ? 'Clear Roads — High visibility and dry traction for bikes and cars.'
      : commuteScore >= 55
      ? 'Caution Advised — Wet roads or moderate gusts; increase braking gap.'
      : 'Hazardous Commute — Heavy rain or low visibility; avoid unnecessary travel.';

  // 3. Time-Consistent UV & Golden Hour Window
  const uv = weather.current.uvIndex;
  const uvVerdict =
    uv >= 8
      ? 'Very High UV — Apply SPF 50+ sunscreen and wear UV sunglasses.'
      : uv >= 4
      ? 'Moderate UV — Sun protection recommended during midday hours.'
      : 'Low UV — Minimal sunburn risk right now.';

  const now = new Date();
  const todaySunset = weather.daily.sunset.at(0) ? new Date(weather.daily.sunset.at(0)!) : null;
  const tomorrowSunset = weather.daily.sunset.at(1) ? new Date(weather.daily.sunset.at(1)!) : null;

  let goldenWindowText = '--:--';
  if (todaySunset && now < todaySunset) {
    const gStart = new Date(todaySunset.getTime() - 60 * 60 * 1000).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const gEnd = todaySunset.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    goldenWindowText = `Today: ${gStart} – ${gEnd}`;
  } else if (tomorrowSunset) {
    const gStart = new Date(tomorrowSunset.getTime() - 60 * 60 * 1000).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
    });
    const gEnd = tomorrowSunset.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
    goldenWindowText = `Ended today • Next: Tomorrow ${gStart} – ${gEnd}`;
  }

  const quickPrompts = Array.of(
    'Can I go for a bike ride at 5 PM?',
    'What clothes should I wear today?',
    'Should I water my garden today?'
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="p-6 rounded-2xl bg-[#111C2D] border border-[#20D6B5]/30">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#080F1D] border border-white/10 text-[#20D6B5] text-xs font-semibold mb-2">
          <Sparkles className="w-3.5 h-3.5" />
          <span>PERSONAL WEATHER INTELLIGENCE & AI ADVISOR</span>
        </div>
        <h2 className="text-xl sm:text-2xl font-bold text-[#F5F8FF]">
          Smart Daily Planning & Environmental Guidance • {weather.locationName}
        </h2>
        <p className="text-xs text-[#91A2BA] mt-1">
          Telemetry-backed recommendations for fitness, commuting, laundry, agriculture, and air health
        </p>
      </div>

      {/* Natural-Language AI Weather Assistant */}
      <div className="p-6 rounded-2xl bg-[#111C2D] border border-[#00B8E8]/35 space-y-4">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00B8E8]">
          <MessageSquare className="w-4 h-4" />
          <span>Ask Atmos Pro Weather Assistant</span>
        </div>
                <div className="p-4 rounded-xl bg-[#080F1D] border border-white/10 text-sm text-[#F5F8FF] leading-relaxed">
          {aiAnswer}
        </div>

        <div className="flex flex-wrap gap-2">
          {quickPrompts.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => answerWeatherQuestion(prompt)}
              className="px-3 py-1.5 rounded-xl bg-[#080F1D] hover:bg-[#00B8E8]/15 border border-white/10 text-xs text-[#00B8E8] transition cursor-pointer"
            >
              {prompt}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            answerWeatherQuestion(question);
          }}
          className="flex gap-2.5"
        >
          <input
            type="text"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask a question (e.g., Can I go for a walk at 7 AM?)"
            className="flex-1 bg-[#080F1D] border border-white/10 focus:border-[#00B8E8] rounded-xl px-4 py-2.5 text-sm text-[#F5F8FF] placeholder:text-[#91A2BA] outline-none"
          />
          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-[#00B8E8] hover:bg-[#00B8E8]/90 text-[#080F1D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Ask</span>
          </button>
        </form>
      </div>

      {/* Best Time Windows + Air Quality Card */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 space-y-4">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#20D6B5]">
            <Clock className="w-4 h-4" />
            <span>Optimal Activity Windows</span>
          </div>

          <div className="p-4 rounded-xl bg-[#080F1D] border border-white/5 flex items-start gap-3">
            <Bike className="w-5 h-5 text-[#00B8E8] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-[#F5F8FF]">Best Time for Running / Cycling</p>
              <p className="text-xs text-[#20D6B5] font-medium mt-0.5">
                {bestActivitySlot
                  ? `${bestActivitySlot.label} (${formatTemp(bestActivitySlot.tempC)}°${unit}, ${bestActivitySlot.rainProb}% rain)`
                  : 'Early Morning'}
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-[#080F1D] border border-white/5 flex items-start gap-3">
            <Sprout className="w-5 h-5 text-[#20D6B5] shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-[#F5F8FF]">Gardening & Agriculture</p>
              <p className="text-xs text-[#91A2BA] mt-0.5">
                {(weather.daily.precipProbMax.at(0) ?? 0) >= 55
                  ? 'Natural rainfall expected — skip manual irrigation today.'
                  : 'Low rain risk — ideal for morning watering and outdoor crop care.'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#20D6B5] mb-2">
              <Wind className="w-4 h-4" />
              <span>Air Quality Health Guidance</span>
            </div>
            <div className="flex items-baseline gap-3">
              <span className={`text-5xl font-extrabold ${aqiInfo.isGood ? 'text-[#20D6B5]' : 'text-amber-400'}`}>
                {weather.aqi.usAqi}
              </span>
              <span className={`text-sm font-bold ${aqiInfo.isGood ? 'text-[#20D6B5]' : 'text-amber-400'}`}>
                {aqiInfo.label}
              </span>
            </div>
            <p className="text-xs text-[#91A2BA] mt-2 leading-relaxed">{aqiInfo.advice}</p>
          </div>

          <div className="grid grid-cols-2 gap-3 mt-4 pt-4 border-t border-white/10 text-xs">
            <div className="p-3 rounded-xl bg-[#080F1D]">
              <span className="text-[#91A2BA]">Fine Particulates (PM2.5)</span>
              <p className="text-base font-bold text-[#F5F8FF] mt-0.5">{weather.aqi.pm25.toFixed(1)} µg/m³</p>
            </div>
            <div className="p-3 rounded-xl bg-[#080F1D]">
              <span className="text-[#91A2BA]">Coarse Dust (PM10)</span>
              <p className="text-base font-bold text-[#F5F8FF] mt-0.5">{weather.aqi.pm10.toFixed(1)} µg/m³</p>
            </div>
          </div>
        </div>
      </div>

      {/* 3 Smart Lifestyle Index Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#20D6B5]">
                <Shirt className="w-4 h-4" />
                <span>Clothes-Drying Score</span>
              </span>
              <span className="text-lg font-extrabold text-[#20D6B5]">{dryingScore}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#080F1D] overflow-hidden mb-4">
              <div className="h-full bg-[#20D6B5] rounded-full" style={{ width: `${dryingScore}%` }} />
            </div>
            <p className="text-sm text-[#F5F8FF] leading-relaxed">{dryingVerdict}</p>
          </div>
          <p className="text-xs text-[#91A2BA] mt-4 pt-3 border-t border-white/10">
            Humidity: {weather.current.humidity}% • Wind: {Math.round(weather.current.windSpeed)} km/h
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#00B8E8]">
                <Car className="w-4 h-4" />
                <span>Driving Safety Score</span>
              </span>
              <span className="text-lg font-extrabold text-[#00B8E8]">{commuteScore}%</span>
            </div>
            <div className="w-full h-2 rounded-full bg-[#080F1D] overflow-hidden mb-4">
              <div className="h-full bg-[#00B8E8] rounded-full" style={{ width: `${commuteScore}%` }} />
            </div>
            <p className="text-sm text-[#F5F8FF] leading-relaxed">{commuteVerdict}</p>
          </div>
          <p className="text-xs text-[#91A2BA] mt-4 pt-3 border-t border-white/10">
            Visibility: {weather.current.visibility.toFixed(1)} km • Gusts: {Math.round(weather.current.windGusts)} km/h
          </p>
        </div>

        <div className="p-6 rounded-2xl bg-[#111C2D] border border-amber-400/25 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <Sun className="w-4 h-4 text-amber-400" />
                <span>UV & Golden Hour</span>
              </span>
              {uv >= 8 ? (
                <ShieldAlert className="w-5 h-5 text-amber-400" />
              ) : (
                <CheckCircle2 className="w-5 h-5 text-[#20D6B5]" />
              )}
            </div>
            <p className="text-sm text-[#F5F8FF] leading-relaxed mb-3">{uvVerdict}</p>
            <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/25 text-xs text-amber-200">
              📸 <strong>Golden Hour:</strong> {goldenWindowText}
            </div>
          </div>
          <p className="text-xs text-[#91A2BA] mt-4 pt-3 border-t border-white/10">
            Current UV Index: {weather.current.uvIndex.toFixed(1)} / 11+
          </p>
        </div>
      </div>
    </div>
  );
}


