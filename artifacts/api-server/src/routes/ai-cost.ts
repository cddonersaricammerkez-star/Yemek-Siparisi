import { Router } from "express";
import OpenAI from "openai";

const router = Router();

function getOpenAI() {
  const baseURL = process.env.AI_INTEGRATIONS_OPENAI_BASE_URL;
  const apiKey = process.env.AI_INTEGRATIONS_OPENAI_API_KEY;
  if (!baseURL || !apiKey) return null;
  return new OpenAI({ baseURL, apiKey });
}

router.post("/ai/cost-analysis", async (req, res) => {
  try {
    const openai = getOpenAI();
    if (!openai) {
      res.status(503).json({ error: "AI entegrasyonu yapılandırılmamış" });
      return;
    }

    const { items, scheduleRows } = req.body as {
      items: Array<{
        name: string;
        category: string;
        price: number;
        cost: number | null;
        margin: number | null;
        profit: number | null;
      }>;
      scheduleRows: Array<{
        name: string;
        category: string | null;
        total_qty: number;
        total_revenue: number;
        total_cost: number | null;
        total_profit: number | null;
      }>;
    };

    const itemsWithCost = items.filter((i) => i.cost !== null);

    const lossItems = itemsWithCost.filter((i) => (i.margin ?? 0) < 0);
    const lowMarginItems = itemsWithCost.filter((i) => (i.margin ?? 0) >= 0 && (i.margin ?? 0) < 20);
    const okItems = itemsWithCost.filter((i) => (i.margin ?? 0) >= 20 && (i.margin ?? 0) < 40);
    const goodItems = itemsWithCost.filter((i) => (i.margin ?? 0) >= 40);

    function productLine(i: typeof itemsWithCost[0], tag: string) {
      return `• [${tag}] ${i.name} (${i.category}): Satış ₺${i.price.toFixed(2)}, Maliyet ₺${i.cost!.toFixed(2)}, Kâr marjı %${i.margin!.toFixed(1)}, Birim kâr ₺${i.profit!.toFixed(2)}`;
    }

    const productLines = [
      lossItems.length > 0 ? "=== ZARAR EDEN ÜRÜNLER ===" : "",
      ...lossItems.map((i) => productLine(i, "ZARAR EDİYOR")),
      lowMarginItems.length > 0 ? "=== ÇOK AZ KÂR EDEN ÜRÜNLER (Marj < %20) ===" : "",
      ...lowMarginItems.map((i) => productLine(i, "ÇOK AZ KÂR")),
      okItems.length > 0 ? "=== ORTA MARJLI ÜRÜNLER (%20-%40) ===" : "",
      ...okItems.map((i) => productLine(i, "ORTA")),
      goodItems.length > 0 ? "=== İYİ MARJLI ÜRÜNLER (>%40) ===" : "",
      ...goodItems.map((i) => productLine(i, "İYİ")),
    ].filter(Boolean).join("\n");

    const salesLines = scheduleRows.length > 0
      ? scheduleRows
          .sort((a, b) => b.total_qty - a.total_qty)
          .map(
            (r) =>
              `• ${r.name}: ${r.total_qty} adet satış, ₺${r.total_revenue.toFixed(2)} ciro${r.total_profit != null ? `, ₺${r.total_profit.toFixed(2)} kâr` : ""}`
          )
          .join("\n")
      : "Henüz satış verisi yok.";

    const systemPrompt = `Sen ÇD Döner restoranının finansal danışmanısın. Türkçe yazıyorsun. Ürünlerin kâr/zarar durumunu NET ve AÇIK şekilde belirt. Özellikle:
- Zarar eden ürünler için "Bu üründen ZARAR EDİYORSUNUZ" gibi uyarı ver
- Çok düşük marjlı ürünler için "Bu üründen çok az kâr ediyorsunuz" de
- İyi marjlı ürünler için "Bu ürün kârlı" tespiti yap
- Her ürün için somut rakam ver (₺ cinsinden önerilen satış fiyatı)
- Kısa, net, uygulanabilir yaz. Dramatik ol — sorun varsa açıkça söyle.`;

    const userPrompt = `Restoran: ÇD Döner

**Aylık Satış Performansı:**
${salesLines}

**Ürün Kâr/Zarar Tablosu:**
${productLines || "Maliyet girilmemiş ürünler var."}

Görevin — ŞUNLARA ÖNCE BAK:
1. 🔴 ZARAR EDEN ÜRÜNLER: Var mı? Varsa "Bu üründen zararda olduğunuzu" açıkça söyle. Fiyatı ne kadar artırmalı?
2. 🟡 ÇOK AZ KÂR EDEN ÜRÜNLER: Marjı %20 altındakiler için "Bu üründen çok az kazanıyorsunuz" de. Ne yapmalı?
3. 🟢 İYİ DURUMDAKI ÜRÜNLER: Kısa olarak tebrik et, varsa fiyat artışı fırsatı göster
4. Satış verisine göre: En çok satılan ama zarar eden/az kâr eden ürün varsa özellikle vurgula — acil müdahale gerektirir
5. Her sorunlu ürün için NET öneri: mevcut fiyat → önerilen fiyat (₺ cinsinden)

ÖNEMLİ: Önce kritik sorunları söyle (zarar, düşük kâr), sonra önerilere geç. Maliyeti girilmemiş ürünler için yorum yapma.`;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const stream = await openai.chat.completions.create({
      model: "gpt-4o-mini",
      max_completion_tokens: 1200,
      messages: [
        { role: "system", content: systemPrompt },
        { role: "user", content: userPrompt },
      ],
      stream: true,
    });

    for await (const chunk of stream) {
      const content = chunk.choices[0]?.delta?.content;
      if (content) {
        res.write(`data: ${JSON.stringify({ content })}\n\n`);
      }
    }

    res.write(`data: ${JSON.stringify({ done: true })}\n\n`);
    res.end();
  } catch (err) {
    console.error("AI cost analysis error:", err);
    if (!res.headersSent) {
      res.status(500).json({ error: "AI analizi yapılamadı" });
    } else {
      res.write(`data: ${JSON.stringify({ error: "AI analizi yapılamadı" })}\n\n`);
      res.end();
    }
  }
});

export default router;
