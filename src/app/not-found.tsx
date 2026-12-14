import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-[#f2f2f2] px-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-lg shadow-sm p-8 text-center space-y-4">
        <div className="inline-flex items-center justify-center w-12 h-12 rounded-lg bg-[#0f172a] text-[#f5c518] font-extrabold text-lg border border-amber-400">
          GW
        </div>
        <h1 className="text-xl font-bold text-slate-900">Page Not Found (404)</h1>
        <p className="text-sm text-slate-600">
          The page you are looking for does not exist or has been moved.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-4 py-2 text-sm font-medium text-white bg-[#286090] hover:bg-[#204d74] rounded transition-colors"
        >
          Back to Dashboard
        </Link>
      </div>
    </div>
  );
}
