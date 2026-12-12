import Link from "next/link";

export default function NotFound() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
      <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 shadow-sm p-6 text-center space-y-4">
        <h2 className="text-2xl font-bold text-slate-900">Page Not Found</h2>
        <p className="text-sm text-slate-600">
          Return to your KhataVoice AI store ledger and dashboard.
        </p>
        <Link
          href="/"
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-xl bg-[#0F766E] text-white font-medium hover:bg-[#115E59] transition-colors min-h-[44px]"
        >
          Back to Store Dashboard
        </Link>
      </div>
    </div>
  );
}
