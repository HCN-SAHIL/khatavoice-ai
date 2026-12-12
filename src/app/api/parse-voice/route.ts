import { NextResponse } from "next/server";
import { deterministicParseVoiceCommand } from "@/lib/voice-parser";
import type {
  Customer,
  ParsedVoiceAction,
  ParsedVoiceItem,
  Product,
  UnitType,
  VoiceIntent,
} from "@/types/khata";

interface ParseRequestBody {
  transcript?: string;
  language?: "en-IN" | "hi-IN";
  products?: Pick<Product, "id" | "name" | "aliases" | "unit" | "price">[];
  customers?: Pick<Customer, "id" | "name" | "phone" | "balance">[];
}

const VALID_INTENTS: VoiceIntent[] = [
  "ADD_UDHAAR",
  "RECORD_CASH_SALE",
  "SETTLE_PAYMENT",
  "UPDATE_STOCK",
];

const VALID_UNITS: UnitType[] = ["kg", "pcs", "L", "pkt"];

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as ParseRequestBody;
    const transcript = body.transcript?.trim() || "";

    if (!transcript) {
      return NextResponse.json(
        { error: "Transcript is required." },
        { status: 400 }
      );
    }

    const products = Array.isArray(body.products) ? body.products : [];
    const customers = Array.isArray(body.customers) ? body.customers : [];

    const apiKey =
      process.env.ADAPTION_API_KEY?.trim() ||
      process.env.OPENAI_API_KEY?.trim() ||
      "";
    const baseUrl = (
      process.env.ADAPTION_BASE_URL?.trim() || "https://api.adaption.ai/v1"
    ).replace(/\/+$/, "");
    const model = process.env.ADAPTION_MODEL?.trim() || "gpt-4o-mini";

    if (apiKey) {
      try {
        const systemPrompt = `You are KhataVoice AI, a smart assistant for Indian kirana store owners.
Parse the merchant's spoken Hinglish/Hindi/English command into strict JSON.

Available Inventory Products:
${JSON.stringify(
  products.map((p) => ({
    id: p.id,
    name: p.name,
    aliases: p.aliases,
    unit: p.unit,
    price: p.price,
  }))
)}

Existing Customers:
${JSON.stringify(
  customers.map((c) => ({ id: c.id, name: c.name, balance: c.balance }))
)}

Return ONLY a valid JSON object with these fields:
{
  "intent": "ADD_UDHAAR" | "RECORD_CASH_SALE" | "SETTLE_PAYMENT" | "UPDATE_STOCK",
  "confidence": number (0 to 1),
  "customerId": string | null,
  "customerName": string | null,
  "isNewCustomer": boolean,
  "paymentAmount": number | null,
  "items": [
    {
      "productId": string | null,
      "productName": string,
      "quantity": number,
      "unit": "kg" | "pcs" | "L" | "pkt",
      "unitPrice": number
    }
  ],
  "summaryEn": string,
  "summaryHi": string
}`;

        const llmRes = await fetch(`${baseUrl}/chat/completions`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${apiKey}`,
          },
          body: JSON.stringify({
            model,
            temperature: 0.1,
            response_format: { type: "json_object" },
            messages: [
              { role: "system", content: systemPrompt },
              {
                role: "user",
                content: `Language hint: ${body.language || "en-IN"}. Command: "${transcript}"`,
              },
            ],
          }),
          signal: AbortSignal.timeout(8000),
        });

        if (llmRes.ok) {
          const data = (await llmRes.json()) as {
            choices?: { message?: { content?: string } }[];
          };
          const content = data.choices?.[0]?.message?.content;
          if (content) {
            const parsed = JSON.parse(content) as Record<string, unknown>;
            const intent: VoiceIntent = VALID_INTENTS.includes(
              parsed.intent as VoiceIntent
            )
              ? (parsed.intent as VoiceIntent)
              : "RECORD_CASH_SALE";

            const rawItems = Array.isArray(parsed.items) ? parsed.items : [];
            const items: ParsedVoiceItem[] = rawItems.map((it) => {
              const obj = it as Record<string, unknown>;
              const matchedProd = products.find(
                (p) =>
                  p.id === obj.productId ||
                  p.name.toLowerCase() ===
                    String(obj.productName || "").toLowerCase()
              );
              const qty = Math.max(0.1, Number(obj.quantity) || 1);
              const unitPrice = Math.max(
                0,
                Number(obj.unitPrice) || matchedProd?.price || 0
              );
              const unit: UnitType = VALID_UNITS.includes(obj.unit as UnitType)
                ? (obj.unit as UnitType)
                : matchedProd?.unit || "pcs";

              return {
                productId: matchedProd?.id || (obj.productId as string | undefined),
                productName:
                  matchedProd?.name || String(obj.productName || "Item"),
                quantity: qty,
                unit,
                unitPrice,
                lineTotal: Math.round(qty * unitPrice * 100) / 100,
                matchedFromStock: Boolean(matchedProd),
              };
            });

            const paymentAmount =
              intent === "SETTLE_PAYMENT"
                ? Math.max(0, Number(parsed.paymentAmount) || 0)
                : undefined;

            const totalAmount =
              intent === "SETTLE_PAYMENT"
                ? paymentAmount || 0
                : items.reduce((sum, i) => sum + i.lineTotal, 0);

            const result: ParsedVoiceAction = {
              intent,
              confidence: Math.min(
                0.99,
                Math.max(0.5, Number(parsed.confidence) || 0.9)
              ),
              transcript,
              customerId: (parsed.customerId as string) || undefined,
              customerName: (parsed.customerName as string) || undefined,
              isNewCustomer: Boolean(parsed.isNewCustomer),
              items,
              totalAmount,
              paymentAmount,
              summaryEn:
                String(parsed.summaryEn || "") ||
                `Parsed ${intent} (₹${totalAmount})`,
              summaryHi:
                String(parsed.summaryHi || "") ||
                `${intent} (₹${totalAmount})`,
              source: "llm",
            };

            return NextResponse.json(result);
          }
        }
      } catch (llmError) {
        console.warn("LLM parse-voice failed, using deterministic fallback:", llmError);
      }
    }

    const fallback = deterministicParseVoiceCommand(
      transcript,
      products,
      customers
    );
    return NextResponse.json(fallback);
  } catch (error) {
    console.error("Error in /api/parse-voice:", error);
    return NextResponse.json(
      { error: "Failed to parse voice command." },
      { status: 500 }
    );
  }
}
