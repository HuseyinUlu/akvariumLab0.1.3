import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen bg-[#060d18] text-slate-100 flex flex-col items-center justify-center p-6 text-center">
      <div className="bg-slate-900/80 border border-slate-700/60 rounded-2xl p-8 max-w-md w-full shadow-2xl backdrop-blur-md">
        <h1 className="text-5xl font-black text-sky-400 mb-2">404</h1>
        <h2 className="text-xl font-bold text-white mb-2">Sayfa Bulunamadı</h2>
        <p className="text-sm text-slate-400 mb-6">
          Aradığınız sayfa mevcut değil veya taşınmış olabilir.
        </p>
        <Link
          href="/"
          className="inline-block py-2.5 px-6 bg-sky-500 hover:bg-sky-400 text-slate-950 font-semibold rounded-xl transition-colors shadow-lg shadow-sky-500/20"
        >
          Ana Sayfaya Dön
        </Link>
      </div>
    </div>
  );
}
