'use client';

import React from 'react';
import { WeatherBundle } from '@/lib/weatherApi';
import { X, AlertTriangle, ShieldCheck, CheckCircle2, Scale, Bell } from 'lucide-react';

interface LegalAndAlertsModalProps {
  mode: 'alerts' | 'legal' | null;
  onClose: () => void;
  weather: WeatherBundle | null;
  unit: 'C' | 'F';
}

export default function LegalAndAlertsModal({
  mode,
  onClose,
  weather,
  unit,
}: LegalAndAlertsModalProps) {
  if (!mode) return null;

  const alerts: { title: string; level: 'Warning' | 'Advisory'; detail: string }[] = [];

  if (weather) {
    const maxRain = Math.max(...weather.hourly.rain.slice(0, 12));
    if (maxRain >= 4 || weather.current.rain >= 2) {
      alerts.push({
        title: 'Heavy Rainfall & Runoff Advisory',
        level: 'Warning',
        detail: `Rainfall intensity up to ${Math.max(maxRain, weather.current.rain).toFixed(
          1
        )} mm/h projected in the next 12 hours. Watch for wet roads and localized waterlogging.`,
      });
    }
    if (weather.current.windGusts >= 38) {
      const gustVal =
        unit === 'C'
          ? `${Math.round(weather.current.windGusts)} km/h`
          : `${Math.round(weather.current.windGusts * 0.621371)} mph`;
      alerts.push({
        title: 'Strong Wind Gust Advisory',
        level: 'Warning',
        detail: `Peak gusts reaching ${gustVal} detected in ${weather.locationName}. Exercise caution on two-wheelers.`,
      });
    }
    if (weather.current.uvIndex >= 8) {
      alerts.push({
        title: 'High UV Radiation Alert',
        level: 'Advisory',
        detail: `UV index is ${weather.current.uvIndex.toFixed(
          1
        )}. Use SPF 50+ sunscreen and UV-blocking eyewear during direct sunlight.`,
      });
    }
    if (weather.current.pressureTrend === 'Falling') {
      alerts.push({
        title: 'Barometric Pressure Drop Notice',
        level: 'Advisory',
        detail: `Surface pressure is falling (${Math.round(
          weather.current.pressure
        )} hPa), indicating unsettled atmospheric conditions ahead.`,
      });
    }
    if (weather.aqi.usAqi > 100) {
      alerts.push({
        title: 'Air Quality Health Advisory',
        level: 'Warning',
        detail: `US AQI is elevated at ${weather.aqi.usAqi}. Reduce prolonged outdoor exertion.`,
      });
    }
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-xl bg-[#111C2D] border border-white/15 rounded-2xl shadow-2xl overflow-hidden text-[#F5F8FF]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div
              className={`p-2 rounded-xl ${
                mode === 'alerts'
                  ? 'bg-amber-500/15 text-amber-400'
                  : 'bg-[#00B8E8]/15 text-[#00B8E8]'
              }`}
            >
              {mode === 'alerts' ? <Bell className="w-5 h-5" /> : <Scale className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold">
                {mode === 'alerts'
                  ? `Active Weather Alerts Centre • ${weather?.locationName ?? ''}`
                  : 'Privacy Policy & Terms of Service'}
              </h3>
              <p className="text-xs text-[#91A2BA]">
                {mode === 'alerts'
                  ? 'Real-time threshold monitoring for rain, wind, UV, pressure & AQI'
                  : 'Atmos Pro Data Governance & Meteorological Attribution'}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            aria-label="Close modal"
            className="p-2 rounded-xl text-[#91A2BA] hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-6 max-h-[70vh] overflow-y-auto space-y-4 text-xs sm:text-sm">
          {mode === 'alerts' ? (
            alerts.length === 0 ? (
              <div className="p-6 rounded-2xl bg-[#080F1D] border border-[#20D6B5]/30 text-center space-y-2">
                <CheckCircle2 className="w-8 h-8 text-[#20D6B5] mx-auto" />
                <p className="font-bold text-[#F5F8FF] text-base">
                  All Clear — No Active Severe Warnings
                </p>
                <p className="text-xs text-[#91A2BA]">
                  Wind, rainfall rate, UV radiation, barometric pressure, and AQI are within normal thresholds for{' '}
                  {weather?.locationName}.
                </p>
              </div>
            ) : (
              alerts.map((al, i) => (
                <div
                  key={i}
                  className="p-4 rounded-2xl bg-[#080F1D] border border-amber-400/35 flex items-start gap-3"
                >
                  <AlertTriangle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-amber-300">{al.title}</span>
                      <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold uppercase">
                        {al.level}
                      </span>
                    </div>
                    <p className="text-xs text-[#91A2BA] mt-1 leading-relaxed">{al.detail}</p>
                  </div>
                </div>
              ))
            )
          ) : (
            <div className="space-y-4 text-xs text-[#91A2BA] leading-relaxed">
              <div className="p-4 rounded-xl bg-[#080F1D] border border-white/10">
                <h4 className="font-bold text-[#F5F8FF] text-sm mb-1 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#20D6B5]" />
                  <span>1. Privacy & Location Data Protection</span>
                </h4>
                <p>
                  Atmos Pro uses your browser GPS coordinates solely to fetch hyper-local weather telemetry and radar tiles. Your coordinates are never sold or shared with advertisers. Saved cities and trip plans are encrypted and isolated per account via Supabase Row-Level Security (RLS).
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#080F1D] border border-white/10">
                <h4 className="font-bold text-[#F5F8FF] text-sm mb-1">
                  2. Meteorological Data Sources & Forecast Disclaimer
                </h4>
                <p>
                  Live observations, 14-day forecasts, air quality indices, and historical ERA5 reanalysis archives are sourced from Open-Meteo Meteorological APIs. Live precipitation radar and satellite infrared imagery are sourced from RainViewer. Forecasts represent numerical weather model guidance and carry inherent atmospheric uncertainty.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#00B8E8] text-[#080F1D] text-xs font-bold cursor-pointer"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
