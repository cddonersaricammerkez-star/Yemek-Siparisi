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

    const productLines = itemsWithCost
      .sort((a, b) => (b.margin ?? 0) - (a.margin ?? 0))
      .map(
        (i) =>
          `• ${i.name} (${i.category}): Mevcut fiyat ₺${i.price.toFixed(2)}, Maliyet ₺${i.cost!.toFixed(2)}, Kâr marjı %${i.margin!.toFixed(1)}`
      )
      .join("\n");

    const salesLines = scheduleRows.length > 0
      ? scheduleRows
          .sort((a, b) => b.total_qty - a.total_qty)
          .map(
            (r) =>
              `• ${r.name}: ${r.total_qty} adet satış, ₺${r.total_revenue.toFixed(2)} ciro${r.total_profit != null ? `, ₺${r.total_profit.toFixed(2)} kâr` : ""}`
          )
          .join("\n")
      : "Henüz satış verisi yok.";

    const systemPrompt = `Sen ÇD Döner restoranının fiyatlandırma danışmanısın. Türkçe yazıyorsun. Ürün satış verileri ve maliyetlere göre her ürün için SOMUT fiyat önerileri sunuyorsun. Amacın: maksimum satış adedi ile maksimum kârlılığı dengelemek. Her öneride mutlaka rakam ver (₺ cinsinden fiyat önerisi). Kısa, net, uygulanabilir yaz.`;

    const userPrompt = `Restoran: ÇD Döner

**Aylık Satış Performansı (çok satandan az satana):**
${salesLines}

**Ürün Maliyet & Fiyat Tablosu:**
${productLines || "Maliyet girilmemiş ürünler var."}

Görevin:
1. En çok satılan ürünlerin fiyatlarını değerlendir — doğru fiyatlanmış mı?
2. Az satılan ürünler için fiyat indirimi veya promosyon öner
3. Düşük marjlı ürünler için ya fiyat artışı ya da maliyet düşürme öner
4. Her ürün için NET bir fiyat önerisi ver (mevcut fiyat → önerilen fiyat)
5. Hangi ürünleri öne çıkarmak gerektiğini söyle

ÖNEMLİ: Sadece maliyeti girilen ürünler için öneri yap. Her madde kısa ve somut olsun.`;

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
