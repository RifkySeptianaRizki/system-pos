import React, { useState } from 'react';
import {
  Lock,
  Mail,
  ArrowRight,
  AlertCircle,
  Eye,
  EyeOff,
  WifiOff,
  Loader2,
  ShieldCheck,
} from 'lucide-react';
import { CAKEPIN_MAKER, CAKEPIN_TAGLINE } from '../utils/tenantConfig';
import { FidelityAnnotation, FidelityModeBanner, FidelitySwitcher } from '../design-system/fidelity';

interface LoginViewProps {
  onLogin: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
}

export default function LoginView({ onLogin }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const result = await onLogin(email.trim(), password);
      if (!result.success) {
        setErrorMessage(result.error || 'Login gagal. Periksa email dan kata sandi Anda.');
      }
    } catch (err) {
      setErrorMessage('Terjadi kesalahan tidak terduga. Silakan coba lagi.');
      console.error('[LoginView] Unhandled error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      className="min-h-screen flex flex-col items-center justify-center p-4 gap-3 antialiased font-sans relative overflow-hidden bg-[#F6F1EA]"
      id="login-view"
    >
      <div className="fixed top-4 right-4 z-30">
        <FidelitySwitcher />
      </div>
      <div className="w-full max-w-[860px] z-10">
        <FidelityModeBanner />
      </div>
      <div className="w-full max-w-[860px] bg-white rounded-[28px] shadow-[0_20px_50px_rgba(18,18,18,0.10)] border border-[#E4DDD3] flex flex-col md:grid md:grid-cols-[1.15fr_0.85fr] relative overflow-hidden z-10">
        {/* Left Side: Login Form */}
        <div className="p-7 sm:p-10 md:p-12 flex flex-col justify-center">
          <div className="flex flex-col items-start mb-7 text-left">
            <div className="fidelity-media-slot w-13 h-13 rounded-2xl mb-4 border border-[#E4DDD3] overflow-hidden" data-slot-label="CKPN">
              <img
                src="/white.png"
                alt="Logo Emblem CKPN Cakepin"
                width={52}
                height={52}
                fetchPriority="high"
                className="w-full h-full object-cover"
              />
            </div>

            <FidelityAnnotation
              epic="E1"
              screen="W-01"
              lowfiLabel="Login Owner Multi-Cabang (JWT) / PIN Offline"
              midfiNote="1 akun Owner (owner_id) terhubung ke banyak tenant_id cabang; kasir offline diverifikasi lewat hash lokal."
              className="mb-3"
            />

            <h1 className="text-3xl font-extrabold text-[#121212] tracking-tight leading-none">
              Cakepin
            </h1>
            <p className="text-xs font-semibold text-[#6E8874] mt-2">
              {CAKEPIN_TAGLINE}
            </p>
          </div>

          {isOffline && (
            <div className="mb-5 bg-[#F2C9B8]/40 border border-[#E3B3A0] rounded-xl p-3 flex items-start gap-2.5">
              <WifiOff aria-hidden="true" className="w-4 h-4 text-[#121212] flex-shrink-0 mt-0.5" />
              <div className="text-left">
                <p className="text-xs font-bold text-[#121212]">Mode Offline Terdeteksi</p>
                <p className="text-[11px] text-[#4A4640] leading-relaxed mt-0.5">
                  Login diverifikasi secara lokal menggunakan kredensial terenkripsi di perangkat ini.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-xs font-bold text-[#4A4640]" htmlFor="login-email">
                Email Akun
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#78716C]">
                  <Mail aria-hidden="true" className="w-4 h-4" />
                </span>
                <input
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="email@cakepin.id"
                  disabled={isLoading}
                  className="w-full min-h-[46px] bg-[#F6F1EA]/65 border border-[#D8D0C5] rounded-xl py-3 pl-10 pr-4 text-xs font-semibold text-[#121212] focus:outline-none focus:border-[#121212] focus:bg-white transition-colors disabled:opacity-60 placeholder:text-[#9C958D]"
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-xs font-bold text-[#4A4640]" htmlFor="login-password">
                Kata Sandi
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[#78716C]">
                  <Lock aria-hidden="true" className="w-4 h-4" />
                </span>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setErrorMessage(null);
                  }}
                  placeholder="Masukkan kata sandi"
                  disabled={isLoading}
                  className="w-full min-h-[46px] bg-[#F6F1EA]/65 border border-[#D8D0C5] rounded-xl py-3 pl-10 pr-11 text-xs font-semibold text-[#121212] focus:outline-none focus:border-[#121212] focus:bg-white transition-colors disabled:opacity-60 placeholder:text-[#9C958D]"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 min-w-[36px] min-h-[36px] flex items-center justify-center text-[#6F6A63] hover:text-[#121212] transition-colors cursor-pointer"
                >
                  {showPassword ? (
                    <EyeOff aria-hidden="true" className="w-4 h-4" />
                  ) : (
                    <Eye aria-hidden="true" className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {errorMessage && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-start gap-2.5 text-left" role="alert">
                <AlertCircle aria-hidden="true" className="text-red-600 w-4 h-4 flex-shrink-0 mt-0.5" />
                <p className="text-red-700 text-xs font-semibold leading-relaxed">{errorMessage}</p>
              </div>
            )}

            <button
              id="login-submit-btn"
              type="submit"
              disabled={isLoading || !email || !password}
              className="w-full bg-[#121212] text-[#F6F1EA] font-bold text-xs min-h-[48px] rounded-xl hover:bg-[#262626] transition-colors shadow-[0_4px_16px_rgba(18,18,18,0.18)] flex justify-center items-center gap-2 mt-1 cursor-pointer disabled:opacity-50 disabled:shadow-none tracking-wide"
            >
              {isLoading ? (
                <>
                  <Loader2 aria-hidden="true" className="w-4 h-4 animate-spin" />
                  <span>{isOffline ? 'Memverifikasi Offline...' : 'Memverifikasi...'}</span>
                </>
              ) : (
                <>
                  <span>Masuk ke Cakepin</span>
                  <ArrowRight aria-hidden="true" className="w-4 h-4" />
                </>
              )}
            </button>
          </form>

          <div className="flex items-center justify-center gap-1.5 mt-7 select-none text-[#6F6A63] text-[11px] font-medium">
            <ShieldCheck aria-hidden="true" className="w-3.5 h-3.5 text-[#6E8874]" />
            <span>Supabase Auth + Enkripsi Offline AES-GCM</span>
          </div>
        </div>

        {/* Right Side: Dark Charcoal Brand Showcase */}
        <div className="hidden md:flex flex-col items-center justify-center bg-[#121212] text-[#F6F1EA] p-10 text-center relative overflow-hidden">
          <div className="relative z-10 flex flex-col items-center space-y-5">
            <div className="fidelity-media-slot w-28 h-28 rounded-3xl border border-white/15 shadow-2xl overflow-hidden" data-slot-label="LOGO CKPN">
              <img
                src="/black.png"
                alt="Emblem CKPN Cakepin Dark"
                width={112}
                height={112}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-[#F2C9B8]">
                {CAKEPIN_MAKER}
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-white">
                Cakepin Barbershop POS
              </h2>
              <p className="text-xs text-[#B5AEA6] max-w-[240px] leading-relaxed">
                {CAKEPIN_TAGLINE} Kasir offline-first, komisi kapster otomatis, dan pantauan multi-cabang dalam satu sistem.
              </p>
            </div>
            <div className="pt-2 flex flex-wrap justify-center gap-2 text-[10px] font-bold">
              <span className="px-3 py-1 rounded-full bg-[#6E8874]/25 text-[#CFE0D2] border border-[#6E8874]/40">
                Offline-First
              </span>
              <span className="px-3 py-1 rounded-full bg-[#F2C9B8]/15 text-[#F2C9B8] border border-[#F2C9B8]/30">
                Multi-Cabang
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
