"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { User } from "@supabase/supabase-js";
import {
  INITIAL_CUSTOMERS,
  INITIAL_PRODUCTS,
  INITIAL_TRANSACTIONS,
} from "@/lib/demo-data";
import { getSupabaseClient, isSupabaseConfigured } from "@/lib/supabase";
import { TRANSLATIONS, type UILanguage } from "@/lib/i18n";
import type {
  Customer,
  ParsedVoiceAction,
  Product,
  StoreStateSnapshot,
  Transaction,
  TransactionItem,
  UnitType,
} from "@/types/khata";

const STORAGE_KEY = "khatavoice_store_v1";

interface UndoEntry {
  label: string;
  snapshot: StoreStateSnapshot;
}

interface KhataContextValue {
  products: Product[];
  customers: Customer[];
  transactions: Transaction[];
  language: UILanguage;
  setLanguage: (lang: UILanguage) => void;
  t: (typeof TRANSLATIONS)["en"] | (typeof TRANSLATIONS)["hi"];
  user: User | null;
  cloudReady: boolean;
  storeName: string;
  merchantUpi: string;
  undoEntry: UndoEntry | null;
  dismissUndo: () => void;
  executeUndo: () => void;
  resetDemoStore: () => void;
  applyParsedVoiceAction: (action: ParsedVoiceAction) => void;
  recordPayment: (customerId: string, amount: number, note?: string) => void;
  addCustomer: (input: { name: string; phone: string; balance?: number }) => Customer;
  addProduct: (input: {
    name: string;
    category: string;
    stock: number;
    unit: UnitType;
    price: number;
    lowStockThreshold: number;
    aliases?: string[];
  }) => void;
  adjustProductStock: (productId: string, delta: number) => void;
  quickCashSaleProduct: (productId: string) => void;
  signInWithMagicLink: (email: string) => Promise<{ ok: boolean; message: string }>;
  signOut: () => Promise<void>;
}

const KhataContext = createContext<KhataContextValue | null>(null);

function makeId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function getDefaultSnapshot(): StoreStateSnapshot {
  return {
    products: INITIAL_PRODUCTS,
    customers: INITIAL_CUSTOMERS,
    transactions: INITIAL_TRANSACTIONS,
  };
}

