'use client';

import { useEffect } from 'react';

export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Next.js Uygulama Hatası:', error);
  }, [error]);

  return (
    <div className="min-h-screen bg-[#060d18] text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <div className="bg-slate-900/80 border border-red-500/30 rounded-2xl p-8 max-w-md w-full shadow-2xl backdrop-blur-md">
        <div className="w-12 h-12 bg-red-500/20 text-red-400 rounded-xl flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
          !
        </div>
        <h2 className="text-xl font-bold text-white mb-2">Bir şeyler ters gitti</h2>
        <p className="text-sm text-slate-400 mb-6">
          {error?.message || 'Uygulama çalışırken beklenmeyen bir hata oluştu.'}
        </p>
        <button
          onClick={() => reset()}
          className="w-full py-2.5 px-4 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded-xl transition-colors shadow-lg shadow-sky-500/20"
        >
          Tekrar Dene
        </button>
      </div>
    </div>
  );
}
