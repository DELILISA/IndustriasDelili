import React, { useState } from 'react';
import {
  Download,
  Smartphone,
  Monitor,
  Share,
  PlusSquare,
  MoreVertical,
  Check,
  Copy,
  X,
} from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface PWAInstallButtonProps {
  variant?: 'navbar' | 'login';
}

export const PWAInstallButton: React.FC<PWAInstallButtonProps> = ({ variant = 'navbar' }) => {
  const { isInstallable, isInstalled, isIOS, isAndroid, isInIframe, install } = usePWAInstall();
  const [showGuide, setShowGuide] = useState(false);
  const [copied, setCopied] = useState(false);

  // Suppress install UI if already running in standalone installed mode
  if (isInstalled) {
    return null;
  }

  const handleClick = async () => {
    if (isInstallable) {
      await install();
    } else {
      setShowGuide(true);
    }
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked
    }
  };

  const buttonLabelLogin = isIOS
    ? 'Instalar App en iPhone / iPad'
    : 'Instalar App en este Dispositivo';

  return (
    <>
      {variant === 'login' ? (
        <button
          type="button"
          onClick={handleClick}
          className="w-full bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/40 text-emerald-200 font-semibold py-2.5 px-4 rounded-xl transition-all flex items-center justify-center gap-2 cursor-pointer text-xs sm:text-sm"
        >
          {isIOS ? (
            <Smartphone className="w-4 h-4 text-emerald-400" />
          ) : (
            <Download className="w-4 h-4 text-emerald-400" />
          )}
          <span>{buttonLabelLogin}</span>
        </button>
      ) : (
        <button
          type="button"
          onClick={handleClick}
          title="Instalar aplicación en Web, Android o iOS"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-200 hover:text-white bg-emerald-900/50 hover:bg-emerald-800/70 px-2.5 py-1.5 rounded-lg border border-emerald-700/70 transition-colors shrink-0 cursor-pointer"
        >
          {isIOS ? (
            <Smartphone className="w-3.5 h-3.5 text-emerald-400" />
          ) : (
            <Download className="w-3.5 h-3.5 text-emerald-400" />
          )}
          <span className="hidden sm:inline">Instalar App</span>
          <span className="sm:hidden">App</span>
        </button>
      )}

      {showGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/70 backdrop-blur-xs p-4 no-print">
          <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200 space-y-4 text-slate-900">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
                  {isIOS || isAndroid ? (
                    <Smartphone className="w-5 h-5" />
                  ) : (
                    <Monitor className="w-5 h-5" />
                  )}
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {isIOS
                      ? 'Instalar en iPhone / iPad'
                      : isAndroid
                      ? 'Instalar en Android'
                      : 'Instalar en PC / Mac (Brave, Chrome, Edge)'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Acceso directo sin barra del navegador
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="text-slate-400 hover:text-slate-600 p-1 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {isIOS ? (
              <ol className="space-y-2.5 text-xs text-slate-700">
                <li className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <Share className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <span>
                    1. Abre esta página en <strong>Safari</strong> (en iPhone/iPad Apple requiere Safari para modo app completa) y pulsa <strong>Compartir</strong>.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <PlusSquare className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <span>
                    2. Baja y toca <strong>Agregar a pantalla de inicio</strong>, luego pulsa <strong>Agregar</strong>.
                  </span>
                </li>
              </ol>
            ) : isAndroid ? (
              <ol className="space-y-2.5 text-xs text-slate-700">
                <li className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <MoreVertical className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <span>
                    1. En <strong>Brave</strong> o <strong>Chrome</strong> para Android, toca el menú de tres puntos (<strong>⋮</strong>) en la esquina.
                  </span>
                </li>
                <li className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <Download className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    2. Selecciona <strong>Instalar aplicación</strong> o <strong>Agregar a la pantalla principal</strong>.
                  </span>
                </li>
              </ol>
            ) : (
              <ol className="space-y-2.5 text-xs text-slate-700">
                {isInIframe && (
                  <li className="bg-amber-50 border border-amber-200 text-amber-900 p-3 rounded-xl">
                    Estás viendo una vista previa incrustada. Para instalarla, ábrela en su enlace directo en una pestaña propia (por ejemplo en GitHub Pages).
                  </li>
                )}
                <li className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <MoreVertical className="w-4 h-4 text-indigo-600 shrink-0 mt-0.5" />
                  <span>
                    1. En <strong>Brave</strong>, <strong>Chrome</strong> o <strong>Edge</strong>, abre el menú arriba a la derecha (<strong>☰</strong> o <strong>⋮</strong>).
                  </span>
                </li>
                <li className="flex items-start gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-200/70">
                  <Download className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>
                    2. Entra a <strong>Guardar y compartir</strong> (o <strong>Aplicaciones</strong>) y haz clic en <strong>Instalar página como aplicación…</strong> / <strong>Instalar Industrias Delili S.A.</strong>
                  </span>
                </li>
                <li className="text-[11px] text-slate-500 px-1">
                  En Brave, si el ícono de instalar no aparece en la barra de direcciones, usa el menú <strong>☰ → Guardar y compartir → Instalar página como aplicación</strong>.
                </li>
              </ol>
            )}

            <div className="flex items-center gap-2 pt-1">
              <button
                type="button"
                onClick={handleCopyUrl}
                className="flex-1 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 py-2.5 px-3 text-xs font-semibold text-slate-700 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copied ? 'Enlace copiado' : 'Copiar enlace'}</span>
              </button>
              <button
                type="button"
                onClick={() => setShowGuide(false)}
                className="flex-1 rounded-xl bg-indigo-600 hover:bg-indigo-500 py-2.5 px-3 text-xs font-bold text-white transition-colors cursor-pointer"
              >
                Entendido
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
