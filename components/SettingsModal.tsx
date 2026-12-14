'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { X, User, MapPin, ShieldCheck, Check, Settings, Sun, Moon, Bell } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  currentName: string;
  unit: 'C' | 'F';
  theme: 'dark' | 'light';
  onChangeTheme: (t: 'dark' | 'light') => void;
  onChangeUnit: (u: 'C' | 'F') => void;
  onNameUpdated: (newName: string) => void;
  onToast?: (msg: string) => void;
}

export default function SettingsModal({
  isOpen,
  onClose,
  user,
  currentName,
  unit,
  theme,
  onChangeTheme,
  onChangeUnit,
  onNameUpdated,
  onToast,
}: SettingsModalProps) {
  const [fullName, setFullName] = useState(currentName);
  const [homeCity, setHomeCity] = useState('');
  const [saving, setSaving] = useState(false);
  const [savedBanner, setSavedBanner] = useState(false);

  if (!isOpen) return null;

  const handleEnableBrowserAlerts = async () => {
    if (!('Notification' in window)) {
      if (onToast) onToast('Browser notifications not supported on this device');
      return;
    }
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      new Notification('Atmos Pro Weather Alerts Enabled', {
        body: 'You will receive severe rain, UV, and wind advisories.',
      });
      if (onToast) onToast('Browser weather alerts enabled');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedBanner(false);

    try {
      await supabase.auth.updateUser({ data: { full_name: fullName } });
      await supabase.from('profiles').upsert({
        id: user.id,
        email: user.email,
        full_name: fullName,
        preferred_unit: unit,
        home_city: homeCity || null,
      });

      onNameUpdated(fullName);
      setSavedBanner(true);
      setTimeout(() => setSavedBanner(false), 2500);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#111C2D] border border-white/15 rounded-2xl shadow-2xl overflow-hidden text-[#F5F8FF]">
        <div className="px-6 py-4 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#00B8E8]/15 text-[#00B8E8]">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Personalization & Workspace Settings</h3>
              <p className="text-xs text-[#91A2BA]">Synced with Atmos Pro Cloud</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-[#91A2BA] hover:text-white hover:bg-white/10 transition cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSave} className="p-6 space-y-4">
          {savedBanner && (
            <div className="p-3 rounded-xl bg-[#20D6B5]/15 border border-[#20D6B5]/35 flex items-center gap-2 text-xs text-[#20D6B5] font-medium">
              <Check className="w-4 h-4" />
              <span>Preferences saved to your cloud profile!</span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#91A2BA] mb-1.5">
              Display Name
            </label>
            <div className="relative">
              <User className="w-4 h-4 text-[#91A2BA] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full bg-[#080F1D] border border-white/10 focus:border-[#00B8E8] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[#F5F8FF] outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#91A2BA] mb-1.5">
              Default Home City
            </label>
            <div className="relative">
              <MapPin className="w-4 h-4 text-[#91A2BA] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={homeCity}
                onChange={(e) => setHomeCity(e.target.value)}
                placeholder="e.g., Panruti, Tamil Nadu"
                className="w-full bg-[#080F1D] border border-white/10 focus:border-[#00B8E8] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[#F5F8FF] placeholder:text-[#91A2BA] outline-none"
              />
            </div>
          </div>

          {/* Theme Selector: Dark (#080F1D) & Light Mode */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#91A2BA] mb-2">
              Interface Theme
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onChangeTheme('dark')}
                className={`py-2.5 px-4 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 transition cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-[#00B8E8]/20 border-[#00B8E8] text-[#F5F8FF]'
                    : 'bg-[#080F1D] border-white/10 text-[#91A2BA]'
                }`}
              >
                <Moon className="w-4 h-4 text-[#00B8E8]" />
                <span>Dark Navy (Default)</span>
              </button>
              <button
                type="button"
                onClick={() => onChangeTheme('light')}
                className={`py-2.5 px-4 rounded-xl text-xs font-semibold border flex items-center justify-center gap-2 transition cursor-pointer ${
                  theme === 'light'
                    ? 'bg-[#00B8E8]/20 border-[#00B8E8] text-[#F5F8FF]'
                    : 'bg-[#080F1D] border-white/10 text-[#91A2BA]'
                }`}
              >
                <Sun className="w-4 h-4 text-amber-400" />
                <span>Light Mode</span>
              </button>
            </div>
          </div>

          {/* Measurement System */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-[#91A2BA] mb-2">
              Measurement System
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => onChangeUnit('C')}
                className={`py-2.5 px-4 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  unit === 'C'
                    ? 'bg-[#00B8E8]/20 border-[#00B8E8] text-[#F5F8FF]'
                    : 'bg-[#080F1D] border-white/10 text-[#91A2BA]'
                }`}
              >
                Metric (°C, km/h, mm)
              </button>
              <button
                type="button"
                onClick={() => onChangeUnit('F')}
                className={`py-2.5 px-4 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                  unit === 'F'
                    ? 'bg-[#00B8E8]/20 border-[#00B8E8] text-[#F5F8FF]'
                    : 'bg-[#080F1D] border-white/10 text-[#91A2BA]'
                }`}
              >
                Imperial (°F, mph, mm)
              </button>
            </div>
          </div>

          {/* Browser Alerts Trigger */}
          <div className="p-3.5 rounded-xl bg-[#080F1D] border border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-[#F5F8FF]">
              <Bell className="w-4 h-4 text-amber-400 shrink-0" />
              <span>Smart Severe Weather Browser Alerts</span>
            </div>
            <button
              type="button"
              onClick={handleEnableBrowserAlerts}
              className="px-3 py-1.5 rounded-lg bg-[#00B8E8] text-[#080F1D] text-xs font-bold cursor-pointer shrink-0"
            >
              Enable
            </button>
          </div>

          <div className="p-3 rounded-xl bg-[#080F1D] border border-white/10 flex items-center justify-between text-xs">
            <span className="flex items-center gap-2 text-[#91A2BA]">
              <ShieldCheck className="w-4 h-4 text-[#20D6B5]" />
              <span>{user.email}</span>
            </span>
            <span className="text-[#20D6B5] font-semibold">Verified</span>
          </div>

          <div className="pt-2 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-[#080F1D] hover:bg-white/10 text-xs font-semibold text-[#91A2BA] cursor-pointer"
            >
              Close
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 rounded-xl bg-[#00B8E8] hover:bg-[#00B8E8]/90 text-xs font-bold text-[#080F1D] cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Preferences'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
