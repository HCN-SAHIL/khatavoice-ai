"use client";

import React, { useState } from "react";
import {
  BookOpenCheck,
  Cloud,
  Languages,
  LogIn,
  LogOut,
  RotateCcw,
  Sparkles,
  Store,
  X,
} from "lucide-react";
import { useKhata } from "@/lib/store";

interface NavbarProps {
  onFocusVoice: () => void;
}

export function Navbar({ onFocusVoice }: NavbarProps) {
  const {
    language,
    setLanguage,
    t,
    user,
    cloudReady,
    storeName,
    resetDemoStore,
    signInWithMagicLink,
    signOut,
  } = useKhata();

  const [loginOpen, setLoginOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [authMsg, setAuthMsg] = useState<{ ok: boolean; text: string } | null>(
    null
  );
  const [sending, setSending] = useState(false);

  const handleMagicLink = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSending(true);
    const res = await signInWithMagicLink(email);
    setAuthMsg({ ok: res.ok, text: res.message });
    setSending(false);
  };

  return (
    <>
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#0F766E] text-white flex items-center justify-center shadow-sm">
              <BookOpenCheck className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-lg font-bold tracking-tight text-slate-900">
                  {t.appName}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${
                    user && cloudReady
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-amber-100 text-amber-800"
                  }`}
                >
                  {user && cloudReady ? (
                    <>
                      <Cloud className="w-3 h-3" />
                      {t.cloudConnectedBadge}
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3 h-3" />
                      {t.demoModeBadge}
                    </>
                  )}
                </span>
              </div>
              <p className="text-xs text-slate-500 flex items-center gap-1">
                <Store className="w-3 h-3 text-[#0F766E]" />
                {storeName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={() => setLanguage(language === "en" ? "hi" : "en")}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-sm font-semibold transition-colors min-h-[40px]"
              aria-label="Toggle language between English and Hindi"
            >
              <Languages className="w-4 h-4 text-[#0F766E]" />
              <span>{language === "en" ? "EN / हिंदी" : "हिंदी / EN"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                resetDemoStore();
                onFocusVoice();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-[#0F766E] text-sm font-semibold transition-colors min-h-[40px]"
              title="Reset and launch pre-populated Indian kirana demo data"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t.tryDemoBtn}</span>
              <span className="sm:hidden">{t.resetDemoBtn}</span>
            </button>

            {user ? (
              <button
                type="button"
                onClick={() => void signOut()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-slate-900 text-white text-sm font-medium hover:bg-slate-800 transition-colors min-h-[40px]"
              >
                <LogOut className="w-4 h-4" />
                <span>{t.logoutBtn}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setAuthMsg(null);
                  setLoginOpen(true);
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-medium transition-colors min-h-[40px]"
              >
                <LogIn className="w-4 h-4" />
                <span>{t.loginBtn}</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {loginOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Supabase Merchant Login
              </h3>
              <button
                type="button"
                onClick={() => setLoginOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              {cloudReady
                ? "Enter your email to receive a passwordless Magic Link and sync your khata to PostgreSQL."
                : "Live Demo Mode works immediately with zero login! To enable cloud persistence, configure NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY."}
            </p>
            <form onSubmit={handleMagicLink} className="space-y-3">
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="merchant@kirana.in"
                className="w-full px-4 py-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-[#0F766E] text-sm"
              />
              {authMsg && (
                <div
                  className={`text-xs p-3 rounded-xl border ${
                    authMsg.ok
                      ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                      : "bg-amber-50 border-amber-200 text-amber-800"
                  }`}
                >
                  {authMsg.text}
                </div>
              )}
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setLoginOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 text-sm font-medium min-h-[44px]"
                >
                  Continue in Demo
                </button>
                <button
                  type="submit"
                  disabled={sending}
                  className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] disabled:opacity-60 text-white text-sm font-semibold min-h-[44px]"
                >
                  {sending ? "Sending..." : "Send Magic Link"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
