import React, { useState } from 'react';
import {
  Lock,
  Mail,
  ShieldCheck,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { UserAccount } from '../types/hopeDealers';
import {
  registerWithEmailEcosystem,
  signInWithEmailEcosystem,
  signInWithGoogleEcosystem,
} from '../services/firebaseEcosystem';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: UserAccount) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
}) => {
  const [mode, setMode] = useState<'signin' | 'signup'>('signin');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [volunteerName, setVolunteerName] = useState('');
  const [error, setError] = useState('');
  const [isSigningIn, setIsSigningIn] = useState(false);

  if (!isOpen) return null;

  const handleGoogleEcosystemLogin = async () => {
    setError('');
    setIsSigningIn(true);
    try {
      const account = await signInWithGoogleEcosystem();
      onLoginSuccess(account);
      onClose();
    } catch (err: any) {
      setError(
        err?.message ||
          'Google Sign-In was cancelled or blocked. Please try again or use Email & Password.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setIsSigningIn(true);

    const trimmedEmail = email.trim().toLowerCase();

    try {
      if (mode === 'signup') {
        if (!volunteerName.trim()) {
          setError('Please enter your full name to register.');
          setIsSigningIn(false);
          return;
        }
        if (password.length < 6) {
          setError('Password must be at least 6 characters.');
          setIsSigningIn(false);
          return;
        }
        const newAccount = await registerWithEmailEcosystem(
          trimmedEmail,
          password,
          volunteerName.trim()
        );
        onLoginSuccess(newAccount);
        onClose();
      } else {
        const fbAccount = await signInWithEmailEcosystem(trimmedEmail, password);
        onLoginSuccess(fbAccount);
        onClose();
      }
    } catch (err: any) {
      setError(
        err?.message ||
          'Authentication failed. Please check your credentials or use Google SSO.'
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
      <div className="w-full max-w-md bg-slateDark-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="relative bg-gradient-to-b from-slateDark-950 via-slateDark-900 to-slateDark-900 p-5 border-b border-slate-800 text-center">
          <button
            onClick={onClose}
            className="absolute top-4 right-4 p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 transition"
          >
            <X className="w-4 h-4" />
          </button>
          <img
            src="/hope-dealers-logo.png"
            alt="Hope Dealers — Love • Pray • Serve • Restore"
            className="h-28 w-auto mx-auto object-contain drop-shadow-xl mb-2"
          />
          <h2 className="text-lg font-extrabold text-white">
            Hope Dealers Portal Sign In
          </h2>
          <p className="text-xs text-amber-400 font-semibold">
            Love • Pray • Serve • Restore — Giving the Hopeless Hope
          </p>
        </div>

        {/* Mode Switcher */}
        <div className="p-4 pb-0">
          <div className="grid grid-cols-2 gap-1.5 bg-slateDark-950 p-1.5 rounded-xl border border-slate-800">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition ${
                mode === 'signin'
                  ? 'bg-phoenix-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-4 h-4" />
              <span>Sign In</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 rounded-lg text-xs font-bold transition ${
                mode === 'signup'
                  ? 'bg-phoenix-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>Volunteer Sign Up</span>
            </button>
          </div>
        </div>

        {/* Forms */}
        <div className="p-5 space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-500/15 border border-rose-500/40 text-xs font-semibold text-rose-300">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={isSigningIn}
            onClick={handleGoogleEcosystemLogin}
            className="w-full py-3 px-4 rounded-xl bg-white hover:bg-slate-100 disabled:opacity-50 text-slate-900 font-extrabold text-sm shadow flex items-center justify-center gap-2 transition"
          >
            <ShieldCheck className="w-4 h-4 text-emerald-600" />
            <span>
              {isSigningIn
                ? 'Signing in...'
                : 'Continue with Google (Unified SSO)'}
            </span>
          </button>

          <div className="flex items-center gap-2 text-[11px] text-slate-500">
            <div className="flex-1 h-px bg-slate-800" />
            <span>or email &amp; password</span>
            <div className="flex-1 h-px bg-slate-800" />
          </div>

          <form onSubmit={handleAccountSubmit} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-bold text-slate-300 mb-1.5">
                  Your Full Name
                </label>
                <div className="relative">
                  <UserCheck className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    required
                    value={volunteerName}
                    onChange={(e) => setVolunteerName(e.target.value)}
                    placeholder="Enter your full name"
                    className="w-full pl-10 pr-4 py-3 rounded-xl bg-slateDark-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-phoenix-500"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Enter your email address"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slateDark-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-phoenix-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 mb-1.5">
                Password
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••"
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-slateDark-950 border border-slate-700 text-sm text-white placeholder-slate-500 focus:outline-none focus:border-phoenix-500"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={isSigningIn}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-phoenix-500 to-phoenix-600 hover:from-phoenix-600 hover:to-phoenix-700 disabled:opacity-50 text-white font-extrabold text-sm shadow-lg shadow-phoenix-600/30 transition"
            >
              {isSigningIn
                ? 'Please wait...'
                : mode === 'signup'
                ? 'Create Volunteer Account'
                : 'Sign In to Hope Dealers'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
