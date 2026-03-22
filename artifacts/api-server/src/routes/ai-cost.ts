import { Router } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";

const router = Router();

router.post("/ai/cost-analysis", async (req, res) => {
  try {
    const { items, scheduleRows, period } = req.body as {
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
      period: string;
    };

    const itemsWithCost = items.filter((i) => i.cost !== null && i.margin !== null);

    const periodLabel =
      period === "daily" ? "Günlük"
      : period === "weekly" ? "Haftalık"
      : period === "monthly" ? "Aylık"
      : "Yıllık";

    const itemSummary = itemsWithCost
      .sort((a, b) => (a.margin ?? 0) - (b.margin ?? 0))
      .map(
        (i) =>
          `- ${i.name} (${i.category}): Satış ₺${i.price.toFixed(2)}, Maliyet ₺${i.cost!.toFixed(2)}, Kâr ₺${i.profit!.toFixed(2)}, Marj %${i.margin!.toFixed(1)}`
      )
      .join("\n");

    const scheduleSummary = scheduleRows.length > 0
      ? scheduleRows
          .sort((a, b) => (b.total_revenue ?? 0) - (a.total_revenue ?? 0))
          .slice(0, 15)
          .map(
            (r) =>
              `- ${r.name}: ${r.total_qty} adet, Satış ₺${r.total_revenue.toFixed(2)}${r.total_profit != null ? `, Kâr ₺${r.total_profit.toFixed(2)}` : ""}`
          )
          .join("\n")
      : "Satış verisi yok";

    const systemPrompt = `Sen ÇD Döner restoranının kâr-zarar danışmanı yapay zekasısın. Türkçe konuşuyorsun. Verilen ürün maliyet ve satış verilerini analiz ederek kısa, değerli ve uygulanabilir öneriler sunuyorsun. Her öneriyi madde madde, net ve anlaşılır biçimde yaz. Emoji kullanabilirsin. Öneriler gerçekçi ve döner restoranı bağlamına uygun olmalı.`;

    const userPrompt = `Aşağıdaki veriler için analiz yap ve 4-6 somut öneri sun:

**${periodLabel} Satış Performansı:**
${scheduleSummary}

**Ürün Maliyet Tablosu (düşükten yükseğe marj):**
${itemSummary || "Henüz maliyet girilmemiş ürünler var."}

Şunlara odaklan:
- En yüksek ve en düşük marjlı ürünler
- Çok satılan ama az kâr getiren ürünler
- Fiyat veya maliyet ayarı önerileri
- Dikkat edilmesi gereken riskler
- Kârlılığı artırmak için somut adımlar`;

    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");

    const stream = await openai.chat.completions.create({
      model: "gpt-5-mini",
      max_completion_tokens: 1024,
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
