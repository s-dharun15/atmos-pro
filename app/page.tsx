'use client';

import React, { useState, useEffect } from 'react';
import { supabase } from '@/lib/supabase';
import {
  WeatherBundle,
  CityResult,
  fetchFullWeather,
  searchCities,
  getWeatherInfo,
} from '@/lib/weatherApi';
import AuthPortal from '@/components/AuthPortal';
import OverviewTab from '@/components/OverviewTab';
import TripPlannerTab from '@/components/TripPlannerTab';
import RainTab from '@/components/RainTab';
import WindTab from '@/components/WindTab';
import HistoryTab from '@/components/HistoryTab';
import AdvisorTab from '@/components/AdvisorTab';
import SettingsModal from '@/components/SettingsModal';
import WeatherAtmosphere from '@/components/WeatherAtmosphere';
import LegalAndAlertsModal from '@/components/LegalAndAlertsModal';
import { downloadCorporateWeatherPdf } from '@/lib/generatePdfReport';

import {
  CloudRain,
  LayoutDashboard,
  Plane,
  Wind,
  History,
  Sparkles,
  Search,
  LocateFixed,
  LogOut,
  MapPin,
  X,
  RefreshCw,
  Settings,
  CheckCircle2,
  Globe,
  Calendar,
  Printer,
  Bell,
  Menu,
  Scale,
  AlertTriangle,
} from 'lucide-react';

type TabKey = 'overview' | 'trips' | 'rain' | 'wind' | 'history' | 'advisor' | 'global' | 'calendar';

interface SavedCity {
  id: string;
  city_name: string;
  latitude: number;
  longitude: number;
}

