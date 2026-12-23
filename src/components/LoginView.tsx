import React, { useState } from 'react';
import { 
  Lock, 
  Mail, 
  ArrowRight, 
  AlertCircle,
  Eye,
  EyeOff,
  WifiOff,
  Loader2
} from 'lucide-react';

interface LoginViewProps {
  onLogin: (email: string, password: string) => Promise<{ success: boolean; error?: string }>;
}

export default function LoginView({ onLogin }: LoginViewProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Detect offline connection status for offline banner
  const isOffline = typeof navigator !== 'undefined' && !navigator.onLine;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isLoading) return;

    setErrorMessage(null);
    setIsLoading(true);

    try {
      const result = await onLogin(email.trim(), password);
      if (!result.success) {
        setErrorMessage(result.error || 'Login gagal. Coba lagi.');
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
      className="min-h-screen flex items-center justify-center p-4 antialiased font-sans relative overflow-hidden bg-[#EEEEEE]" 
      id="login-view"
    >
      {/* Split Card Container */}
      <div className="w-full max-w-[840px] bg-white rounded-[32px] shadow-[0_20px_50px_rgba(0,0,0,0.12)] border border-[#D4D4D4] flex flex-col md:grid md:grid-cols-[1.15fr_0.85fr] relative overflow-hidden z-10 anim-zoom-in">
        
        {/* Left Side: Login Form */}
        <div className="p-8 md:p-12 flex flex-col justify-center">
          
          {/* Logo & Branding Header */}
          <div className="flex flex-col items-start mb-8 text-left">
            <img
              src="/fenina-logo.webp"
              alt="Fenina Barbershop"
              className="w-12 h-12 rounded-2xl object-cover mb-4 shadow-sm border border-[#EEEEEE]"
            />
            
            <h1 className="text-3xl font-extrabold text-[#000000] tracking-tight leading-none">Fenina Barbershop</h1>
            <p className="text-[10px] font-bold text-zinc-500 uppercase tracking-widest mt-2">
              Barbershop Point of Sale &amp; Management System
            </p>
          </div>

          {/* Offline Banner */}
          {isOffline && (
            <div className="mb-6 bg-[#E6E2D3]/60 border border-[#000000]/20 rounded-xl p-3 flex items-start gap-2.5">
              <WifiOff className="w-4 h-4 text-[#000000] flex-shrink-0 mt-0.5" />
              <div className="text-left">
                <p className="text-xs font-semibold text-[#000000]">Mode Offline Terdeteksi</p>
                <p className="text-[10px] text-zinc-700 leading-relaxed mt-0.5">
                  Login diverifikasi secara lokal menggunakan data yang tersimpan di perangkat ini.
                </p>
              </div>
            </div>
          )}

          {/* Form */}
          <form onSubmit={handleLogin} className="flex flex-col gap-4">
            
            {/* Email Input */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-wider" htmlFor="login-email">
                Email Address
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                  <Mail className="w-4 h-4" />
                </span>
                <input 
                  id="login-email"
                  type="email"
                  required
                  autoComplete="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setErrorMessage(null); }}
                  placeholder="owner@fenina.com"
                  disabled={isLoading}
                  className="w-full bg-[#EEEEEE]/50 border border-zinc-300 rounded-xl py-3 pl-10 pr-4 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-black/10 transition-all disabled:opacity-60 disabled:cursor-not-allowed placeholder:text-zinc-400"
                />
              </div>
            </div>

            {/* Password Input */}
            <div className="flex flex-col gap-1.5 text-left">
              <label className="text-[10px] font-bold text-zinc-600 uppercase tracking-wider" htmlFor="login-password">
                Password
              </label>
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400">
                  <Lock className="w-4 h-4" />
                </span>
                <input 
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setErrorMessage(null); }}
                  placeholder="••••••••••••"
                  disabled={isLoading}
                  className="w-full bg-[#EEEEEE]/50 border border-zinc-300 rounded-xl py-3 pl-10 pr-10 text-xs font-semibold text-[#000000] focus:outline-none focus:border-[#000000] focus:ring-2 focus:ring-black/10 transition-all disabled:opacity-60 disabled:cursor-not-allowed placeholder:text-zinc-400"
                />
                <button 
                  type="button" 
                  onClick={() => setShowPassword(!showPassword)}
                  tabIndex={-1}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-[#000000] transition-colors cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {/* Error Message */}
            {errorMessage && (
              <div className="bg-red-50 border border-red-200 rounded-xl p-3.5 flex items-start gap-2.5 text-left">
                <AlertCircle className="text-red-600 w-4 h-4 flex-shrink-0 mt-0.5" />
                <p className="text-red-700 text-xs font-semibold leading-relaxed">{errorMessage}</p>
              </div>
            )}

            {/* Submit Button */}
            <button 
              id="login-submit-btn"
              type="submit"
              disabled={isLoading || !email || !password}
              className="w-full bg-[#000000] text-white font-bold text-xs h-12 rounded-xl hover:bg-zinc-800 transition-all shadow-[0_4px_16px_rgba(0,0,0,0.20)] hover:shadow-[0_6px_22px_rgba(0,0,0,0.28)] flex justify-center items-center gap-2 mt-2 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none hover:-translate-y-0.5 active:translate-y-0 uppercase tracking-widest"
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  {isOffline ? 'Memverifikasi Offline...' : 'Memverifikasi...'}
                </>
              ) : (
                <>
                  Masuk
                  <ArrowRight className="w-4.5 h-4.5" />
                </>
              )}
            </button>
          </form>

          {/* Security note */}
          <div className="flex items-center justify-center gap-1 mt-8 select-none text-zinc-500 text-[9px] font-medium font-sans">
            <span>🔒 Dilindungi Supabase Auth + AES-GCM Offline Encryption</span>
          </div>
        </div>

        {/* Right Side: Brand Showcase Panel */}
        <div className="hidden md:flex flex-col items-center justify-center bg-[#000000] text-white p-10 text-center relative overflow-hidden">
          <div className="relative z-10 flex flex-col items-center space-y-5">
            <img
              src="/fenina-logo.webp"
              alt="Fenina Barbershop Logo"
              className="w-28 h-28 rounded-3xl object-cover border border-[#E6E2D3]/30 shadow-2xl"
            />
            <div className="space-y-2">
              <p className="text-[10px] font-bold uppercase tracking-[0.28em] text-[#E6E2D3]">
                Grooming &amp; Haircut
              </p>
              <h2 className="text-2xl font-extrabold tracking-tight text-white">
                FENINA BARBERSHOP
              </h2>
              <p className="text-xs text-zinc-400 max-w-[220px] leading-relaxed">
                Sistem kasir &amp; manajemen operasional offline-first untuk barbershop modern.
              </p>
            </div>
          </div>
        </div>

      </div>
    </div>
  );
}