export type UnitType = "kg" | "pcs" | "L" | "pkt";

export type VoiceIntent =
  | "ADD_UDHAAR"
  | "RECORD_CASH_SALE"
  | "SETTLE_PAYMENT"
  | "UPDATE_STOCK";

export type TransactionType = "UDHAAR" | "CASH_SALE" | "PAYMENT" | "STOCK_IN";

export type LanguageCode = "en" | "hi";

export interface Product {
  id: string;
  name: string;
  aliases: string[];
  category: string;
  stock: number;
  unit: UnitType;
  price: number;
  lowStockThreshold: number;
  updatedAt: string;
}

export interface Customer {
  id: string;
  name: string;
  phone: string;
  upiId?: string;
  balance: number;
  lastTransactionAt: string;
  createdAt: string;
}

export interface TransactionItem {
  id: string;
  productId?: string;
  productName: string;
  quantity: number;
  unit: UnitType;
  unitPrice: number;
  lineTotal: number;
}

export interface Transaction {
  id: string;
  customerId?: string;
  customerName?: string;
  type: TransactionType;
  totalAmount: number;
  items: TransactionItem[];
  transcript?: string;
  intent?: VoiceIntent;
  confidence?: number;
  source: "voice" | "manual";
  note?: string;
  createdAt: string;
}

export interface ParsedVoiceItem {
  productId?: string;
  productName: string;
  quantity: number;
  unit: UnitType;
  unitPrice: number;
  lineTotal: number;
  matchedFromStock: boolean;
}

export interface ParsedVoiceAction {
  intent: VoiceIntent;
  confidence: number;
  transcript: string;
  customerId?: string;
  customerName?: string;
  isNewCustomer?: boolean;
  items: ParsedVoiceItem[];
  totalAmount: number;
  paymentAmount?: number;
  summaryEn: string;
  summaryHi: string;
  source: "llm" | "fallback";
}

export interface StoreStateSnapshot {
  products: Product[];
  customers: Customer[];
  transactions: Transaction[];
}
