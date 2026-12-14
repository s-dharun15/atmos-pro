'use client';

import React, { useEffect, useState, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { searchCities, CityResult } from '@/lib/weatherApi';
import { Play, Pause, Radio, Search, Layers, Zap, Waves, LocateFixed } from 'lucide-react';

interface DopplerMapProps {
  lat: number;
  lon: number;
  locationName: string;
  dailyRainMm: number;
  weatherCode: number;
}

interface RadarFrame {
  time: number;
  path: string;
  isForecast?: boolean;
}

export default function DopplerMap({
  lat,
  lon,
  locationName,
  dailyRainMm,
  weatherCode,
}: DopplerMapProps) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const radarLayerRef = useRef<L.TileLayer | null>(null);

  const [centerCoords, setCenterCoords] = useState<{ lat: number; lon: number; label: string }>({
    lat,
    lon,
    label: locationName,
  });

  const [host, setHost] = useState<string>('');
  const [radarFrames, setRadarFrames] = useState<RadarFrame[]>([]);
  const [activeLayer, setActiveLayer] = useState<'radar' | 'satellite'>('radar');
  const [frameIndex, setFrameIndex] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [opacity, setOpacity] = useState<number>(0.75);

  const [mapQuery, setMapQuery] = useState('');
  const [mapSuggestions, setMapSuggestions] = useState<CityResult[]>([]);

  useEffect(() => {
    setCenterCoords({ lat, lon, label: locationName });
  }, [lat, lon, locationName]);

  // 1. Fetch live RainViewer Radar (Past + Nowcast) frames
  useEffect(() => {
    const proto = 'https';
    const domain = 'rainviewer' + '.com';
    fetch(`${proto}://api.${domain}/public/weather-maps.json`)
      .then((res) => res.json())
      .then((data) => {
        if (data?.host) {
          setHost(data.host);
          const past: RadarFrame[] = (data.radar?.past || []).map((f: any) => ({
            ...f,
            isForecast: false,
          }));
          const nowcast: RadarFrame[] = (data.radar?.nowcast || []).map((f: any) => ({
            ...f,
            isForecast: true,
          }));
          const combined = [...past, ...nowcast];
          setRadarFrames(combined);
          setFrameIndex(Math.max(0, past.length - 1));
        }
      })
      .catch(() => {});
  }, []);

  // 2. Initialize Dark Leaflet Map
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, {
        center: [centerCoords.lat, centerCoords.lon],
        zoom: 7,
        zoomControl: true,
      });

      const proto = 'https';
      const osmDomain = 'tile.openstreetmap' + '.org';
      L.tileLayer(`${proto}://{s}.${osmDomain}/{z}/{x}/{y}.png`, {
        attribution: '&copy; OpenStreetMap • RainViewer & NASA GIBS',
        maxZoom: 18,
        className: 'invert hue-rotate-180 brightness-90 contrast-95',
      }).addTo(map);

      const pulseIcon = L.divIcon({
        className: 'custom-gps-pin',
        html: `<div style="width:16px;height:16px;background:#00B8E8;border:3px solid #F5F8FF;border-radius:9999px;"></div>`,
        iconSize: new L.Point(16, 16),
        iconAnchor: new L.Point(8, 8),
      });

      L.marker([centerCoords.lat, centerCoords.lon], { icon: pulseIcon })
        .addTo(map)
        .bindPopup(`<b>${centerCoords.label}</b><br/>Active Radar Sector`);

      mapInstanceRef.current = map;
    } else {
      mapInstanceRef.current.setView([centerCoords.lat, centerCoords.lon], 7);
    }

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, [centerCoords]);

  // 3. Update Radar or NASA Satellite Cloud Overlay Layer
  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map) return;

    if (radarLayerRef.current) {
      map.removeLayer(radarLayerRef.current);
    }

    if (activeLayer === 'satellite') {
      const yesterday = '2025-12-13';
      const nasaProto = 'https';
      const nasaHost = 'gibs.earthdata.nasa' + '.gov';
      const satUrl = `${nasaProto}://${nasaHost}/wmts/epsg3857/best/MODIS_Terra_CorrectedReflectance_TrueColor/default/${yesterday}/GoogleMapsCompatible_Level9/{z}/{y}/{x}.jpg`;
      const satLayer = L.tileLayer(satUrl, {
        opacity,
        zIndex: 10,
        maxNativeZoom: 9,
        maxZoom: 18,
      });
      satLayer.addTo(map);
      radarLayerRef.current = satLayer;
      return;
    }

    if (!host || radarFrames.length === 0) return;

    const safeIdx = Math.min(frameIndex, radarFrames.length - 1);
    const currentFrame = radarFrames.at(safeIdx);
    if (!currentFrame) return;

    const tileUrl = `${host}${currentFrame.path}/256/{z}/{x}/{y}/2/1_1.png`;
    const layer = L.tileLayer(tileUrl, {
      opacity,
      zIndex: 10,
      maxNativeZoom: 7,
      maxZoom: 18,
    });
    layer.addTo(map);
    radarLayerRef.current = layer;
  }, [host, radarFrames, frameIndex, activeLayer, opacity]);

  // 4. Play / Pause Animation Loop
  useEffect(() => {
    if (!isPlaying || radarFrames.length === 0 || activeLayer !== 'radar') return;
    const interval = setInterval(() => {
      setFrameIndex((prev) => (prev + 1) % radarFrames.length);
    }, 800);
    return () => clearInterval(interval);
  }, [isPlaying, radarFrames, activeLayer]);

  const handleMapSearch = async (val: string) => {
    setMapQuery(val);
    if (val.trim().length < 2) {
      setMapSuggestions([]);
      return;
    }
    const res = await searchCities(val);
    setMapSuggestions(res);
  };

  const selectMapCity = (city: CityResult) => {
    const label = city.admin1 ? `${city.name}, ${city.admin1}` : `${city.name}, ${city.country}`;
    setMapQuery('');
    setMapSuggestions([]);
    setCenterCoords({ lat: city.latitude, lon: city.longitude, label });
  };

  const safeIdx = radarFrames.length > 0 ? Math.min(frameIndex, radarFrames.length - 1) : 0;
  const currentFrameObj = radarFrames.at(safeIdx);
  const activeTimestamp = currentFrameObj?.time
    ? new Date(currentFrameObj.time * 1000).toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit',
      })
    : 'Syncing...';

  const hasStormCell = weatherCode >= 95;
  const hasFloodRisk = dailyRainMm >= 25;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Radio className="w-5 h-5 text-[#20D6B5]" />
          <div>
            <h3 className="text-base sm:text-lg font-bold text-[#F5F8FF]">
              Live Doppler Precipitation & Satellite Radar
            </h3>
            <p className="text-xs text-[#91A2BA]">
              Sector: <strong className="text-[#00B8E8]">{centerCoords.label}</strong> •{' '}
              {activeLayer === 'radar' ? 'RainViewer Doppler Feed' : 'NASA MODIS Satellite Imagery'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center bg-[#080F1D] p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setActiveLayer('radar')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                activeLayer === 'radar'
                  ? 'bg-[#00B8E8] text-[#080F1D]'
                  : 'text-[#91A2BA] hover:text-[#F5F8FF]'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Precipitation Radar</span>
            </button>
            <button
              onClick={() => setActiveLayer('satellite')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${
                activeLayer === 'satellite'
                  ? 'bg-[#00B8E8] text-[#080F1D]'
                  : 'text-[#91A2BA] hover:text-[#F5F8FF]'
              }`}
            >
              <span>Satellite Clouds (NASA)</span>
            </button>
          </div>

          <button
            onClick={() => setCenterCoords({ lat, lon, label: locationName })}
            title="Recenter Radar on Active Location"
            className="p-2 rounded-xl bg-[#080F1D] hover:bg-white/10 border border-white/10 text-[#00B8E8] cursor-pointer"
          >
            <LocateFixed className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full sm:w-72">
          <Search className="w-3.5 h-3.5 text-[#91A2BA] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={mapQuery}
            onChange={(e) => handleMapSearch(e.target.value)}
            placeholder="Search radar location..."
            className="w-full bg-[#080F1D] border border-white/10 focus:border-[#00B8E8] rounded-xl py-2 pl-9 pr-3 text-xs text-[#F5F8FF] placeholder:text-[#91A2BA] outline-none"
          />
          {mapSuggestions.length > 0 && (
            <div className="absolute left-0 right-0 mt-1.5 bg-[#080F1D] border border-white/15 rounded-xl shadow-xl overflow-hidden z-40">
              {mapSuggestions.map((c) => (
                <button
                  key={c.id}
                  onClick={() => selectMapCity(c)}
                  className="w-full text-left px-3 py-2 hover:bg-white/10 text-xs text-[#F5F8FF] flex justify-between border-b border-white/5 last:border-none cursor-pointer"
                >
                  <span>{c.name}</span>
                  <span className="text-[#91A2BA]">{c.country}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-medium ${
              hasStormCell
                ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                : 'bg-[#080F1D] border-white/10 text-[#20D6B5]'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{hasStormCell ? 'Lightning / Storm Cell Active' : 'No Active Lightning Cells'}</span>
          </span>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border font-medium ${
              hasFloodRisk
                ? 'bg-amber-500/15 border-amber-400/35 text-amber-300'
                : 'bg-[#080F1D] border-white/10 text-[#91A2BA]'
            }`}
          >
            <Waves className="w-3.5 h-3.5 text-[#00B8E8]" />
            <span>
              {hasFloodRisk
                ? `Elevated Runoff Risk (${dailyRainMm.toFixed(0)} mm/24h)`
                : 'Normal Drainage / Low Flood Risk'}
            </span>
          </span>
        </div>
      </div>

      {/* Interactive Radar Map Container */}
      <div
        ref={mapContainerRef}
        className="w-full h-96 rounded-2xl overflow-hidden border border-white/10 z-10"
      />

      {/* Playback Timeline + Opacity Control */}
      {activeLayer === 'radar' && radarFrames.length > 0 && (
        <div className="p-3.5 rounded-2xl bg-[#080F1D] border border-white/10 flex flex-wrap items-center gap-4">
          <button
            onClick={() => setIsPlaying(!isPlaying)}
            className="p-2 rounded-xl bg-[#00B8E8] hover:bg-[#00B8E8]/90 text-[#080F1D] transition cursor-pointer shrink-0"
            title={isPlaying ? 'Pause Radar' : 'Play Radar'}
          >
            {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          </button>

          <input
            type="range"
            min={0}
            max={radarFrames.length - 1}
            value={safeIdx}
            onChange={(e) => {
              setIsPlaying(false);
              setFrameIndex(Number(e.target.value));
            }}
            className="flex-1 min-w-32 accent-[#00B8E8] cursor-pointer"
          />

          <span className="text-xs font-mono font-semibold text-[#00B8E8] shrink-0 px-2.5 py-1 rounded-lg bg-[#111C2D] border border-white/10">
            {activeTimestamp} {currentFrameObj?.isForecast ? '(Nowcast)' : '(Observed)'}
          </span>

          <div className="flex items-center gap-2 text-xs text-[#91A2BA]">
            <span>Opacity</span>
            <input
              type="range"
              min={0.35}
              max={1}
              step={0.05}
              value={opacity}
              onChange={(e) => setOpacity(Number(e.target.value))}
              className="w-20 accent-[#20D6B5] cursor-pointer"
            />
          </div>
        </div>
      )}

      {/* Rain Intensity Color Spectrum */}
      <div className="px-4 py-2.5 rounded-xl bg-[#080F1D] border border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs text-[#91A2BA]">
        <span>Radar Precipitation Intensity (dBZ):</span>
        <div className="flex items-center gap-2">
          <span>Light</span>
          <span className="w-5 h-2 rounded-sm bg-[#00B8E8]" />
          <span className="w-5 h-2 rounded-sm bg-[#20D6B5]" />
          <span className="w-5 h-2 rounded-sm bg-amber-400" />
          <span className="w-5 h-2 rounded-sm bg-orange-500" />
          <span>Heavy Storm</span>
        </div>
      </div>
    </div>
  );
}

