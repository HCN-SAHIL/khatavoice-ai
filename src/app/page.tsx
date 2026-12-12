"use client";

import React, { useRef, useState } from "react";
import {
  BookUser,
  LayoutDashboard,
  PackageSearch,
  RotateCcw,
  X,
} from "lucide-react";
import { AnalyticsOverview } from "@/components/AnalyticsOverview";
import { DashboardKpis } from "@/components/DashboardKpis";
import { ErrorBoundary } from "@/components/ErrorBoundary";
import { InventoryTable } from "@/components/InventoryTable";
import { Navbar } from "@/components/Navbar";
import { UdhaarLedger } from "@/components/UdhaarLedger";
import { VoiceCommandBar } from "@/components/VoiceCommandBar";
import { useKhata } from "@/lib/store";

type ActiveTab = "overview" | "udhaar" | "inventory";

export default function HomePage() {
  const { t, undoEntry, executeUndo, dismissUndo } = useKhata();
  const [activeTab, setActiveTab] = useState<ActiveTab>("overview");
  const [lowStockJump, setLowStockJump] = useState(false);
  const voiceInputRef = useRef<HTMLInputElement | null>(null);

  const handleFocusVoice = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
    voiceInputRef.current?.focus();
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <Navbar onFocusVoice={handleFocusVoice} />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-5 sm:py-7 space-y-6 pb-24">
        <ErrorBoundary>
          <VoiceCommandBar inputRef={voiceInputRef} />
        </ErrorBoundary>

        <ErrorBoundary>
          <DashboardKpis
            onSelectUdhaar={() => setActiveTab("udhaar")}
            onSelectLowStock={() => {
              setLowStockJump(true);
              setActiveTab("inventory");
            }}
          />
        </ErrorBoundary>

        {/* Primary Workspace Navigation Tabs */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          <button
            type="button"
            onClick={() => {
              setLowStockJump(false);
              setActiveTab("overview");
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === "overview"
                ? "bg-[#0F766E] text-white shadow-sm"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <LayoutDashboard className="w-4 h-4" />
            <span>{t.navDashboard}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLowStockJump(false);
              setActiveTab("udhaar");
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === "udhaar"
                ? "bg-[#0F766E] text-white shadow-sm"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <BookUser className="w-4 h-4" />
            <span>{t.navUdhaar}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setLowStockJump(false);
              setActiveTab("inventory");
            }}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-colors whitespace-nowrap min-h-[44px] ${
              activeTab === "inventory"
                ? "bg-[#0F766E] text-white shadow-sm"
                : "bg-white text-slate-700 border border-slate-200 hover:bg-slate-50"
            }`}
          >
            <PackageSearch className="w-4 h-4" />
            <span>{t.navInventory}</span>
          </button>
        </div>

        <ErrorBoundary>
          {activeTab === "overview" && <AnalyticsOverview />}
          {activeTab === "udhaar" && <UdhaarLedger />}
          {activeTab === "inventory" && (
            <InventoryTable
              key={lowStockJump ? "low" : "all"}
              initialLowStockFilter={lowStockJump}
            />
          )}
        </ErrorBoundary>
      </main>

      {/* Undo Toast */}
      {undoEntry && (
        <div className="fixed bottom-5 left-1/2 -translate-x-1/2 z-50 w-[calc(100%-2rem)] max-w-md bg-slate-900 text-white rounded-2xl shadow-2xl px-4 py-3 flex items-center justify-between gap-3 border border-slate-700">
          <p className="text-xs sm:text-sm font-medium truncate">
            Saved: {undoEntry.label}
          </p>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={executeUndo}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>{t.undoBtn}</span>
            </button>
            <button
              type="button"
              onClick={dismissUndo}
              className="p-1 text-slate-400 hover:text-white"
              aria-label="Dismiss notification"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
