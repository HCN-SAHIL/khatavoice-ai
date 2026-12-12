import type {
  Customer,
  ParsedVoiceAction,
  ParsedVoiceItem,
  Product,
  UnitType,
  VoiceIntent,
} from "@/types/khata";

const DEVANAGARI_MAP: Record<string, string> = {
  "उधार": "udhaar",
  "खाते": "khate",
  "खाता": "khata",
  "लिख": "likh",
  "दो": "do",
  "चीनी": "chini",
  "शक्कर": "chini",
  "दूध": "doodh",
  "अमूल": "amul",
  "आटा": "atta",
  "नमक": "namak",
  "दाल": "dal",
  "तेल": "oil",
  "चावल": "chawal",
  "चाय": "chai",
  "मैगी": "maggi",
  "बिस्कुट": "biscuit",
  "रुपये": "rupaye",
  "रुपए": "rupaye",
  "जमा": "jama",
  "किए": "kiye",
  "नकद": "cash",
  "कैश": "cash",
  "बेचा": "sold",
  "स्टॉक": "stock",
  "किलो": "kilo",
  "पैकेट": "packet",
  "लीटर": "litre",
  "और": "aur",
  "रमेश": "ramesh",
  "प्रिया": "priya",
  "सुरेश": "suresh",
  "अंजलि": "anjali",
  "विक्रम": "vikram",
};

const NUMBER_WORDS: Record<string, number> = {
  ek: 1,
  one: 1,
  do: 2,
  two: 2,
  teen: 3,
  three: 3,
  char: 4,
  four: 4,
  paanch: 5,
  panch: 5,
  five: 5,
  chhe: 6,
  six: 6,
  saat: 7,
  seven: 7,
  aath: 8,
  eight: 8,
  nau: 9,
  nine: 9,
  das: 10,
  ten: 10,
  aadha: 0.5,
  half: 0.5,
};

function normalizeTranscript(raw: string): string {
  let text = raw.trim();
  for (const [hindi, latin] of Object.entries(DEVANAGARI_MAP)) {
    text = text.replaceAll(hindi, ` ${latin} `);
  }
  return text.replace(/\s+/g, " ").trim();
}

function detectIntent(lower: string): VoiceIntent {
  const hasStock =
    /\b(stock|restock|inventory|add\s+.*\s+to\s+stock|stock\s+mein|godown|kharida)\b/i.test(
      lower
    );
  const hasPayment =
    /\b(jama|paid|pay|settle|settlement|received|wapas|chukta|payment|diya|diye)\b/i.test(
      lower
    ) && !/\b(udhaar|udhar|khate\s+mein)\b/i.test(lower);
  const hasCash =
    /\b(cash|nakad|naqad|becha|sold|counter|upi\s+sale)\b/i.test(lower) &&
    !/\b(udhaar|udhar|khate|credit)\b/i.test(lower);
  const hasUdhaar =
    /\b(udhaar|udhar|khate|khata|credit|likh\s*do|likho|naam\s+pe|baki)\b/i.test(
      lower
    );

  if (hasStock) return "UPDATE_STOCK";
  if (hasPayment) return "SETTLE_PAYMENT";
  if (hasUdhaar) return "ADD_UDHAAR";
  if (hasCash) return "RECORD_CASH_SALE";

  // Fallback heuristics: if "from <name>" or amount without items -> payment
  if (/\b(rupaye|rupees|rs|₹)\b/i.test(lower) && !/\b(at\s*₹|@)\b/i.test(lower)) {
    return "SETTLE_PAYMENT";
  }
  return "RECORD_CASH_SALE";
}

function matchCustomer(
  lower: string,
  customers: Pick<Customer, "id" | "name" | "phone" | "balance">[]
): { customerId?: string; customerName?: string; isNewCustomer?: boolean } {
  // 1. Exact or first-name match against existing customers
  for (const c of customers) {
    const fullLower = c.name.toLowerCase();
    const firstName = fullLower.split(/\s+/)[0];
    if (lower.includes(fullLower) || new RegExp(`\\b${escapeRegex(firstName)}\\b`, "i").test(lower)) {
      return { customerId: c.id, customerName: c.name, isNewCustomer: false };
    }
  }

  // 2. Pattern extraction for a new customer name in Hinglish/English
  const patterns = [
    /^([a-z]+(?:\s+[a-z]+)?)\s+(?:ke\s+khate|ko|ne|ka\s+khata)/i,
    /(?:to|from|for)\s+([a-z]+(?:\s+[a-z]+)?)\s*(?:udhaar|credit|$)/i,
  ];
  for (const pat of patterns) {
    const m = lower.match(pat);
    if (m?.[1]) {
      const candidate = m[1]
        .replace(/\b(add|sold|give|paid|received)\b/gi, "")
        .trim();
      if (candidate.length >= 2) {
        const titleCased = candidate
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
        return { customerName: titleCased, isNewCustomer: true };
      }
    }
  }

  return {};
}

