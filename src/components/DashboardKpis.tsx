"use client";

import React, { useMemo } from "react";
import {
  AlertTriangle,
  IndianRupee,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { useKhata } from "@/lib/store";

interface DashboardKpisProps {
  onSelectLowStock: () => void;
  onSelectUdhaar: () => void;
}

export function DashboardKpis({
  onSelectLowStock,
  onSelectUdhaar,
}: DashboardKpisProps) {
  const { products, customers, transactions, t } = useKhata();

  const metrics = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();

    let cashToday = 0;
    let udhaarToday = 0;

    for (const tx of transactions) {
      const txMs = new Date(tx.createdAt).getTime();
      if (txMs >= todayMs) {
        if (tx.type === "CASH_SALE") cashToday += tx.totalAmount;
        if (tx.type === "UDHAAR") udhaarToday += tx.totalAmount;
        if (tx.type === "PAYMENT") cashToday += tx.totalAmount;
      }
    }

    const totalSalesToday = cashToday + udhaarToday;
    const pendingUdhaar = customers.reduce((sum, c) => sum + c.balance, 0);
    const lowStockCount = products.filter(
      (p) => p.stock <= p.lowStockThreshold
    ).length;

    return {
      totalSalesToday,
      pendingUdhaar,
      cashToday,
      lowStockCount,
    };
  }, [products, customers, transactions]);

  return (
    <section className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm font-medium text-slate-500">
            {t.kpiTodaySales}
          </span>
          <div className="w-9 h-9 rounded-xl bg-emerald-50 text-[#0F766E] flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
          ₹{metrics.totalSalesToday.toLocaleString("en-IN")}
        </p>
        <p className="mt-1 text-xs text-emerald-700 font-medium">
          Cash + Udhaar today
        </p>
      </div>

      <button
        type="button"
        onClick={onSelectUdhaar}
        className="text-left bg-white rounded-2xl border border-slate-200 hover:border-amber-300 p-4 sm:p-5 shadow-sm transition-colors"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm font-medium text-slate-500">
            {t.kpiPendingUdhaar}
          </span>
          <div className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center">
            <Wallet className="w-4 h-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl sm:text-3xl font-bold text-amber-700 tabular-nums">
          ₹{metrics.pendingUdhaar.toLocaleString("en-IN")}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {customers.filter((c) => c.balance > 0).length} customers pending →
        </p>
      </button>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm">
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm font-medium text-slate-500">
            {t.kpiCashCollected}
          </span>
          <div className="w-9 h-9 rounded-xl bg-teal-50 text-teal-700 flex items-center justify-center">
            <IndianRupee className="w-4 h-4" />
          </div>
        </div>
        <p className="mt-2 text-2xl sm:text-3xl font-bold text-slate-900 tabular-nums">
          ₹{metrics.cashToday.toLocaleString("en-IN")}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Sales + Udhaar recoveries
        </p>
      </div>

      <button
        type="button"
        onClick={onSelectLowStock}
        className="text-left bg-white rounded-2xl border border-slate-200 hover:border-rose-300 p-4 sm:p-5 shadow-sm transition-colors"
      >
        <div className="flex items-center justify-between">
          <span className="text-xs sm:text-sm font-medium text-slate-500">
            {t.kpiLowStock}
          </span>
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center ${
              metrics.lowStockCount > 0
                ? "bg-rose-50 text-rose-600"
                : "bg-emerald-50 text-emerald-600"
            }`}
          >
            <AlertTriangle className="w-4 h-4" />
          </div>
        </div>
        <p
          className={`mt-2 text-2xl sm:text-3xl font-bold tabular-nums ${
            metrics.lowStockCount > 0 ? "text-rose-600" : "text-slate-900"
          }`}
        >
          {metrics.lowStockCount}
        </p>
        <p className="mt-1 text-xs text-slate-500">
          {metrics.lowStockCount > 0 ? "Tap to restock items →" : "All shelves stocked"}
        </p>
      </button>
    </section>
  );
}
