"use client";

import React, { useMemo, useState } from "react";
import {
  AlertTriangle,
  Minus,
  PackagePlus,
  Plus,
  Search,
  ShoppingBag,
  X,
} from "lucide-react";
import { useKhata } from "@/lib/store";
import type { UnitType } from "@/types/khata";

interface InventoryTableProps {
  initialLowStockFilter?: boolean;
}

export function InventoryTable({
  initialLowStockFilter = false,
}: InventoryTableProps) {
  const { products, t, adjustProductStock, quickCashSaleProduct, addProduct } =
    useKhata();

  const [query, setQuery] = useState("");
  const [lowStockOnly, setLowStockOnly] = useState(initialLowStockFilter);
  const [addOpen, setAddOpen] = useState(false);

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Groceries");
  const [stock, setStock] = useState("10");
  const [unit, setUnit] = useState<UnitType>("pkt");
  const [price, setPrice] = useState("20");
  const [threshold, setThreshold] = useState("5");

  const filteredProducts = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      const isLow = p.stock <= p.lowStockThreshold;
      if (lowStockOnly && !isLow) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        p.aliases.some((a) => a.toLowerCase().includes(q))
      );
    });
  }, [products, query, lowStockOnly]);

  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    addProduct({
      name,
      category,
      stock: Number(stock) || 0,
      unit,
      price: Number(price) || 0,
      lowStockThreshold: Number(threshold) || 5,
    });
    setName("");
    setStock("10");
    setPrice("20");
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
            placeholder={t.searchProducts}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E] min-h-[44px]"
          />
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1">
            <button
              type="button"
              onClick={() => setLowStockOnly(false)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                !lowStockOnly
                  ? "bg-[#0F766E] text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.allItems}
            </button>
            <button
              type="button"
              onClick={() => setLowStockOnly(true)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                lowStockOnly
                  ? "bg-rose-600 text-white"
                  : "text-slate-600 hover:bg-slate-50"
              }`}
            >
              {t.lowStockOnly}
            </button>
          </div>

          <button
            type="button"
            onClick={() => setAddOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-[#0F766E] hover:bg-[#115E59] text-white text-sm font-semibold min-h-[44px]"
          >
            <PackagePlus className="w-4 h-4" />
            <span>{t.addProduct}</span>
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                <th className="py-3.5 px-4">Item</th>
                <th className="py-3.5 px-4">Price</th>
                <th className="py-3.5 px-4">Stock</th>
                <th className="py-3.5 px-4">Status</th>
                <th className="py-3.5 px-4 text-right">Quick Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {filteredProducts.map((product) => {
                const isLow = product.stock <= product.lowStockThreshold;
                return (
                  <tr
                    key={product.id}
                    className="hover:bg-slate-50/70 transition-colors"
                  >
                    <td className="py-3.5 px-4">
                      <p className="font-semibold text-slate-900">
                        {product.name}
                      </p>
                      <p className="text-xs text-slate-400">
                        {product.category}
                      </p>
                    </td>
                    <td className="py-3.5 px-4 font-semibold text-slate-900 tabular-nums">
                      ₹{product.price}/{product.unit}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => adjustProductStock(product.id, -1)}
                          className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700"
                          aria-label={`Decrease stock for ${product.name}`}
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                        <span className="min-w-[56px] text-center font-bold tabular-nums text-slate-900">
                          {product.stock} {product.unit}
                        </span>
                        <button
                          type="button"
                          onClick={() => adjustProductStock(product.id, 1)}
                          className="w-8 h-8 rounded-lg border border-slate-200 hover:bg-slate-100 flex items-center justify-center text-slate-700"
                          aria-label={`Increase stock for ${product.name}`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      {isLow ? (
                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-semibold">
                          <AlertTriangle className="w-3 h-3" />
                          {t.lowStockBadge}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-semibold">
                          {t.inStockBadge}
                        </span>
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => quickCashSaleProduct(product.id)}
                        disabled={product.stock <= 0}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 text-[#0F766E] text-xs font-semibold transition-colors min-h-[38px]"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>{t.quickCashSale} (1)</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
              {filteredProducts.length === 0 && (
                <tr>
                  <td
                    colSpan={5}
                    className="py-8 text-center text-sm text-slate-500"
                  >
                    No matching products found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Product Modal */}
      {addOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-slate-900">
                Add Inventory Item
              </h3>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddProduct} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Product Name
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Surf Excel 1kg"
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Category
                  </label>
                  <input
                    type="text"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Unit
                  </label>
                  <select
                    value={unit}
                    onChange={(e) => setUnit(e.target.value as UnitType)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
                  >
                    <option value="pkt">pkt</option>
                    <option value="kg">kg</option>
                    <option value="L">L</option>
                    <option value="pcs">pcs</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Stock
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    required
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Price (₹)
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">
                    Alert Below
                  </label>
                  <input
                    type="number"
                    min="1"
                    required
                    value={threshold}
                    onChange={(e) => setThreshold(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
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
                  Add Item
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