export default function AtmosProWorkspace() {
  const [session, setSession] = useState<any>(null);
  const [authChecking, setAuthChecking] = useState(true);

  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [unit, setUnit] = useState<'C' | 'F'>('C');
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [weather, setWeather] = useState<WeatherBundle | null>(null);
  const [loadingWeather, setLoadingWeather] = useState(true);
  const [weatherError, setWeatherError] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<CityResult[]>([]);
  const [savedCities, setSavedCities] = useState<SavedCity[]>([]);
  const [globalWatchList, setGlobalWatchList] = useState<WeatherBundle[]>([]);

  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [modalMode, setModalMode] = useState<'alerts' | 'legal' | null>(null);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [displayName, setDisplayName] = useState('User');
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [lastSynced, setLastSynced] = useState<string>('');

  const triggerToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3200);
  };

  const formatTemp = (c: number) =>
    unit === 'C' ? Math.round(c) : Math.round((c * 9) / 5 + 32);

  useEffect(() => {
    const timer = setTimeout(() => setAuthChecking(false), 3000);

    supabase.auth
      .getSession()
      .then(({ data: { session } }) => {
        setSession(session);
        if (session?.user) {
          setDisplayName(
            session.user.user_metadata?.full_name ||
              session.user.email?.split('@').at(0) ||
              'User'
          );
        }
        setAuthChecking(false);
        clearTimeout(timer);
      })
      .catch(() => {
        setAuthChecking(false);
        clearTimeout(timer);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      if (session?.user) {
        setDisplayName(
          session.user.user_metadata?.full_name ||
            session.user.email?.split('@').at(0) ||
            'User'
        );
      }
      setAuthChecking(false);
    });

    return () => {
      clearTimeout(timer);
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session?.user) return;
    detectLiveGPS();
    fetchSavedCities(session.user.id);
    const timer = setTimeout(() => {
      loadGlobalWatchCities();
    }, 2200);
    return () => clearTimeout(timer);
  }, [session]);

  const loadGlobalWatchCities = async () => {
    const hubs = Array.of(
      { name: 'Chennai, India', lat: 13.0827, lon: 80.2707 },
      { name: 'Bengaluru, India', lat: 12.9716, lon: 77.5946 },
      { name: 'Mumbai, India', lat: 19.076, lon: 72.8777 },
      { name: 'New Delhi, India', lat: 28.6139, lon: 77.209 },
      { name: 'London, UK', lat: 51.5074, lon: -0.1278 },
      { name: 'Tokyo, Japan', lat: 35.6762, lon: 139.6503 }
    );
    const loaded: WeatherBundle[] = [];
    for (const h of hubs) {
      const res = await fetchFullWeather(h.lat, h.lon, h.name).catch(() => null);
      if (res) loaded.push(res);
    }
    setGlobalWatchList(loaded);
  };

  const fetchSavedCities = async (userId: string) => {
    const { data } = await supabase
      .from('saved_cities')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true });
    if (data) setSavedCities(data);
  };

  const loadLocationWeather = async (
    lat: number,
    lon: number,
    customName?: string,
    force = false
  ) => {
    setLoadingWeather(true);
    setWeatherError(null);
    try {
      const bundle = await fetchFullWeather(lat, lon, customName, force);
      setWeather(bundle);
      setLastSynced(bundle.fetchedAt);
    } catch (err: any) {
      setWeatherError(err?.message || 'Unable to reach live satellite weather API.');
    } finally {
      setLoadingWeather(false);
    }
  };

  const detectLiveGPS = () => {
    setLoadingWeather(true);
    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          loadLocationWeather(pos.coords.latitude, pos.coords.longitude);
          triggerToast('Live GPS satellite telemetry synced');
        },
        () => {
          loadLocationWeather(13.0827, 80.2707, 'Chennai, Tamil Nadu');
        },
        { timeout: 8000 }
      );
    } else {
      loadLocationWeather(13.0827, 80.2707, 'Chennai, Tamil Nadu');
    }
  };

  const handleGlobalSearch = async (q: string) => {
    setSearchQuery(q);
    if (q.trim().length < 2) {
      setSearchResults([]);
      return;
    }
    const results = await searchCities(q);
    setSearchResults(results);
  };

  const handleSelectCity = (city: CityResult) => {
    const label = city.admin1 ? `${city.name}, ${city.admin1}` : `${city.name}, ${city.country}`;
    setSearchQuery('');
    setSearchResults([]);
    loadLocationWeather(city.latitude, city.longitude, label);
  };

  const handlePinCurrentCity = async () => {
    if (!weather || !session?.user) return;
    const alreadyExists = savedCities.some(
      (c) => c.city_name.toLowerCase() === weather.locationName.toLowerCase()
    );
    if (alreadyExists) return;

    await supabase.from('saved_cities').insert({
      user_id: session.user.id,
      city_name: weather.locationName,
      latitude: weather.latitude,
      longitude: weather.longitude,
    });
    await fetchSavedCities(session.user.id);
    triggerToast(`Pinned ${weather.locationName} to Workspace`);
  };

  const handleRemoveSavedCity = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    await supabase.from('saved_cities').delete().eq('id', id);
    setSavedCities((prev) => prev.filter((c) => c.id !== id));
    triggerToast('Removed pinned location');
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setWeather(null);
  };

  if (authChecking) {
    return (
      <div className="min-h-screen bg-[#080F1D] text-[#F5F8FF] flex items-center justify-center">
        <div className="flex items-center gap-3 text-[#00B8E8] font-semibold animate-pulse">
          <CloudRain className="w-6 h-6" />
          <span>Initializing Atmos Pro Engine...</span>
        </div>
      </div>
    );
  }

  if (!session) {
    return <AuthPortal />;
  }

  const navItems: { key: TabKey; label: string; icon: React.ReactNode }[] = [
    { key: 'overview', label: 'Live Overview', icon: <LayoutDashboard className="w-4 h-4" /> },
    { key: 'trips', label: 'Trip Planner', icon: <Plane className="w-4 h-4" /> },
    { key: 'rain', label: 'Rain & Radar', icon: <CloudRain className="w-4 h-4" /> },
    { key: 'wind', label: 'Wind & Pressure', icon: <Wind className="w-4 h-4" /> },
    { key: 'history', label: 'Time Machine', icon: <History className="w-4 h-4" /> },
    { key: 'advisor', label: 'Smart Advisor', icon: <Sparkles className="w-4 h-4" /> },
    { key: 'global', label: 'Global Watch', icon: <Globe className="w-4 h-4" /> },
    { key: 'calendar', label: '14D Calendar', icon: <Calendar className="w-4 h-4" /> },
  ];

  const isCurrentPinned = weather
    ? savedCities.some((c) => c.city_name.toLowerCase() === weather.locationName.toLowerCase())
    : false;

  const severity = weather ? getWeatherInfo(weather.current.weatherCode).severity : 'clear';
  const isLight = theme === 'light';

  let activeAlertCount = 0;
  if (weather) {
    if (Math.max(...weather.hourly.rain.slice(0, 12)) >= 4 || weather.current.rain >= 2)
      activeAlertCount++;
    if (weather.current.windGusts >= 38) activeAlertCount++;
    if (weather.current.uvIndex >= 8) activeAlertCount++;
    if (weather.current.pressureTrend === 'Falling') activeAlertCount++;
    if (weather.aqi.usAqi > 100) activeAlertCount++;
  }
    return (
    <div
      className={`min-h-screen flex flex-col lg:flex-row relative overflow-x-hidden pb-20 lg:pb-0 transition-colors ${
        isLight ? 'bg-slate-200 text-slate-900' : 'bg-[#080F1D] text-[#F5F8FF]'
      }`}
    >
      {!isLight && <WeatherAtmosphere severity={severity} />}

      {toastMsg && (
        <div
          role="status"
          className="fixed bottom-20 lg:bottom-6 right-4 lg:right-8 z-50 px-4 py-3 rounded-2xl bg-[#111C2D] border border-[#20D6B5]/40 shadow-xl flex items-center gap-2.5 text-xs font-medium text-[#20D6B5]"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      <SettingsModal
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        user={session.user}
        currentName={displayName}
        unit={unit}
        theme={theme}
        onChangeTheme={(t) => {
          setTheme(t);
          triggerToast(`Switched to ${t === 'dark' ? 'Dark Navy' : 'Light'} Mode`);
        }}
        onChangeUnit={(u) => {
          setUnit(u);
          triggerToast(`Switched units to °${u}`);
        }}
        onNameUpdated={(newName) => {
          setDisplayName(newName);
          triggerToast('Profile name updated');
        }}
        onToast={triggerToast}
      />

      <LegalAndAlertsModal
        mode={modalMode}
        onClose={() => setModalMode(null)}
        weather={weather}
        unit={unit}
      />

      {/* Mobile Full Navigation Drawer */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm lg:hidden flex justify-end">
          <div className="w-72 bg-[#111C2D] border-l border-white/10 h-full p-5 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <span className="font-bold text-[#F5F8FF]">Atmos Pro Menu</span>
                <button
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close mobile menu"
                  className="p-1.5 rounded-lg bg-[#080F1D] text-[#91A2BA]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-4 space-y-1.5">
                {navItems.map((item) => (
                  <button
                    key={item.key}
                    onClick={() => {
                      setActiveTab(item.key);
                      setMobileDrawerOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium ${
                      activeTab === item.key
                        ? 'bg-[#00B8E8] text-[#080F1D] font-bold'
                        : 'text-[#91A2BA] hover:bg-white/5'
                    }`}
                  >
                    {item.icon}
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-4 border-t border-white/10">
              <button
                onClick={() => {
                  setMobileDrawerOpen(false);
                  setModalMode('legal');
                }}
                className="w-full flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#080F1D] text-xs text-[#91A2BA]"
              >
                <Scale className="w-4 h-4 text-[#00B8E8]" />
                <span>Privacy Policy & Terms</span>
              </button>
              <button
                onClick={handleSignOut}
                className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-amber-500/15 text-amber-300 text-xs font-semibold"
              >
                <LogOut className="w-4 h-4" />
                <span>Sign Out ({displayName})</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Desktop Left Navigation Rail */}
      <aside
        aria-label="Primary Navigation"
        className={`hidden lg:flex w-64 shrink-0 flex-col justify-between p-5 border-r sticky top-0 h-screen z-20 ${
          isLight ? 'bg-white border-slate-300' : 'bg-[#111C2D] border-white/10'
        }`}
      >
        <div>
          <div className="flex items-center gap-3 px-2 mb-6">
            <div className="p-2.5 rounded-2xl bg-[#00B8E8] text-[#080F1D]">
              <CloudRain className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight leading-none">Atmos Pro</h1>
              <span className="text-xs text-[#00B8E8] font-medium">Weather Intelligence</span>
            </div>
          </div>

          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const active = activeTab === item.key;
              return (
                <button
                  key={item.key}
                  onClick={() => setActiveTab(item.key)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                    active
                      ? 'bg-[#00B8E8] text-[#080F1D] font-bold'
                      : isLight
                      ? 'text-slate-700 hover:bg-slate-100'
                      : 'text-[#91A2BA] hover:text-[#F5F8FF] hover:bg-white/5'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Profile, Legal & Sign Out */}
        <div className="pt-4 border-t border-white/10 space-y-2">
          <button
            onClick={() => setIsSettingsOpen(true)}
            aria-label="Open Workspace Settings"
            className={`w-full text-left px-3 py-2.5 rounded-xl border flex items-center justify-between transition cursor-pointer ${
              isLight
                ? 'bg-slate-50 border-slate-200 hover:bg-slate-100'
                : 'bg-[#080F1D] border-white/10 hover:bg-white/5'
            }`}
          >
            <div className="min-w-0">
              <p className="text-xs text-[#91A2BA]">Signed in as</p>
              <p className="text-sm font-semibold truncate">{displayName}</p>
            </div>
            <Settings className="w-4 h-4 text-[#00B8E8] shrink-0" />
          </button>

          <div className="flex gap-2">
            <button
              onClick={() => setModalMode('legal')}
              className="flex-1 py-2 px-2 rounded-xl bg-[#080F1D] hover:bg-white/5 border border-white/10 text-[#91A2BA] text-xs font-medium cursor-pointer"
            >
              Privacy & Terms
            </button>
            <button
              onClick={handleSignOut}
              className="py-2 px-3 rounded-xl bg-amber-500/10 hover:bg-amber-500/20 border border-amber-400/30 text-amber-300 text-xs font-semibold cursor-pointer"
            >
              Sign Out
            </button>
          </div>
        </div>
      </aside>
            {/* Main Content Workspace */}
      <main className="flex-1 flex flex-col min-w-0 z-10">
        <header
          className={`sticky top-0 z-30 px-4 sm:px-8 py-4 backdrop-blur-xl border-b ${
            isLight ? 'bg-white/90 border-slate-300' : 'bg-[#080F1D]/90 border-white/10'
          }`}
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            {/* Global City Search */}
            <div className="relative flex-1 min-w-52 max-w-md">
              <Search className="w-4 h-4 text-[#91A2BA] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                aria-label="Search any city worldwide"
                value={searchQuery}
                onChange={(e) => handleGlobalSearch(e.target.value)}
                placeholder="Search any city worldwide..."
                className={`w-full border focus:border-[#00B8E8] rounded-xl py-2 pl-10 pr-4 text-xs sm:text-sm outline-none ${
                  isLight
                    ? 'bg-slate-100 border-slate-300 text-slate-900'
                    : 'bg-[#111C2D] border-white/10 text-[#F5F8FF] placeholder:text-[#91A2BA]'
                }`}
              />

              {searchResults.length > 0 && (
                <div className="absolute left-0 right-0 mt-2 bg-[#111C2D] border border-white/15 rounded-2xl shadow-2xl overflow-hidden z-50">
                  {searchResults.map((city) => (
                    <button
                      key={city.id}
                      onClick={() => handleSelectCity(city)}
                      className="w-full text-left px-4 py-2.5 hover:bg-white/10 flex items-center justify-between text-xs sm:text-sm text-[#F5F8FF] border-b border-white/5 last:border-none cursor-pointer"
                    >
                      <span className="font-medium">
                        {city.name}
                        {city.admin1 ? `, ${city.admin1}` : ''}
                      </span>
                      <span className="text-xs text-[#91A2BA]">{city.country}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Right Controls */}
            <div className="flex items-center gap-2">
              <button
                onClick={() => setModalMode('alerts')}
                aria-label="Open Weather Alerts Centre"
                className="relative p-2 rounded-xl bg-[#111C2D] hover:bg-white/10 border border-white/10 text-[#F5F8FF] cursor-pointer"
              >
                <Bell className={`w-4 h-4 ${activeAlertCount > 0 ? 'text-amber-400' : 'text-[#20D6B5]'}`} />
                {activeAlertCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-[#080F1D] text-xs font-extrabold flex items-center justify-center">
                    {activeAlertCount}
                  </span>
                )}
              </button>

              {weather && (
                <>
                  <button
                    onClick={() => {
  downloadCorporateWeatherPdf(weather, unit, displayName);
  triggerToast('Official PDF report downloaded');
}}

                    title="Export / Print PDF Weather Report"
                    className="hidden md:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111C2D] hover:bg-white/10 border border-white/10 text-[#F5F8FF] text-xs font-medium cursor-pointer"
                  >
                    <Printer className="w-3.5 h-3.5 text-[#00B8E8]" />
                    <span>PDF Report</span>
                  </button>

                  <button
                    onClick={() => {
                      loadLocationWeather(weather.latitude, weather.longitude, weather.locationName, true);
                      triggerToast('Satellite telemetry refreshed');
                    }}
                    title="Force Refresh Telemetry"
                    className="hidden sm:flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#111C2D] hover:bg-white/10 border border-white/10 text-[#91A2BA] text-xs font-medium cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 text-[#20D6B5] ${loadingWeather ? 'animate-spin' : ''}`} />
                    <span>{lastSynced ? `Synced ${lastSynced}` : 'Sync'}</span>
                  </button>
                </>
              )}

              <button
                onClick={detectLiveGPS}
                className="px-3.5 py-2 rounded-xl bg-[#00B8E8] hover:bg-[#00B8E8]/90 text-[#080F1D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" />
                <span>Live GPS</span>
              </button>

              <div className="flex items-center bg-[#111C2D] p-1 rounded-xl border border-white/10">
                <button
                  onClick={() => setUnit('C')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    unit === 'C' ? 'bg-[#00B8E8] text-[#080F1D]' : 'text-[#91A2BA]'
                  }`}
                >
                  °C
                </button>
                <button
                  onClick={() => setUnit('F')}
                  className={`px-2.5 py-1 rounded-lg text-xs font-bold cursor-pointer ${
                    unit === 'F' ? 'bg-[#00B8E8] text-[#080F1D]' : 'text-[#91A2BA]'
                  }`}
                >
                  °F
                </button>
              </div>

              <button
                onClick={() => setIsSettingsOpen(true)}
                aria-label="Open Settings"
                className="lg:hidden p-2 rounded-xl bg-[#111C2D] text-[#00B8E8] border border-white/10"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Pinned Saved Cities Strip */}
          {savedCities.length > 0 && (
            <div className="max-w-7xl mx-auto mt-3 pt-3 border-t border-white/10 flex items-center gap-2 overflow-x-auto">
              <span className="text-xs uppercase tracking-wider text-[#91A2BA] font-semibold shrink-0">
                Pinned:
              </span>
              {savedCities.map((city) => (
                <div
                  key={city.id}
                  onClick={() => loadLocationWeather(city.latitude, city.longitude, city.city_name)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#111C2D] hover:border-[#00B8E8] border border-white/10 text-xs text-[#F5F8FF] shrink-0 cursor-pointer"
                >
                  <MapPin className="w-3 h-3 text-[#00B8E8]" />
                  <span>{city.city_name}</span>
                  <button
                    onClick={(e) => handleRemoveSavedCity(city.id, e)}
                    aria-label={`Unpin ${city.city_name}`}
                    className="ml-1 text-[#91A2BA] hover:text-amber-400"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </header>

        {/* Active Module Area */}
        <div className="flex-1 max-w-7xl w-full mx-auto p-4 sm:p-8">
          {weatherError && !weather ? (
            <div className="p-8 rounded-2xl bg-[#111C2D] border border-amber-400/40 text-center space-y-4">
              <AlertTriangle className="w-8 h-8 text-amber-400 mx-auto" />
              <p className="text-base font-bold text-[#F5F8FF]">{weatherError}</p>
              <button
                onClick={detectLiveGPS}
                className="px-5 py-2.5 rounded-xl bg-[#00B8E8] text-[#080F1D] text-xs font-bold cursor-pointer"
              >
                Retry Live Satellite Sync
              </button>
            </div>
          ) : loadingWeather || !weather ? (
            <div className="h-96 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-col items-center justify-center gap-3 text-[#00B8E8]">
              <RefreshCw className="w-8 h-8 animate-spin" />
              <p className="text-sm font-medium">Syncing live satellite telemetry...</p>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewTab
                  weather={weather}
                  unit={unit}
                  isSaved={isCurrentPinned}
                  onSaveCity={handlePinCurrentCity}
                  onToast={triggerToast}
                />
              )}
              {activeTab === 'trips' && (
                <TripPlannerTab
                  currentWeather={weather}
                  unit={unit}
                  userId={session.user.id}
                  onToast={triggerToast}
                />
              )}
              {activeTab === 'rain' && <RainTab weather={weather} />}
              {activeTab === 'wind' && <WindTab weather={weather} unit={unit} />}
              {activeTab === 'history' && <HistoryTab weather={weather} unit={unit} />}
              {activeTab === 'advisor' && <AdvisorTab weather={weather} unit={unit} />}
                            {activeTab === 'global' && (
                <div className="space-y-6">
                  <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#00B8E8]">
                        GLOBAL WEATHER WATCH
                      </span>
                      <h2 className="text-xl font-bold text-[#F5F8FF] mt-1">
                        Live Multi-City Meteorological Monitor
                      </h2>
                    </div>
                    <span className="text-xs text-[#91A2BA]">
                      Click any city card to switch your active workspace telemetry
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {globalWatchList.map((hub) => {
                      const hInfo = getWeatherInfo(hub.current.weatherCode);
                      return (
                        <div
                          key={hub.locationName}
                          onClick={() => {
                            setWeather(hub);
                            setActiveTab('overview');
                            triggerToast(`Switched to ${hub.locationName}`);
                          }}
                          className="p-5 rounded-2xl bg-[#111C2D] border border-white/10 hover:border-[#00B8E8] cursor-pointer transition flex items-center justify-between"
                        >
                          <div>
                            <h4 className="font-bold text-sm text-[#F5F8FF]">{hub.locationName}</h4>
                            <p className="text-xs text-[#91A2BA] mt-1">{hInfo.label}</p>
                            <p className="text-xs text-[#20D6B5] mt-1">
                              AQI {hub.aqi.usAqi} • Rain {hub.daily.precipProbMax.at(0) ?? 0}%
                            </p>
                          </div>
                          <div className="text-right">
                            <span className="text-3xl">{hInfo.emoji}</span>
                            <p className="text-xl font-extrabold text-[#00B8E8] mt-1">
                              {formatTemp(hub.current.temp)}°{unit}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              {activeTab === 'calendar' && (
                <div className="space-y-6">
                  <div className="p-6 rounded-2xl bg-[#111C2D] border border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-xs font-semibold uppercase tracking-wider text-[#00B8E8]">
                        14-DAY WEATHER PLANNING CALENDAR
                      </span>
                      <h2 className="text-xl font-bold text-[#F5F8FF] mt-1">
                        {weather.locationName} • Upcoming Schedule Outlook
                      </h2>
                    </div>
                    <span className="text-xs text-[#91A2BA]">
                      Amber border indicates elevated rain risk (≥ 50%)
                    </span>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                    {weather.daily.time.map((dateStr, idx) => {
                      const dInfo = getWeatherInfo(weather.daily.weatherCode.at(idx) ?? 0);
                      const prob = weather.daily.precipProbMax.at(idx) ?? 0;
                      const dObj = new Date(dateStr);
                      return (
                        <div
                          key={dateStr}
                          className={`p-4 rounded-2xl bg-[#111C2D] border flex flex-col justify-between ${
                            prob >= 50 ? 'border-amber-400/45' : 'border-white/10'
                          }`}
                        >
                          <div>
                            <p className="text-xs font-bold text-[#F5F8FF]">
                              {dObj.toLocaleDateString('en-US', { weekday: 'short' })}
                            </p>
                            <p className="text-xs text-[#91A2BA]">
                              {dObj.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                            </p>
                          </div>
                          <div className="my-3 text-center">
                            <span className="text-3xl">{dInfo.emoji}</span>
                            <p className="text-xs text-[#91A2BA] mt-1">{dInfo.label}</p>
                          </div>
                          <div className="pt-2 border-t border-white/10 flex items-center justify-between text-xs">
                            <span className="font-bold text-[#F5F8FF]">
                              {formatTemp(weather.daily.maxTemp.at(idx) ?? 0)}°
                            </span>
                            <span className={prob >= 50 ? 'text-amber-400 font-semibold' : 'text-[#20D6B5]'}>
                              💧{prob}%
                            </span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </main>

      <nav className="lg:hidden fixed bottom-0 left-0 right-0 bg-[#111C2D]/95 backdrop-blur-xl border-t border-white/10 px-2 py-2 flex items-center justify-around z-40">
        {navItems.slice(0, 5).map((item) => {
          const active = activeTab === item.key;
          const shortLabel = item.label.split(' ').at(0) || item.label;
          return (
            <button
              key={item.key}
              onClick={() => setActiveTab(item.key)}
              className={`flex flex-col items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium ${
                active ? 'text-[#00B8E8] bg-[#00B8E8]/15' : 'text-[#91A2BA]'
              }`}
            >
              {item.icon}
              <span>{shortLabel}</span>
            </button>
          );
        })}
        <button
          onClick={() => setMobileDrawerOpen(true)}
          aria-label="Open more tabs"
          className="flex flex-col items-center gap-1 px-2 py-1 rounded-xl text-xs font-medium text-[#91A2BA]"
        >
          <Menu className="w-4 h-4" />
          <span>More</span>
        </button>
      </nav>
    </div>
  );
}




