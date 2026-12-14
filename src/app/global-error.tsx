'use client';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <html lang="tr">
      <body className="bg-[#060d18] text-slate-100 min-h-screen flex items-center justify-center p-6">
        <div className="bg-slate-900/80 border border-red-500/30 rounded-2xl p-8 max-w-md w-full shadow-2xl text-center">
          <h2 className="text-xl font-bold text-white mb-2">Kritik Sistem Hatası</h2>
          <p className="text-sm text-slate-400 mb-6">
            {error?.message || 'Sistem başlatılamadı.'}
          </p>
          <button
            onClick={() => reset()}
            className="w-full py-2.5 px-4 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded-xl"
          >
            Sistemi Yeniden Başlat
          </button>
        </div>
      </body>
    </html>
  );
}
