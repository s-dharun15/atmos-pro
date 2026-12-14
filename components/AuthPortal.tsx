'use client';

import React, { useState } from 'react';
import { supabase } from '@/lib/supabase';
import { CloudRain, Mail, Lock, User, ArrowRight, ShieldCheck, Radio } from 'lucide-react';

export default function AuthPortal() {
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setErrorMsg(null);
    setInfoMsg(null);

    try {
      if (isSignUp) {
        const { data, error } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: { full_name: fullName || email.split('@').at(0) },
          },
        });
        if (error) throw error;

        if (data.user) {
          await supabase.from('profiles').upsert({
            id: data.user.id,
            email,
            full_name: fullName || email.split('@').at(0),
            preferred_unit: 'C',
          });
        }

        if (!data.session) {
          setInfoMsg('Account created! Please check your email inbox to confirm, or sign in.');
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
      }
    } catch (err: any) {
      setErrorMsg(err.message || 'Authentication failed. Please verify your credentials.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#080F1D] text-[#F5F8FF] flex items-center justify-center p-4 relative overflow-hidden">
      {/* Option 1: Orbital Satellite Radar Sweep Background */}
      <div
        aria-hidden="true"
        className="absolute inset-0 flex items-center justify-center pointer-events-none overflow-hidden"
      >
        {/* Concentric Radar Range Rings */}
        <div className="w-[340px] h-[340px] sm:w-[460px] sm:h-[460px] rounded-full border border-[#00B8E8]/15 absolute" />
        <div className="w-[540px] h-[540px] sm:w-[700px] sm:h-[700px] rounded-full border border-[#00B8E8]/10 absolute" />
        <div className="w-[760px] h-[760px] sm:w-[960px] sm:h-[960px] rounded-full border border-white/5 absolute" />

        {/* Crosshair Axis Lines */}
        <div className="w-full max-w-4xl h-px bg-[#00B8E8]/10 absolute" />
        <div className="h-full max-h-[900px] w-px bg-[#00B8E8]/10 absolute" />

        {/* Rotating Radar Sonar Sweep */}
        <div
          className="w-[700px] h-[700px] rounded-full absolute animate-spin"
          style={{
            animationDuration: '12s',
            background:
              'conic-gradient(from 0deg, rgba(0, 184, 232, 0.22) 0deg, rgba(0, 184, 232, 0.04) 45deg, transparent 90deg, transparent 360deg)',
          }}
        />

        {/* Pulsing Satellite Telemetry Beacons */}
        <span className="w-2.5 h-2.5 rounded-full bg-[#20D6B5] animate-ping absolute -translate-x-48 -translate-y-32 opacity-75" />
        <span className="w-2 h-2 rounded-full bg-[#00B8E8] animate-ping absolute translate-x-56 translate-y-28 opacity-75" />
        <span className="w-2 h-2 rounded-full bg-[#20D6B5] animate-pulse absolute translate-x-40 -translate-y-44" />
      </div>

      {/* Login / Sign Up Card */}
      <div className="w-full max-w-md bg-[#111C2D]/95 backdrop-blur-xl border border-white/15 rounded-2xl p-7 sm:p-8 shadow-2xl relative z-10 transition-all duration-500">
        {/* Brand Header */}
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-2xl bg-[#00B8E8] text-[#080F1D]">
              <CloudRain className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight leading-none">Atmos Pro</h1>
              <p className="text-xs text-[#00B8E8] font-medium mt-0.5">Weather Intelligence</p>
            </div>
          </div>

          <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#080F1D] border border-white/10 text-[11px] font-medium text-[#20D6B5]">
            <Radio className="w-3 h-3 animate-pulse" />
            <span>SAT-LINK</span>
          </span>
        </div>

        {/* Mode Switcher */}
        <div className="grid grid-cols-2 bg-[#080F1D] p-1 rounded-xl border border-white/10 mb-6">
          <button
            type="button"
            onClick={() => {
              setIsSignUp(false);
              setErrorMsg(null);
            }}
            className={`py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              !isSignUp ? 'bg-[#00B8E8] text-[#080F1D]' : 'text-[#91A2BA] hover:text-[#F5F8FF]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setIsSignUp(true);
              setErrorMsg(null);
            }}
            className={`py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
              isSignUp ? 'bg-[#00B8E8] text-[#080F1D]' : 'text-[#91A2BA] hover:text-[#F5F8FF]'
            }`}
          >
            Create Account
          </button>
        </div>

        {errorMsg && (
          <div className="mb-4 p-3 rounded-xl bg-amber-500/15 border border-amber-400/35 text-xs text-amber-300">
            {errorMsg}
          </div>
        )}

        {infoMsg && (
          <div className="mb-4 p-3 rounded-xl bg-[#20D6B5]/15 border border-[#20D6B5]/35 text-xs text-[#20D6B5]">
            {infoMsg}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {isSignUp && (
            <div>
              <label className="block text-xs font-medium text-[#91A2BA] mb-1.5">Full Name</label>
              <div className="relative">
                <User className="w-4 h-4 text-[#91A2BA] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Dharun S"
                  className="w-full bg-[#080F1D] border border-white/10 focus:border-[#00B8E8] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[#F5F8FF] placeholder:text-[#91A2BA] outline-none transition"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#91A2BA] mb-1.5">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-[#91A2BA] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full bg-[#080F1D] border border-white/10 focus:border-[#00B8E8] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[#F5F8FF] placeholder:text-[#91A2BA] outline-none transition"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#91A2BA] mb-1.5">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#91A2BA] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#080F1D] border border-white/10 focus:border-[#00B8E8] rounded-xl py-2.5 pl-10 pr-4 text-sm text-[#F5F8FF] placeholder:text-[#91A2BA] outline-none transition"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-[#00B8E8] hover:bg-[#00B8E8]/90 text-sm font-bold text-[#080F1D] flex items-center justify-center gap-2 transition cursor-pointer disabled:opacity-60"
          >
            <span>{loading ? 'Authenticating...' : isSignUp ? 'Launch Workspace' : 'Enter Dashboard'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="mt-6 pt-4 border-t border-white/10 flex items-center justify-center gap-2 text-xs text-[#91A2BA]">
          <ShieldCheck className="w-4 h-4 text-[#20D6B5]" />
          <span>End-to-End Encrypted Cloud Sync</span>
        </div>
      </div>
    </div>
  );
}
