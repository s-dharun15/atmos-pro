'use client';

import React, { useState, useEffect } from 'react';
import {
  WeatherBundle,
  CityResult,
  searchCities,
  fetchFullWeather,
  getWeatherInfo,
} from '@/lib/weatherApi';
import { supabase } from '@/lib/supabase';
import {
  Plane,
  Search,
  MapPin,
  Calendar,
  Backpack,
  Plus,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  Navigation,
  Share2,
  Check,
  X,
  Trophy,
  Edit3,
} from 'lucide-react';

interface TripPlannerTabProps {
  currentWeather: WeatherBundle;
  unit: 'C' | 'F';
  userId: string;
  onToast?: (msg: string) => void;
}

interface SavedTrip {
  id: string;
  destination_name: string;
  latitude: number;
  longitude: number;
  travel_date: string;
  notes: string;
}

export default function TripPlannerTab({
  currentWeather,
  unit,
  userId,
  onToast,
}: TripPlannerTabProps) {
  const todayISO = new Date().toISOString().split('T')[0];
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowISO = tomorrowDate.toISOString().split('T')[0];

  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<CityResult[]>([]);
  const [destinations, setDestinations] = useState<WeatherBundle[]>([]);
  const [travelDate, setTravelDate] = useState<string>(tomorrowISO);
  const [returnDate, setReturnDate] = useState<string>(tomorrowISO);
  const [loadingDest, setLoadingDest] = useState(false);

  const [routeAdvice, setRouteAdvice] = useState<string | null>(null);
  const [loadingRoute, setLoadingRoute] = useState(false);

  const [checkedItems, setCheckedItems] = useState<Record<string, boolean>>({});
  const [savedTrips, setSavedTrips] = useState<SavedTrip[]>([]);
  const [editingTripId, setEditingTripId] = useState<string | null>(null);
  const [savingTrip, setSavingTrip] = useState(false);
  const [copiedShare, setCopiedShare] = useState(false);

  const formatTemp = (c: number) =>
    unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32);

  useEffect(() => {
    loadSavedTrips();
  }, [userId]);

  const loadSavedTrips = async () => {
    const { data } = await supabase
      .from('saved_trips')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (data) setSavedTrips(data);
  };

  const handleSearch = async (val: string) => {
    setQuery(val);
    if (val.trim().length < 2) {
      setSuggestions([]);
      return;
    }
    const results = await searchCities(val);
    setSuggestions(results);
  };

  const addDestination = async (city: CityResult) => {
    setSuggestions([]);
    setQuery('');
    if (destinations.length >= 5) {
      if (onToast) onToast('Maximum 5 destinations can be compared at once');
      return;
    }
    const fullName = city.admin1 ? `${city.name}, ${city.admin1}` : `${city.name}, ${city.country}`;
    if (destinations.some((d) => d.locationName === fullName)) return;

    setLoadingDest(true);
    try {
      const data = await fetchFullWeather(city.latitude, city.longitude, fullName);
      const updated = [...destinations, data];
      setDestinations(updated);
      if (updated.length === 1) {
        computeRouteDeparture(data);
      }
    } finally {
      setLoadingDest(false);
    }
  };

  const removeDestination = (name: string) => {
    const filtered = destinations.filter((d) => d.locationName !== name);
    setDestinations(filtered);
    if (filtered.length > 0) {
      computeRouteDeparture(filtered.at(0)!);
    } else {
      setRouteAdvice(null);
    }
  };

  // Real Route Midpoint Departure Time Calculator
  const computeRouteDeparture = async (dest: WeatherBundle) => {
    setLoadingRoute(true);
    try {
      const midLat = (currentWeather.latitude + dest.latitude) / 2;
      const midLon = (currentWeather.longitude + dest.longitude) / 2;
      const midWeather = await fetchFullWeather(midLat, midLon, 'Route Midpoint');

      const candidateHours = Array.of(6, 9, 12, 15, 18);

      let bestHour = 6;
      let lowestRiskScore = 9999;
      let bestRainProb = 0;

      for (const hr of candidateHours) {
        const idx = 24 + hr; // Tomorrow's hour slot
        const originProb = currentWeather.hourly.precipProb.at(idx) ?? 0;
        const midProb = midWeather.hourly.precipProb.at(idx) ?? 0;
        const destProb = dest.hourly.precipProb.at(idx) ?? 0;
        const avgProb = Math.round((originProb + midProb + destProb) / 3);
        const midTemp = midWeather.hourly.temp.at(idx) ?? 28;
        const heatPenalty = midTemp > 33 ? (midTemp - 33) * 4 : 0;
        const risk = avgProb + heatPenalty;

        if (risk < lowestRiskScore) {
          lowestRiskScore = risk;
          bestHour = hr;
          bestRainProb = avgProb;
        }
      }

      const formattedHour =
        bestHour < 12 ? `${bestHour}:00 AM` : bestHour === 12 ? '12:00 PM' : `${bestHour - 12}:00 PM`;

      setRouteAdvice(
        `${currentWeather.locationName} to ${dest.locationName} — Recommended departure: ${formattedHour}. ` +
          `Calculated from origin, route midpoint, and destination hourly forecasts (${bestRainProb}% average route rain risk).`
      );
    } catch {
      setRouteAdvice(null);
    } finally {
      setLoadingRoute(false);
    }
  };

  const primaryDest = destinations.at(0) ?? null;

  // Find date index matching travelDate (0..13)
  const getDayIndex = (bundle: WeatherBundle, iso: string) => {
    const idx = bundle.daily.time.findIndex((d) => d === iso);
    return idx >= 0 ? idx : 1;
  };

  // Best Destination Recommendation among compared cities
  const bestDestination =
    destinations.length > 0
      ? [...destinations].sort((a, b) => {
          const idxA = getDayIndex(a, travelDate);
          const idxB = getDayIndex(b, travelDate);
          const scoreA = (a.daily.precipProbMax.at(idxA) ?? 0) + Math.abs((a.daily.maxTemp.at(idxA) ?? 26) - 25);
          const scoreB = (b.daily.precipProbMax.at(idxB) ?? 0) + Math.abs((b.daily.maxTemp.at(idxB) ?? 26) - 25);
          return scoreA - scoreB;
        }).at(0) ?? null
      : null;

  // Dynamic Packing Checklist based on primary destination forecast
  const getPackingItems = (): string[] => {
    if (!primaryDest) return [];
    const idx = getDayIndex(primaryDest, travelDate);
    const high = primaryDest.daily.maxTemp.at(idx) ?? 28;
    const low = primaryDest.daily.minTemp.at(idx) ?? 20;
    const rainProb = primaryDest.daily.precipProbMax.at(idx) ?? 0;
    const uv = primaryDest.daily.uvMax.at(idx) ?? 5;
    const wind = primaryDest.daily.windMax.at(idx) ?? 15;

    const list: string[] = [];
    if (rainProb >= 35) list.push('Waterproof Umbrella & Compact Raincoat');
    if (low <= 17) list.push('Warm Layered Jacket / Fleece');
    if (high >= 31) list.push('Breathable Cotton Wear & Hydration Bottle');
    if (uv >= 7) list.push('SPF 50+ Sunscreen & UV Sunglasses');
    if (wind >= 28) list.push('Windbreaker / Secure Hat');
    if (list.length === 0) list.push('Light Comfortable Travel Attire & Walking Shoes');
    return list;
  };

  const handleSaveOrUpdateTrip = async () => {
    if (!primaryDest) return;
    setSavingTrip(true);
    const idx = getDayIndex(primaryDest, travelDate);
    const summary =
      `Forecast High ${formatTemp(primaryDest.daily.maxTemp.at(idx) ?? 0)}°${unit} • ` +
      `${primaryDest.daily.precipProbMax.at(idx) ?? 0}% Rain Risk • Return ${returnDate}`;

    if (editingTripId) {
      await supabase
        .from('saved_trips')
        .update({
          destination_name: primaryDest.locationName,
          travel_date: travelDate,
          notes: summary,
        })
        .eq('id', editingTripId);
      setEditingTripId(null);
      if (onToast) onToast('Trip itinerary updated');
    } else {
      await supabase.from('saved_trips').insert({
        user_id: userId,
        destination_name: primaryDest.locationName,
        latitude: primaryDest.latitude,
        longitude: primaryDest.longitude,
        travel_date: travelDate,
        notes: summary,
      });
      if (onToast) onToast('Trip saved to your workspace');
    }

    await loadSavedTrips();
    setSavingTrip(false);
  };

  const handleDeleteTrip = async (id: string) => {
    await supabase.from('saved_trips').delete().eq('id', id);
    setSavedTrips((prev) => prev.filter((t) => t.id !== id));
    if (onToast) onToast('Trip deleted');
  };

  const handleShareTripReport = async () => {
    if (!primaryDest) return;
    const idx = getDayIndex(primaryDest, travelDate);
    const report =
      `✈️ Atmos Pro Trip Weather Report\n` +
      `• Route: ${currentWeather.locationName} → ${primaryDest.locationName}\n` +
      `• Dates: ${travelDate} to ${returnDate}\n` +
      `• Forecast High / Low: ${formatTemp(primaryDest.daily.maxTemp.at(idx) ?? 0)}° / ${formatTemp(primaryDest.daily.minTemp.at(idx) ?? 0)}°${unit}\n` +
      `• Rain Risk: ${primaryDest.daily.precipProbMax.at(idx) ?? 0}% (${(primaryDest.daily.precipSum.at(idx) ?? 0).toFixed(1)} mm)\n` +
      (routeAdvice ? `• Route Timing: ${routeAdvice}` : '');

    await navigator.clipboard.writeText(report);
    setCopiedShare(true);
    if (onToast) onToast('Trip weather report copied');
    setTimeout(() => setCopiedShare(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Header & Multi-Destination Search + Date Range */}
      <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#080F1D] border border-white/10 text-[#00B8E8] text-xs font-semibold mb-2">
              <Plane className="w-3.5 h-3.5" />
              <span>MULTI-DESTINATION & ROUTE INTELLIGENCE</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold text-[#F5F8FF]">
              Compare Up to 5 Destinations & Plan Route Timing
            </h2>
          </div>
                    {/* Travel & Return Date Pickers */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-2 rounded-xl bg-[#080F1D] border border-white/10 text-xs">
              <span className="text-[#91A2BA] block text-[10px] uppercase">Departure</span>
              <input
                type="date"
                min={todayISO}
                value={travelDate}
                onChange={(e) => {
                  setTravelDate(e.target.value);
                  if (e.target.value > returnDate) setReturnDate(e.target.value);
                }}
                className="bg-transparent text-[#F5F8FF] font-semibold outline-none mt-0.5"
              />
            </div>

            <div className="px-3.5 py-2 rounded-xl bg-[#080F1D] border border-white/10 text-xs">
              <span className="text-[#91A2BA] block text-[10px] uppercase">Return</span>
              <input
                type="date"
                min={travelDate}
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="bg-transparent text-[#F5F8FF] font-semibold outline-none mt-0.5"
              />
            </div>
          </div>
        </div>

        {/* Add Destination Search Bar */}
        <div className="relative max-w-2xl">
          <Search className="w-4 h-4 text-[#91A2BA] absolute left-4 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder={`Add destination to compare (${destinations.length}/5 added)...`}
            className="w-full bg-[#080F1D] border border-white/10 focus:border-[#00B8E8] rounded-xl py-3 pl-11 pr-4 text-sm text-[#F5F8FF] placeholder:text-[#91A2BA] outline-none"
          />

          {suggestions.length > 0 && (
            <div className="absolute left-0 right-0 mt-2 bg-[#080F1D] border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-30">
              {suggestions.map((city) => (
                <button
                  key={city.id}
                  onClick={() => addDestination(city)}
                  className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center justify-between text-xs sm:text-sm border-b border-white/5 last:border-none cursor-pointer"
                >
                  <span className="font-medium text-[#F5F8FF]">
                    {city.name}
                    {city.admin1 ? `, ${city.admin1}` : ''}
                  </span>
                  <span className="text-xs text-[#91A2BA]">{city.country}</span>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Best Time to Travel Along Actual Route Banner */}
      {(loadingRoute || routeAdvice) && (
        <div className="p-5 rounded-2xl bg-[#111C2D] border border-[#20D6B5]/40 flex items-start gap-3.5">
          <div className="p-2.5 rounded-xl bg-[#20D6B5]/15 text-[#20D6B5] shrink-0">
            <Navigation className="w-5 h-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-[#20D6B5]">
              Best Time to Travel (Route Telemetry Analysis)
            </p>
            <p className="text-sm text-[#F5F8FF] mt-1 leading-relaxed">
              {loadingRoute
                ? 'Sampling origin, highway midpoint, and destination hourly forecasts...'
                : routeAdvice}
            </p>
          </div>
        </div>
      )}

      {loadingDest && (
        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 text-center text-xs text-[#00B8E8] animate-pulse">
          Fetching multi-day destination telemetry...
        </div>
      )}

      {/* Side-by-Side Comparison Grid */}
      {destinations.length > 0 && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="text-base font-bold text-[#F5F8FF]">
              Side-by-Side Destination Matrix ({travelDate})
            </h3>
            <div className="flex items-center gap-2.5">
              <button
                onClick={handleShareTripReport}
                className="px-3.5 py-2 rounded-xl bg-[#111C2D] hover:bg-white/10 border border-white/10 text-xs font-semibold text-[#F5F8FF] flex items-center gap-1.5 cursor-pointer"
              >
                {copiedShare ? <Check className="w-4 h-4 text-[#20D6B5]" /> : <Share2 className="w-4 h-4 text-[#00B8E8]" />}
                <span>{copiedShare ? 'Copied' : 'Share Report'}</span>
              </button>

              <button
                onClick={handleSaveOrUpdateTrip}
                disabled={savingTrip}
                className="px-4 py-2 rounded-xl bg-[#00B8E8] hover:bg-[#00B8E8]/90 text-[#080F1D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                <span>{editingTripId ? 'Update Trip' : 'Save Primary Trip'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {/* Origin Card */}
            <div className="p-5 rounded-2xl bg-[#111C2D] border border-white/10">
              <p className="text-xs text-[#91A2BA] flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-[#00B8E8]" /> Origin (Your Location)
              </p>
              <h4 className="text-base font-bold text-[#F5F8FF] mt-1 truncate">
                {currentWeather.locationName}
              </h4>
              <div className="mt-4 flex items-baseline gap-2">
                <span className="text-3xl font-extrabold text-[#F5F8FF]">
                  {formatTemp(
                    currentWeather.daily.maxTemp.at(getDayIndex(currentWeather, travelDate)) ??
                      currentWeather.current.temp
                  )}
                  °{unit}
                </span>
                <span className="text-xs text-[#91A2BA]">Forecast High</span>
              </div>
              <p className="text-xs text-[#91A2BA] mt-2">
                Current Now: {formatTemp(currentWeather.current.temp)}° • Rain Risk:{' '}
                <strong className="text-[#00B8E8]">
                  {currentWeather.daily.precipProbMax.at(getDayIndex(currentWeather, travelDate)) ?? 0}%
                </strong>
              </p>
            </div>

            {/* Destination Cards */}
            {destinations.map((dest) => {
              const idx = getDayIndex(dest, travelDate);
              const dInfo = getWeatherInfo(dest.daily.weatherCode.at(idx) ?? 0);
              const isBest =
                bestDestination?.locationName === dest.locationName && destinations.length > 1;
              const rainProb = dest.daily.precipProbMax.at(idx) ?? 0;
              const uvMax = dest.daily.uvMax.at(idx) ?? 0;

              return (
                <div
                  key={dest.locationName}
                  onClick={() => computeRouteDeparture(dest)}
                  className={`p-5 rounded-2xl bg-[#111C2D] border cursor-pointer transition relative ${
                    isBest
                      ? 'border-[#20D6B5]'
                      : 'border-[#00B8E8]/35 hover:border-[#00B8E8]'
                  }`}
                >
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      removeDestination(dest.locationName);
                    }}
                    className="absolute top-4 right-4 p-1 rounded-lg text-[#91A2BA] hover:text-amber-300"
                    title="Remove Destination"
                  >
                    <X className="w-4 h-4" />
                  </button>

                  {isBest && (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#20D6B5]/15 text-[#20D6B5] text-[10px] font-bold mb-1">
                      <Trophy className="w-3 h-3" /> Best Choice
                    </span>
                  )}

                  <h4 className="text-base font-bold text-[#F5F8FF] pr-6 truncate">
                    {dest.locationName}
                  </h4>
                  <p className="text-xs text-[#91A2BA] mt-0.5">
                    {dInfo.emoji} {dInfo.label}
                  </p>

                  <div className="mt-3 flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-[#00B8E8]">
                      {formatTemp(dest.daily.maxTemp.at(idx) ?? 0)}°{unit}
                    </span>
                    <span className="text-xs text-[#91A2BA]">
                      / {formatTemp(dest.daily.minTemp.at(idx) ?? 0)}° Low
                    </span>
                  </div>

                  <div className="mt-2 flex items-center justify-between text-xs text-[#91A2BA]">
                    <span>
                      Rain:{' '}
                      <strong className={rainProb >= 50 ? 'text-amber-400' : 'text-[#00B8E8]'}>
                        {rainProb}%
                      </strong>
                    </span>
                    <span>
                      Peak UV: <strong className="text-amber-400">{uvMax.toFixed(1)}</strong>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Interactive Checkable Packing Checklist */}
      {primaryDest && (
        <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#20D6B5] mb-4">
            <Backpack className="w-4 h-4" />
            <span>Interactive Packing Checklist • {primaryDest.locationName}</span>
          </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {getPackingItems().map((item) => {
              const checked = !!checkedItems[item];
              return (
                <button
                  key={item}
                  onClick={() => setCheckedItems((prev) => ({ ...prev, [item]: !prev[item] }))}
                  className={`p-3.5 rounded-xl border text-left text-xs flex items-center gap-2.5 transition cursor-pointer ${
                    checked
                      ? 'bg-[#20D6B5]/10 border-[#20D6B5]/40 text-[#20D6B5] line-through'
                      : 'bg-[#080F1D] border-white/10 text-[#F5F8FF]'
                  }`}
                >
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${checked ? 'text-[#20D6B5]' : 'text-[#91A2BA]'}`}
                  />
                  <span>{item}</span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Saved Trips List (Save, Edit & Delete) */}
      <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10">
        <div className="flex items-center gap-2 text-sm font-bold text-[#F5F8FF] mb-4">
          <Calendar className="w-4 h-4 text-[#00B8E8]" />
          <span>Saved Trip Itineraries ({savedTrips.length})</span>
        </div>

        {savedTrips.length === 0 ? (
          <p className="text-xs text-[#91A2BA]">
            No trips saved yet. Search a destination above and click &ldquo;Save Primary Trip&rdquo; to store it in your account.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {savedTrips.map((trip) => (
              <div
                key={trip.id}
                className="p-4 rounded-2xl bg-[#080F1D] border border-white/10 flex items-start justify-between gap-3"
              >
                <div>
                  <h4 className="font-semibold text-sm text-[#F5F8FF]">{trip.destination_name}</h4>
                  <p className="text-xs text-[#00B8E8] mt-1">Departure: {trip.travel_date}</p>
                  <p className="text-xs text-[#91A2BA] mt-1">{trip.notes}</p>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={async () => {
                      setEditingTripId(trip.id);
                      setTravelDate(trip.travel_date);
                      const loaded = await fetchFullWeather(
                        trip.latitude,
                        trip.longitude,
                        trip.destination_name
                      );
                      setDestinations(Array.of(loaded));
                      if (onToast) onToast(`Editing ${trip.destination_name}`);
                    }}
                    title="Edit Trip"
                    className="p-1.5 text-[#91A2BA] hover:text-[#00B8E8] rounded-lg cursor-pointer"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDeleteTrip(trip.id)}
                    title="Delete Trip"
                    className="p-1.5 text-[#91A2BA] hover:text-amber-400 rounded-lg cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}