export function KhataProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [transactions, setTransactions] = useState<Transaction[]>(INITIAL_TRANSACTIONS);
  const [hydrated, setHydrated] = useState(false);
  const [language, setLanguage] = useState<UILanguage>("en");
  const [user, setUser] = useState<User | null>(null);
  const [undoEntry, setUndoEntry] = useState<UndoEntry | null>(null);

  const storeName =
    process.env.NEXT_PUBLIC_STORE_NAME || "Gupta Kirana & General Store";
  const merchantUpi =
    process.env.NEXT_PUBLIC_MERCHANT_UPI || "guptakirana@okicici";

  // Load persisted local state on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as StoreStateSnapshot;
        if (
          Array.isArray(parsed.products) &&
          Array.isArray(parsed.customers) &&
          Array.isArray(parsed.transactions)
        ) {
          setProducts(parsed.products);
          setCustomers(parsed.customers);
          setTransactions(parsed.transactions);
        }
      }
    } catch {
      // Ignore storage errors
    } finally {
      setHydrated(true);
    }
  }, []);

  // Persist local state
  useEffect(() => {
    if (!hydrated) return;
    try {
      const snapshot: StoreStateSnapshot = { products, customers, transactions };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
    } catch {
      // Ignore quota errors
    }
  }, [products, customers, transactions, hydrated]);

  // Auto-dismiss undo toast after 8 seconds
  useEffect(() => {
    if (!undoEntry) return;
    const timer = setTimeout(() => setUndoEntry(null), 8000);
    return () => clearTimeout(timer);
  }, [undoEntry]);

  // Optional Supabase auth listener
  useEffect(() => {
    const supabase = getSupabaseClient();
    if (!supabase) return;

    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session?.user ?? null);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  const captureSnapshot = useCallback(
    (): StoreStateSnapshot => ({
      products: products.map((p) => ({ ...p, aliases: [...p.aliases] })),
      customers: customers.map((c) => ({ ...c })),
      transactions: transactions.map((tx) => ({
        ...tx,
        items: tx.items.map((it) => ({ ...it })),
      })),
    }),
    [products, customers, transactions]
  );

  const syncTransactionToSupabase = useCallback(
    async (tx: Transaction) => {
      const supabase = getSupabaseClient();
      if (!supabase || !user) return;
      try {
        await supabase.from("transactions").insert({
          user_id: user.id,
          customer_name: tx.customerName || null,
          type: tx.type,
          total_amount: tx.totalAmount,
          transcript: tx.transcript || null,
          intent: tx.intent || null,
          confidence: tx.confidence ?? null,
          source: tx.source,
          note: tx.note || null,
        });
      } catch (err) {
        console.warn("Supabase background sync skipped:", err);
      }
    },
    [user]
  );

  const resetDemoStore = useCallback(() => {
    const defaults = getDefaultSnapshot();
    setProducts(defaults.products);
    setCustomers(defaults.customers);
    setTransactions(defaults.transactions);
    setUndoEntry(null);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(defaults));
    } catch {
      // Ignore
    }
  }, []);

  const executeUndo = useCallback(() => {
    if (!undoEntry) return;
    setProducts(undoEntry.snapshot.products);
    setCustomers(undoEntry.snapshot.customers);
    setTransactions(undoEntry.snapshot.transactions);
    setUndoEntry(null);
  }, [undoEntry]);

  const dismissUndo = useCallback(() => setUndoEntry(null), []);

  const addCustomer = useCallback(
    (input: { name: string; phone: string; balance?: number }): Customer => {
      const now = new Date().toISOString();
      const created: Customer = {
        id: makeId("cust"),
        name: input.name.trim(),
        phone: input.phone.replace(/\D/g, "") || "919800000000",
        balance: Number(input.balance) || 0,
        lastTransactionAt: now,
        createdAt: now,
      };
      setCustomers((prev) => [created, ...prev]);
      return created;
    },
    []
  );

  const addProduct = useCallback(
    (input: {
      name: string;
      category: string;
      stock: number;
      unit: UnitType;
      price: number;
      lowStockThreshold: number;
      aliases?: string[];
    }) => {
      const now = new Date().toISOString();
      const newProd: Product = {
        id: makeId("prod"),
        name: input.name.trim(),
        aliases:
          input.aliases && input.aliases.length > 0
            ? input.aliases
            : [input.name.trim().toLowerCase()],
        category: input.category.trim() || "Groceries",
        stock: Math.max(0, Number(input.stock) || 0),
        unit: input.unit,
        price: Math.max(0, Number(input.price) || 0),
        lowStockThreshold: Math.max(1, Number(input.lowStockThreshold) || 5),
        updatedAt: now,
      };
      setProducts((prev) => [newProd, ...prev]);
    },
    []
  );

  const adjustProductStock = useCallback(
    (productId: string, delta: number) => {
      const now = new Date().toISOString();
      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? { ...p, stock: Math.max(0, Math.round((p.stock + delta) * 100) / 100), updatedAt: now }
            : p
        )
      );
    },
    []
  );

  const quickCashSaleProduct = useCallback(
    (productId: string) => {
      const product = products.find((p) => p.id === productId);
      if (!product) return;

      const snapshot = captureSnapshot();
      const now = new Date().toISOString();

      setProducts((prev) =>
        prev.map((p) =>
          p.id === productId
            ? { ...p, stock: Math.max(0, p.stock - 1), updatedAt: now }
            : p
        )
      );

      const newTx: Transaction = {
        id: makeId("tx"),
        type: "CASH_SALE",
        totalAmount: product.price,
        items: [
          {
            id: makeId("txi"),
            productId: product.id,
            productName: product.name,
            quantity: 1,
            unit: product.unit,
            unitPrice: product.price,
            lineTotal: product.price,
          },
        ],
        source: "manual",
        note: "Quick counter sale",
        createdAt: now,
      };

      setTransactions((prev) => [newTx, ...prev]);
      setUndoEntry({
        label: `Quick cash sale: 1 ${product.name} (₹${product.price})`,
        snapshot,
      });
      void syncTransactionToSupabase(newTx);
    },
    [products, captureSnapshot, syncTransactionToSupabase]
  );

  const recordPayment = useCallback(
    (customerId: string, amount: number, note?: string) => {
      if (amount <= 0) return;
      const customer = customers.find((c) => c.id === customerId);
      if (!customer) return;

      const snapshot = captureSnapshot();
      const now = new Date().toISOString();

      setCustomers((prev) =>
        prev.map((c) =>
          c.id === customerId
            ? {
                ...c,
                balance: Math.max(0, Math.round((c.balance - amount) * 100) / 100),
                lastTransactionAt: now,
              }
            : c
        )
      );

      const tx: Transaction = {
        id: makeId("tx"),
        customerId: customer.id,
        customerName: customer.name,
        type: "PAYMENT",
        totalAmount: amount,
        items: [],
        source: "manual",
        note: note || "Udhaar payment received",
        createdAt: now,
      };

      setTransactions((prev) => [tx, ...prev]);
      setUndoEntry({
        label: `Payment ₹${amount} from ${customer.name}`,
        snapshot,
      });
      void syncTransactionToSupabase(tx);
    },
    [customers, captureSnapshot, syncTransactionToSupabase]
  );

  const applyParsedVoiceAction = useCallback(
    (action: ParsedVoiceAction) => {
      const snapshot = captureSnapshot();
      const now = new Date().toISOString();

      let resolvedCustomerId = action.customerId;
      let resolvedCustomerName = action.customerName;

      if (action.intent === "SETTLE_PAYMENT") {
        const payAmt = action.paymentAmount ?? action.totalAmount ?? 0;
        let targetCust = customers.find(
          (c) =>
            c.id === resolvedCustomerId ||
            (resolvedCustomerName &&
              c.name.toLowerCase().includes(resolvedCustomerName.toLowerCase()))
        );

        if (!targetCust && resolvedCustomerName) {
          targetCust = {
            id: makeId("cust"),
            name: resolvedCustomerName,
            phone: "919800000000",
            balance: 0,
            lastTransactionAt: now,
            createdAt: now,
          };
          setCustomers((prev) => [targetCust!, ...prev]);
        } else if (targetCust) {
          const cid = targetCust.id;
          setCustomers((prev) =>
            prev.map((c) =>
              c.id === cid
                ? {
                    ...c,
                    balance: Math.max(0, Math.round((c.balance - payAmt) * 100) / 100),
                    lastTransactionAt: now,
                  }
                : c
            )
          );
        }

        const tx: Transaction = {
          id: makeId("tx"),
          customerId: targetCust?.id,
          customerName: targetCust?.name || resolvedCustomerName || "Customer",
          type: "PAYMENT",
          totalAmount: payAmt,
          items: [],
          transcript: action.transcript,
          intent: action.intent,
          confidence: action.confidence,
          source: "voice",
          createdAt: now,
        };
        setTransactions((prev) => [tx, ...prev]);
        setUndoEntry({ label: action.summaryEn, snapshot });
        void syncTransactionToSupabase(tx);
        return;
      }

      // Build transaction items and update products
      const txItems: TransactionItem[] = action.items.map((item) => ({
        id: makeId("txi"),
        productId: item.productId,
        productName: item.productName,
        quantity: item.quantity,
        unit: item.unit,
        unitPrice: item.unitPrice,
        lineTotal: item.lineTotal,
      }));

      setProducts((prev) => {
        const next = prev.map((p) => ({ ...p }));
        for (const item of action.items) {
          const idx = next.findIndex(
            (p) =>
              p.id === item.productId ||
              p.name.toLowerCase() === item.productName.toLowerCase()
          );
          if (idx >= 0) {
            const delta =
              action.intent === "UPDATE_STOCK" ? item.quantity : -item.quantity;
            next[idx] = {
              ...next[idx],
              stock: Math.max(
                0,
                Math.round((next[idx].stock + delta) * 100) / 100
              ),
              price:
                action.intent === "UPDATE_STOCK" && item.unitPrice > 0
                  ? item.unitPrice
                  : next[idx].price,
              updatedAt: now,
            };
          } else if (action.intent === "UPDATE_STOCK") {
            next.unshift({
              id: makeId("prod"),
              name: item.productName,
              aliases: [item.productName.toLowerCase()],
              category: "Groceries",
              stock: item.quantity,
              unit: item.unit,
              price: item.unitPrice || 20,
              lowStockThreshold: 5,
              updatedAt: now,
            });
          }
        }
        return next;
      });

      const txType =
        action.intent === "ADD_UDHAAR"
          ? "UDHAAR"
          : action.intent === "UPDATE_STOCK"
          ? "STOCK_IN"
          : "CASH_SALE";

      if (action.intent === "ADD_UDHAAR") {
        const existing = customers.find(
          (c) =>
            c.id === resolvedCustomerId ||
            (resolvedCustomerName &&
              c.name.toLowerCase().includes(resolvedCustomerName.toLowerCase()))
        );
        if (existing) {
          resolvedCustomerId = existing.id;
          resolvedCustomerName = existing.name;
          setCustomers((prev) =>
            prev.map((c) =>
              c.id === existing.id
                ? {
                    ...c,
                    balance:
                      Math.round((c.balance + action.totalAmount) * 100) / 100,
                    lastTransactionAt: now,
                  }
                : c
            )
          );
        } else {
          const newCust: Customer = {
            id: makeId("cust"),
            name: resolvedCustomerName || "Walk-in Credit Customer",
            phone: "919800000000",
            balance: action.totalAmount,
            lastTransactionAt: now,
            createdAt: now,
          };
          resolvedCustomerId = newCust.id;
          resolvedCustomerName = newCust.name;
          setCustomers((prev) => [newCust, ...prev]);
        }
      }

      const tx: Transaction = {
        id: makeId("tx"),
        customerId: resolvedCustomerId,
        customerName: resolvedCustomerName,
        type: txType,
        totalAmount: action.totalAmount,
        items: txItems,
        transcript: action.transcript,
        intent: action.intent,
        confidence: action.confidence,
        source: "voice",
        createdAt: now,
      };

      setTransactions((prev) => [tx, ...prev]);
      setUndoEntry({ label: action.summaryEn, snapshot });
      void syncTransactionToSupabase(tx);
    },
    [customers, captureSnapshot, syncTransactionToSupabase]
  );

  const signInWithMagicLink = useCallback(async (email: string) => {
    const supabase = getSupabaseClient();
    if (!supabase) {
      return {
        ok: false,
        message:
          "Supabase env vars are not set yet. You are running in zero-config Live Demo Mode — add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY to enable cloud login.",
      };
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo:
          typeof window !== "undefined" ? window.location.origin : undefined,
      },
    });
    if (error) {
      return { ok: false, message: error.message };
    }
    return {
      ok: true,
      message: "Magic link sent! Check your email inbox to sign in.",
    };
  }, []);

  const signOut = useCallback(async () => {
    const supabase = getSupabaseClient();
    if (!supabase) return;
    await supabase.auth.signOut();
    setUser(null);
  }, []);

  const t = useMemo(() => TRANSLATIONS[language], [language]);

  const value: KhataContextValue = {
    products,
    customers,
    transactions,
    language,
    setLanguage,
    t,
    user,
    cloudReady: isSupabaseConfigured,
    storeName,
    merchantUpi,
    undoEntry,
    dismissUndo,
    executeUndo,
    resetDemoStore,
    applyParsedVoiceAction,
    recordPayment,
    addCustomer,
    addProduct,
    adjustProductStock,
    quickCashSaleProduct,
    signInWithMagicLink,
    signOut,
  };

  return <KhataContext.Provider value={value}>{children}</KhataContext.Provider>;
}

export function useKhata() {
  const ctx = useContext(KhataContext);
  if (!ctx) {
    throw new Error("useKhata must be used inside KhataProvider");
  }
  return ctx;
}
