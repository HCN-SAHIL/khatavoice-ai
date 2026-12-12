"use client";

import React, { useMemo, useState } from "react";
import {
  ChevronDown,
  ChevronUp,
  IndianRupee,
  MessageCircle,
  Phone,
  Search,
  UserPlus,
  X,
} from "lucide-react";
import { useKhata } from "@/lib/store";
import type { Customer } from "@/types/khata";

export function UdhaarLedger() {
  const {
    customers,
    transactions,
    language,
    t,
    storeName,
    merchantUpi,
    recordPayment,
    addCustomer,
  } = useKhata();

  const [query, setQuery] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [paymentModalCustomer, setPaymentModalCustomer] =
    useState<Customer | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentNote, setPaymentNote] = useState("");

  const [addOpen, setAddOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newBalance, setNewBalance] = useState("");

  const filteredCustomers = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...customers]
      .sort((a, b) => b.balance - a.balance)
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q)
      );
  }, [customers, query]);

  const buildWhatsappUrl = (customer: Customer) => {
    const cleanPhone = customer.phone.replace(/\D/g, "");
    const phoneWithCode =
      cleanPhone.length === 10 ? `91${cleanPhone}` : cleanPhone;
    const recentItems = transactions
      .filter((tx) => tx.customerId === customer.id && tx.type === "UDHAAR")
      .slice(0, 3)
      .flatMap((tx) =>
        tx.items.map((i) => `• ${i.productName} (${i.quantity} ${i.unit}) - ₹${i.lineTotal}`)
      )
      .slice(0, 4);

    const itemsSection =
      recentItems.length > 0 ? `\nRecent items:\n${recentItems.join("\n")}\n` : "\n";

    const msg =
      language === "hi"
        ? `नमस्ते ${customer.name} जी,\n${storeName} की ओर से विनम्र निवेदन है कि आपका ₹${customer.balance.toLocaleString("en-IN")} का उधार बकाया है।${itemsSection}\nUPI द्वारा भुगतान करें: ${merchantUpi}\nधन्यवाद!`
        : `Namaste ${customer.name} ji,\nGentle reminder from ${storeName}: Your pending Udhaar balance is ₹${customer.balance.toLocaleString("en-IN")}.${itemsSection}\nPay easily via UPI: ${merchantUpi}\nThank you!`;

    return `https://wa.me/${phoneWithCode}?text=${encodeURIComponent(msg)}`;
  };

  const openPaymentModal = (customer: Customer) => {
    setPaymentModalCustomer(customer);
    setPaymentAmount(String(customer.balance || ""));
    setPaymentNote("UPI / Cash settlement");
  };

  const handlePaymentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentModalCustomer) return;
    const amt = Number(paymentAmount);
    if (!Number.isFinite(amt) || amt <= 0) return;
    recordPayment(paymentModalCustomer.id, amt, paymentNote);
    setPaymentModalCustomer(null);
  };

  const handleAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    addCustomer({
      name: newName,
      phone: newPhone,
      balance: Number(newBalance) || 0,
    });
    setNewName("");
    setNewPhone("");
    setNewBalance("");
    setAddOpen(false);
  };

  return (
    <section className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t.searchCustomers}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[44px]"
          />
        </div>
        <button
          type="button"
          onClick={() => setAddOpen(true)}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold transition-colors min-h-[44px]"
        >
          <UserPlus className="w-4 h-4" />
          <span>{t.addCustomer}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {filteredCustomers.map((customer) => {
          const isExpanded = expandedId === customer.id;
          const customerTxs = transactions.filter(
            (tx) => tx.customerId === customer.id
          );

          return (
            <div
              key={customer.id}
              className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 shadow-sm flex flex-col justify-between space-y-4"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    {customer.name}
                  </h3>
                  <p className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                    <Phone className="w-3 h-3" />
                    <span>+{customer.phone}</span>
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    {t.lastActivity}:{" "}
                    {new Date(customer.lastTransactionAt).toLocaleDateString(
                      "en-IN",
                      { day: "numeric", month: "short" }
                    )}
                  </p>
                </div>

                <div className="text-right">
                  <span
                    className={`inline-block px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      customer.balance > 0
                        ? "bg-amber-100 text-amber-900"
                        : "bg-emerald-100 text-emerald-800"
                    }`}
                  >
                    {customer.balance > 0 ? t.pendingLabel : t.noPendingDues}
                  </span>
                  <p
                    className={`mt-1 text-xl font-bold tabular-nums ${
                      customer.balance > 0 ? "text-amber-700" : "text-emerald-700"
                    }`}
                  >
                    ₹{customer.balance.toLocaleString("en-IN")}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {customer.balance > 0 && (
                  <>
                    <a
                      href={buildWhatsappUrl(customer)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-semibold transition-colors min-h-[44px]"
                    >
                      <MessageCircle className="w-4 h-4" />
                      <span>{t.sendWhatsapp}</span>
                    </a>
                    <button
                      type="button"
                      onClick={() => openPaymentModal(customer)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-semibold transition-colors min-h-[44px]"
                    >
                      <IndianRupee className="w-4 h-4" />
                      <span>{t.recordPayment}</span>
                    </button>
                  </>
                )}

                <button
                  type="button"
                  onClick={() =>
                    setExpandedId(isExpanded ? null : customer.id)
                  }
                  className="inline-flex items-center justify-center gap-1 px-3 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-semibold min-h-[44px]"
                >
                  <span>{isExpanded ? t.hideHistory : t.viewHistory}</span>
                  {isExpanded ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>
              </div>

              {isExpanded && (
                <div className="pt-3 border-t border-slate-100 space-y-2">
                  {customerTxs.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No transactions recorded yet.
                    </p>
                  ) : (
                    customerTxs.slice(0, 6).map((tx) => (
                      <div
                        key={tx.id}
                        className="rounded-xl bg-slate-50 p-3 border border-slate-100 text-xs space-y-1"
                      >
                        <div className="flex items-center justify-between font-semibold">
                          <span
                            className={
                              tx.type === "PAYMENT"
                                ? "text-emerald-700"
                                : "text-amber-800"
                            }
                          >
                            {tx.type === "PAYMENT" ? "Payment Received" : "Udhaar Added"}
                          </span>
                          <span className="tabular-nums text-slate-900">
                            {tx.type === "PAYMENT" ? "-" : "+"}₹
                            {tx.totalAmount.toLocaleString("en-IN")}
                          </span>
                        </div>
                        {tx.items.length > 0 && (
                          <p className="text-slate-600">
                            {tx.items
                              .map(
                                (i) =>
                                  `${i.quantity} ${i.unit} ${i.productName} (₹${i.lineTotal})`
                              )
                              .join(", ")}
                          </p>
                        )}
                        <p className="text-slate-400">
                          {new Date(tx.createdAt).toLocaleString("en-IN", {
                            day: "numeric",
                            month: "short",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </p>
                      </div>
                    ))
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Record Payment Modal */}
      {paymentModalCustomer && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Record Payment — {paymentModalCustomer.name}
              </h3>
              <button
                type="button"
                onClick={() => setPaymentModalCustomer(null)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <p className="text-sm text-slate-600">
              Current pending balance:{" "}
              <strong className="text-amber-700">
                ₹{paymentModalCustomer.balance.toLocaleString("en-IN")}
              </strong>
            </p>
            <form onSubmit={handlePaymentSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Amount Received (₹)
                </label>
                <input
                  type="number"
                  min="1"
                  step="0.01"
                  required
                  value={paymentAmount}
                  onChange={(e) => setPaymentAmount(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
                <div className="flex gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentAmount(String(paymentModalCustomer.balance))
                    }
                    className="px-2.5 py-1 rounded-lg bg-emerald-50 text-[#0F766E] text-xs font-semibold"
                  >
                    Full (₹{paymentModalCustomer.balance})
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPaymentAmount(
                        String(Math.round(paymentModalCustomer.balance / 2))
                      )
                    }
                    className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold"
                  >
                    50% (₹{Math.round(paymentModalCustomer.balance / 2)})
                  </button>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Note (UPI / Cash)
                </label>
                <input
                  type="text"
                  value={paymentNote}
                  onChange={(e) => setPaymentNote(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setPaymentModalCustomer(null)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold min-h-[44px]"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold min-h-[44px]"
                >
                  Save Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Add Customer Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Add New Khata Customer
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddCustomer} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Customer Name
                </label>
                <input
                  type="text"
                  required
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="e.g. Deepak Joshi"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  WhatsApp Mobile Number
                </label>
                <input
                  type="tel"
                  required
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Opening Udhaar Balance (₹)
                </label>
                <input
                  type="number"
                  min="0"
                  value={newBalance}
                  onChange={(e) => setNewBalance(e.target.value)}
                  placeholder="0"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold min-h-[44px]"
                >
                  {t.cancelBtn}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold min-h-[44px]"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
