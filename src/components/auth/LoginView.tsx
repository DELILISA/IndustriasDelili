import React, { useState } from 'react';
import { useAuth } from '../../context/AuthContext';
import {
  Lock,
  User,
  Eye,
  EyeOff,
  ShieldCheck,
  Factory,
  AlertCircle,
  ArrowRight,
  LogOut,
  RefreshCw,
  Loader2,
} from 'lucide-react';
import { PWAInstallButton } from '../pwa/PWAInstallButton';

export const LoginView: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    accessDenied,
    accessDeniedReason,
    loginWithGoogle,
    loginWithCredentials,
    logout,
  } = useAuth();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isLoadingCredentials, setIsLoadingCredentials] = useState(false);
  const [isLoadingGoogle, setIsLoadingGoogle] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const handleCredentialsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!identifier.trim() || !password) {
      setErrorMessage('Por favor ingrese su usuario o correo y su contraseña.');
      return;
    }

    setIsLoadingCredentials(true);
    setErrorMessage('');
    const res = await loginWithCredentials(identifier.trim(), password);
    setIsLoadingCredentials(false);
    if (!res.ok && res.error) {
      setErrorMessage(res.error);
    }
  };

  const handleGoogleSignIn = async () => {
    setIsLoadingGoogle(true);
    setErrorMessage('');
    const res = await loginWithGoogle();
    setIsLoadingGoogle(false);
    if (!res.ok && res.error) {
      setErrorMessage(res.error);
    }
  };

  const handleSwitchAccount = async () => {
    setIsLoadingGoogle(true);
    setErrorMessage('');
    await logout();
    setIsLoadingGoogle(false);
  };

  const busy = isLoadingCredentials || isLoadingGoogle;

  return (
    <div className="min-h-screen bg-slate-900 flex flex-col justify-center items-center p-4 relative overflow-hidden select-none">
      {/* Background ambient lighting */}
      <div className="absolute top-1/4 -left-20 w-96 h-96 bg-indigo-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 -right-20 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl pointer-events-none" />

      <div className="w-full max-w-md space-y-6 relative z-10">
        {/* Brand Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-gradient-to-br from-indigo-500 to-indigo-700 text-white shadow-xl shadow-indigo-950/60 mb-2 border border-indigo-400/30">
            <Factory className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-black text-white tracking-tight uppercase">
            Industria Delili S.A.
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 font-medium">
            Portal Seguro de Facturación & Control Operativo
          </p>
        </div>

        {/* Login Box */}
        <div className="bg-slate-800/90 border border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-2xl backdrop-blur-md space-y-5">
          <div className="border-b border-slate-700/80 pb-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-indigo-400" />
              <span>Iniciar Sesión</span>
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Ingrese con su usuario y clave asignada, o con su cuenta de Google autorizada.
            </p>
          </div>

          {!authReady ? (
            <div className="py-8 flex flex-col items-center justify-center gap-3 text-slate-300 text-xs">
              <Loader2 className="w-6 h-6 animate-spin text-indigo-400" />
              <span>Verificando sesión segura...</span>
            </div>
          ) : accessDenied ? (
            <div className="space-y-4">
              <div className="bg-rose-500/15 border border-rose-500/30 text-rose-200 text-xs p-3.5 rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-rose-300">Acceso no autorizado</div>
                  <p className="leading-relaxed">{accessDeniedReason}</p>
                  {firebaseUser?.email && (
                    <p className="text-[11px] text-rose-300/80 font-mono pt-1">
                      Cuenta actual: {firebaseUser.email}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  onClick={handleSwitchAccount}
                  disabled={busy}
                  className="flex-1 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-indigo-600/25 transition-all flex items-center justify-center gap-2 cursor-pointer text-xs"
                >
                  <RefreshCw className="w-4 h-4" />
                  <span>Intentar con otro usuario</span>
                </button>
                <button
                  type="button"
                  onClick={() => logout()}
                  className="bg-slate-700 hover:bg-slate-600 text-slate-200 font-semibold py-2.5 px-4 rounded-xl transition-colors flex items-center justify-center gap-1.5 cursor-pointer text-xs"
                >
                  <LogOut className="w-4 h-4" />
                  <span>Salir</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {errorMessage && (
                <div className="bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs p-3 rounded-xl flex items-start gap-2.5">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                  <span>{errorMessage}</span>
                </div>
              )}

              <form onSubmit={handleCredentialsSubmit} className="space-y-3.5">
                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Usuario o Correo:
                  </label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      autoComplete="username"
                      value={identifier}
                      onChange={(e) => setIdentifier(e.target.value)}
                      placeholder="Ej. maria o correo@empresa.com"
                      className="w-full bg-slate-900/80 border border-slate-700 text-white rounded-xl pl-9 pr-3 py-2.5 text-xs sm:text-sm placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                    Contraseña:
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type={showPassword ? 'text' : 'password'}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full bg-slate-900/80 border border-slate-700 text-white rounded-xl pl-9 pr-10 py-2.5 text-xs sm:text-sm placeholder:text-slate-500 focus:outline-none focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white p-1"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className="w-full bg-indigo-600 hover:bg-indigo-500 active:bg-indigo-700 disabled:opacity-50 text-white font-bold py-2.5 px-4 rounded-xl shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer text-xs sm:text-sm"
                >
                  {isLoadingCredentials ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <ArrowRight className="w-4 h-4" />
                  )}
                  <span>{isLoadingCredentials ? 'Verificando acceso...' : 'Ingresar al Sistema'}</span>
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-700" />
                <span className="shrink mx-3 text-[11px] text-slate-400 font-medium">
                  o con cuenta Google
                </span>
                <div className="flex-grow border-t border-slate-700" />
              </div>

              <button
                type="button"
                onClick={handleGoogleSignIn}
                disabled={busy}
                className="w-full bg-white hover:bg-slate-100 active:bg-slate-200 disabled:opacity-60 text-slate-900 font-bold py-2.5 px-4 rounded-xl shadow-md transition-all flex items-center justify-center gap-3 cursor-pointer text-xs sm:text-sm"
              >
                {isLoadingGoogle ? (
                  <Loader2 className="w-4 h-4 animate-spin text-indigo-600" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#4285F4"
                      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                    />
                  </svg>
                )}
                <span>{isLoadingGoogle ? 'Conectando...' : 'Iniciar Sesión con Google'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Install App button on Login screen */}
        <PWAInstallButton variant="login" />

        {/* Security watermark footer */}
        <div className="text-center text-xs text-slate-500 flex items-center justify-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Acceso cifrado en la nube · RUC 15566924-2-2018 DV 44</span>
        </div>
      </div>
    </div>
  );
};
