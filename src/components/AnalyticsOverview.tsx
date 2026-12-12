"use client";

import React, { useMemo } from "react";
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Mic,
  Package,
  UserCheck,
} from "lucide-react";
import { useKhata } from "@/lib/store";

export function AnalyticsOverview() {
  const { transactions, customers, products, t } = useKhata();

  const breakdown = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayMs = startOfToday.getTime();

    let cashTotal = 0;
    let udhaarTotal = 0;
    let paymentsTotal = 0;

    for (const tx of transactions) {
      if (new Date(tx.createdAt).getTime() >= todayMs) {
        if (tx.type === "CASH_SALE") cashTotal += tx.totalAmount;
        if (tx.type === "UDHAAR") udhaarTotal += tx.totalAmount;
        if (tx.type === "PAYMENT") paymentsTotal += tx.totalAmount;
      }
    }

    const totalVolume = cashTotal + udhaarTotal || 1;
    const cashPct = Math.round((cashTotal / totalVolume) * 100);
    const udhaarPct = 100 - cashPct;

    return {
      cashTotal,
      udhaarTotal,
      paymentsTotal,
      cashPct,
      udhaarPct,
    };
  }, [transactions]);

  const topDebtors = useMemo(
    () =>
      [...customers]
        .filter((c) => c.balance > 0)
        .sort((a, b) => b.balance - a.balance)
        .slice(0, 4),
    [customers]
  );

  const lowStockItems = useMemo(
    () => products.filter((p) => p.stock <= p.lowStockThreshold),
    [products]
  );

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
      {/* Left: Cash vs Udhaar Breakdown + Watchlists */}
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">
            {t.cashVsUdhaar}
          </h2>

          <div className="h-4 w-full rounded-full bg-slate-100 overflow-hidden flex">
            <div
              className="bg-[#0F766E] transition-all duration-500"
              style={{ width: `${breakdown.cashPct}%` }}
            />
            <div
              className="bg-amber-500 transition-all duration-500"
              style={{ width: `${breakdown.udhaarPct}%` }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3 text-sm">
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                <span className="w-2.5 h-2.5 rounded-full bg-[#0F766E]" />
                <span>Cash Sales ({breakdown.cashPct}%)</span>
              </div>
              <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                ₹{breakdown.cashTotal.toLocaleString("en-IN")}
              </p>
            </div>
            <div className="p-3 rounded-xl bg-amber-50 border border-amber-100">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-amber-800">
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500" />
                <span>Udhaar Credit ({breakdown.udhaarPct}%)</span>
              </div>
              <p className="mt-1 text-lg font-bold text-slate-900 tabular-nums">
                ₹{breakdown.udhaarTotal.toLocaleString("en-IN")}
              </p>
            </div>
          </div>

          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-xs text-slate-600">
            <span>Udhaar Recoveries Today</span>
            <span className="font-bold text-teal-700 tabular-nums">
              ₹{breakdown.paymentsTotal.toLocaleString("en-IN")}
            </span>
          </div>
        </div>

        {/* Top Pending Udhaar + Low Stock Watch */}
        <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="text-sm font-bold text-slate-900">
            Priority Follow-ups
          </h3>
          {topDebtors.map((cust) => (
            <div
              key={cust.id}
              className="flex items-center justify-between text-sm py-1.5 border-b border-slate-100 last:border-0"
            >
              <span className="text-slate-700 font-medium">{cust.name}</span>
              <span className="font-bold text-amber-700 tabular-nums">
                ₹{cust.balance.toLocaleString("en-IN")}
              </span>
            </div>
          ))}
          {lowStockItems.length > 0 && (
            <div className="pt-2">
              <p className="text-xs font-semibold text-rose-700 mb-1.5">
                Restock Soon ({lowStockItems.length})
              </p>
              <div className="flex flex-wrap gap-1.5">
                {lowStockItems.map((item) => (
                  <span
                    key={item.id}
                    className="px-2.5 py-1 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium"
                  >
                    {item.name}: {item.stock} {item.unit}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Recent Activity Feed */}
      <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-bold text-slate-900">
            {t.recentActivity}
          </h2>
          <span className="text-xs font-medium text-slate-500">
            {transactions.length} entries
          </span>
        </div>

        <div className="divide-y divide-slate-100">
          {transactions.slice(0, 10).map((tx) => {
            const isUdhaar = tx.type === "UDHAAR";
            const isPayment = tx.type === "PAYMENT";
            const isStock = tx.type === "STOCK_IN";

            return (
              <div
                key={tx.id}
                className="py-3.5 flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-3">
                  <div
                    className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                      isUdhaar
                        ? "bg-amber-50 text-amber-700"
                        : isPayment
                        ? "bg-teal-50 text-teal-700"
                        : isStock
                        ? "bg-sky-50 text-sky-700"
                        : "bg-emerald-50 text-[#0F766E]"
                    }`}
                  >
                    {isUdhaar ? (
                      <ArrowUpRight className="w-5 h-5" />
                    ) : isPayment ? (
                      <UserCheck className="w-5 h-5" />
                    ) : isStock ? (
                      <Package className="w-5 h-5" />
                    ) : (
                      <Banknote className="w-5 h-5" />
                    )}
                  </div>

                  <div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-sm font-semibold text-slate-900">
                        {isUdhaar
                          ? `Udhaar • ${tx.customerName || "Customer"}`
                          : isPayment
                          ? `Payment • ${tx.customerName || "Customer"}`
                          : isStock
                          ? "Stock Restocked"
                          : "Cash Sale"}
                      </span>
                      {tx.source === "voice" && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-[#0F766E] text-[11px] font-semibold">
                          <Mic className="w-3 h-3" />
                          Voice
                        </span>
                      )}
                    </div>

                    {tx.items.length > 0 && (
                      <p className="text-xs text-slate-600 mt-0.5">
                        {tx.items
                          .map(
                            (i) =>
                              `${i.quantity} ${i.unit} ${i.productName}`
                          )
                          .join(", ")}
                      </p>
                    )}

                    {tx.transcript && (
                      <p className="text-xs text-slate-400 italic mt-0.5">
                        &ldquo;{tx.transcript}&rdquo;
                      </p>
                    )}

                    <p className="text-[11px] text-slate-400 mt-1">
                      {new Date(tx.createdAt).toLocaleString("en-IN", {
                        day: "numeric",
                        month: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span
                    className={`inline-flex items-center gap-0.5 text-sm sm:text-base font-bold tabular-nums ${
                      isUdhaar
                        ? "text-amber-700"
                        : isPayment
                        ? "text-teal-700"
                        : isStock
                        ? "text-sky-700"
                        : "text-emerald-700"
                    }`}
                  >
                    {isPayment && <ArrowDownLeft className="w-3.5 h-3.5" />}
                    ₹{tx.totalAmount.toLocaleString("en-IN")}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