function escapeRegex(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function parseUnit(token?: string): UnitType | undefined {
  if (!token) return undefined;
  const t = token.toLowerCase();
  if (["kg", "kilo", "kilogram", "kilos"].includes(t)) return "kg";
  if (["l", "litre", "liter", "litres", "liters"].includes(t)) return "L";
  if (["pkt", "pkts", "packet", "packets", "pack", "packs"].includes(t))
    return "pkt";
  if (["pc", "pcs", "piece", "pieces", "nos", "unit"].includes(t)) return "pcs";
  return undefined;
}

function scoreProductMatch(
  segmentLower: string,
  product: Pick<Product, "id" | "name" | "aliases" | "unit" | "price">
): number {
  const candidates = [product.name.toLowerCase(), ...product.aliases.map((a) => a.toLowerCase())];
  let best = 0;

  for (const cand of candidates) {
    if (segmentLower.includes(cand)) {
      best = Math.max(best, cand.length + 10);
    } else {
      const words = cand.split(/\s+/).filter((w) => w.length >= 3);
      for (const w of words) {
        if (new RegExp(`\\b${escapeRegex(w)}\\b`, "i").test(segmentLower)) {
          best = Math.max(best, w.length);
        }
      }
    }
  }
  return best;
}

function extractUnitPriceOverride(segment: string): number | undefined {
  const match = segment.match(/(?:at|@|for|mein|rate)\s*(?:₹|rs\.?|rupees?)?\s*(\d+(?:\.\d+)?)/i);
  if (match?.[1]) {
    return Number(match[1]);
  }
  const rupeeTail = segment.match(/(?:₹|rs\.?)\s*(\d+(?:\.\d+)?)/i);
  if (rupeeTail?.[1]) {
    return Number(rupeeTail[1]);
  }
  return undefined;
}

function extractItems(
  normalizedLower: string,
  products: Pick<Product, "id" | "name" | "aliases" | "unit" | "price">[]
): ParsedVoiceItem[] {
  // Split compound clauses by "aur", "and", "," or "&"
  const rawSegments = normalizedLower
    .split(/\s*(?:,|\band\b|\baur\b|&|\+)\s*/i)
    .map((s) => s.trim())
    .filter(Boolean);

  const items: ParsedVoiceItem[] = [];

  for (const seg of rawSegments) {
    // Score each product in catalog against this segment
    let bestProduct: (typeof products)[number] | null = null;
    let bestScore = 0;

    for (const p of products) {
      const score = scoreProductMatch(seg, p);
      if (score > bestScore) {
        bestScore = score;
        bestProduct = p;
      }
    }

    // Extract quantity & unit
    const qtyRegex =
      /(?:^|\s)(\d+(?:\.\d+)?|ek|one|do|two|teen|three|char|four|paanch|panch|five|chhe|six|saat|seven|aath|eight|nau|nine|das|ten|aadha|half)\s*(kg|kilo|kilos|kilogram|l|litre|liter|litres|liters|pkt|pkts|packet|packets|pack|packs|pc|pcs|piece|pieces)?\b/i;

    const cleanedForQty = seg
      .replace(/(?:at|@|for|mein|rate)\s*(?:₹|rs\.?|rupees?)?\s*\d+(?:\.\d+)?/gi, "")
      .replace(/(?:₹|rs\.?)\s*\d+(?:\.\d+)?/gi, "");

    const qtyMatch = cleanedForQty.match(qtyRegex);
    let quantity = 1;
    if (qtyMatch?.[1]) {
      const rawNum = qtyMatch[1].toLowerCase();
      quantity = NUMBER_WORDS[rawNum] ?? Number(rawNum);
      if (!Number.isFinite(quantity) || quantity <= 0) quantity = 1;
    }

    const parsedUnit = parseUnit(qtyMatch?.[2]);
    const priceOverride = extractUnitPriceOverride(seg);

    if (bestProduct && bestScore > 0) {
      const unitPrice = priceOverride ?? bestProduct.price;
      const unit = parsedUnit ?? bestProduct.unit;
      items.push({
        productId: bestProduct.id,
        productName: bestProduct.name,
        quantity,
        unit,
        unitPrice,
        lineTotal: Math.round(quantity * unitPrice * 100) / 100,
        matchedFromStock: true,
      });
    } else {
      // Check if segment looks like an uncatalogued item (e.g. "Add 20 packets Maggi...")
      const stripped = cleanedForQty
        .replace(
          /\b(add|sold|sell|cash|udhaar|udhar|likh|likho|do|de|mein|ke|khate|to|stock|inventory|mein|karo|from|at|packets?|kg|kilo|litres?|pcs)\b/gi,
          " "
        )
        .replace(/\d+(?:\.\d+)?/g, " ")
        .replace(/\s+/g, " ")
        .trim();

      if (stripped.length >= 3 && !/^(ramesh|priya|suresh|anjali|vikram)$/i.test(stripped)) {
        const title = stripped
          .split(/\s+/)
          .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
          .join(" ");
        const unitPrice = priceOverride ?? 20;
        items.push({
          productName: title,
          quantity,
          unit: parsedUnit ?? "pcs",
          unitPrice,
          lineTotal: Math.round(quantity * unitPrice * 100) / 100,
          matchedFromStock: false,
        });
      }
    }
  }

  return items;
}

function extractPaymentAmount(lower: string): number {
  const match =
    lower.match(/(?:₹|rs\.?|rupees?|rupaye)?\s*(\d+(?:\.\d+)?)\s*(?:₹|rs\.?|rupees?|rupaye|jama|paid)?/i);
  if (match?.[1]) {
    const val = Number(match[1]);
    return Number.isFinite(val) && val > 0 ? val : 0;
  }
  return 0;
}

export function deterministicParseVoiceCommand(
  transcript: string,
  products: Pick<Product, "id" | "name" | "aliases" | "unit" | "price">[],
  customers: Pick<Customer, "id" | "name" | "phone" | "balance">[]
): ParsedVoiceAction {
  const normalized = normalizeTranscript(transcript);
  const lower = normalized.toLowerCase();

  const intent = detectIntent(lower);
  const customerMatch = matchCustomer(lower, customers);

  if (intent === "SETTLE_PAYMENT") {
    const amount = extractPaymentAmount(lower);
    const custLabel = customerMatch.customerName || "Customer";
    const confidence = customerMatch.customerId && amount > 0 ? 0.95 : amount > 0 ? 0.84 : 0.65;

    return {
      intent,
      confidence,
      transcript,
      customerId: customerMatch.customerId,
      customerName: customerMatch.customerName,
      isNewCustomer: customerMatch.isNewCustomer,
      items: [],
      totalAmount: amount,
      paymentAmount: amount,
      summaryEn: `Record ₹${amount} payment received from ${custLabel}`,
      summaryHi: `${custLabel} से ₹${amount} का भुगतान दर्ज करें`,
      source: "fallback",
    };
  }

  const items = extractItems(lower, products);
  const totalAmount = items.reduce((sum, item) => sum + item.lineTotal, 0);

  let confidence = 0.72;
  if (items.length > 0 && items.every((i) => i.matchedFromStock)) {
    confidence = 0.93;
  } else if (items.length > 0) {
    confidence = 0.82;
  }
  if (intent === "ADD_UDHAAR" && customerMatch.customerId) {
    confidence = Math.min(0.97, confidence + 0.03);
  }

  const itemsBrief =
    items.map((i) => `${i.quantity} ${i.unit} ${i.productName}`).join(", ") ||
    "custom entry";

  let summaryEn = "";
  let summaryHi = "";

  if (intent === "ADD_UDHAAR") {
    const who = customerMatch.customerName || "Customer";
    summaryEn = `Add ₹${totalAmount} Udhaar to ${who} (${itemsBrief})`;
    summaryHi = `${who} के खाते में ₹${totalAmount} उधार लिखें (${itemsBrief})`;
  } else if (intent === "UPDATE_STOCK") {
    summaryEn = `Restock ${itemsBrief} (Value ₹${totalAmount})`;
    summaryHi = `स्टॉक में जोड़ें: ${itemsBrief} (कीमत ₹${totalAmount})`;
  } else {
    summaryEn = `Record Cash Sale of ₹${totalAmount} (${itemsBrief})`;
    summaryHi = `₹${totalAmount} की नकद बिक्री दर्ज करें (${itemsBrief})`;
  }

  return {
    intent,
    confidence,
    transcript,
    customerId: customerMatch.customerId,
    customerName: customerMatch.customerName,
    isNewCustomer: customerMatch.isNewCustomer,
    items,
    totalAmount,
    summaryEn,
    summaryHi,
    source: "fallback",
  };
}
