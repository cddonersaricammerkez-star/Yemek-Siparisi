import { useState, useEffect, useCallback, useRef } from "react";
import { TrendingUp, TrendingDown, Minus, Save, RefreshCw, DollarSign, PackageOpen, CalendarDays, Sparkles, Bot, RotateCcw, ChevronDown, ChevronUp, Tag } from "lucide-react";
import { PinProtected } from "@/components/pin-screen";
import { useRestaurant } from "@/context/RestaurantContext";

const API = "/api";


interface MenuItem {
  id: number;
  name: string;
  price: number;
  category: string;
  available: boolean;
  cost: number | null;
}

function formatCurrency(v: number) {
  return v.toLocaleString("tr-TR", { style: "currency", currency: "TRY", minimumFractionDigits: 2 });
}

function MarginBadge({ margin }: { margin: number | null }) {
  if (margin === null) return <span className="text-xs text-muted-foreground">—</span>;
  const color =
    margin >= 60 ? "text-green-600 dark:text-green-400 bg-green-100 dark:bg-green-900/30"
    : margin >= 35 ? "text-amber-600 dark:text-amber-400 bg-amber-100 dark:bg-amber-900/30"
    : "text-red-600 dark:text-red-400 bg-red-100 dark:bg-red-900/30";
  const Icon = margin >= 60 ? TrendingUp : margin >= 35 ? Minus : TrendingDown;
  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-bold ${color}`}>
      <Icon className="w-3 h-3" />
      %{margin.toFixed(1)}
    </span>
  );
}

function CategoryTable({
  category,
  items,
  costs,
  onCostChange,
  onSave,
  saving,
}: {
  category: string;
  items: MenuItem[];
  costs: Record<number, string>;
  onCostChange: (id: number, val: string) => void;
  onSave: (id: number) => void;
  saving: Record<number, boolean>;
}) {
  const rows = items.map((item) => {
    const costStr = costs[item.id] ?? (item.cost != null ? String(item.cost) : "");
    const costNum = parseFloat(costStr.replace(",", "."));
    const validCost = !isNaN(costNum) && costNum >= 0;
    const profit = validCost ? item.price - costNum : null;
    const margin = validCost && item.price > 0 ? ((item.price - costNum) / item.price) * 100 : null;
    return { item, costStr, costNum, validCost, profit, margin };
  });

  const itemsWithCost = rows.filter((r) => r.validCost && r.profit !== null);
  const totalRevenue = itemsWithCost.reduce((s, r) => s + r.item.price, 0);
  const totalCost = itemsWithCost.reduce((s, r) => s + r.costNum, 0);
  const totalProfit = totalRevenue - totalCost;
  const avgMargin =
    itemsWithCost.length > 0
      ? itemsWithCost.reduce((s, r) => s + (r.margin ?? 0), 0) / itemsWithCost.length
      : null;

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
      <div className="flex items-center justify-between px-5 py-4 border-b border-border bg-secondary/30">
        <h3 className="font-bold text-foreground text-base flex items-center gap-2">
          <PackageOpen className="w-4 h-4 text-orange-500" />
          {category}
          <span className="text-xs font-normal text-muted-foreground ml-1">({items.length} ürün)</span>
        </h3>
        {avgMargin !== null && (
          <div className="flex items-center gap-3 text-xs text-muted-foreground">
            <span>Ort. Marj: <MarginBadge margin={avgMargin} /></span>
            <span className="hidden sm:inline">Toplam Kâr: <span className="font-semibold text-green-600">{formatCurrency(totalProfit)}</span></span>
          </div>
        )}
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border bg-secondary/20">
              <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">Ürün Adı</th>
              <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-32">Satış Fiyatı</th>
              <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-40">Maliyet (₺)</th>
              <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-28">Kâr</th>
              <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-28">Kâr Marjı</th>
              <th className="text-center text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-20">Kaydet</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {rows.map(({ item, costStr, profit, margin }) => (
              <tr key={item.id} className="hover:bg-secondary/30 transition-colors">
                <td className="px-5 py-3.5 align-middle">
                  <span className={`font-medium ${!item.available ? "text-muted-foreground line-through" : "text-foreground"}`}>
                    {item.name}
                  </span>
                  {!item.available && (
                    <span className="ml-2 text-xs text-red-500">(Pasif)</span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-right align-middle font-semibold text-foreground">
                  {formatCurrency(item.price)}
                </td>
                <td className="px-4 py-3.5 text-right align-middle">
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={costStr}
                    onChange={(e) => onCostChange(item.id, e.target.value)}
                    onKeyDown={(e) => e.key === "Enter" && onSave(item.id)}
                    placeholder="0.00"
                    className="w-28 text-right border border-border rounded-lg px-3 py-1.5 text-sm bg-background text-foreground focus:outline-none focus:ring-2 focus:ring-orange-400 focus:border-orange-400 transition"
                  />
                </td>
                <td className="px-4 py-3.5 text-right align-middle">
                  {profit !== null ? (
                    <span className={`font-semibold ${profit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-500"}`}>
                      {formatCurrency(profit)}
                    </span>
                  ) : (
                    <span className="text-muted-foreground text-xs">—</span>
                  )}
                </td>
                <td className="px-4 py-3.5 text-right align-middle">
                  <MarginBadge margin={margin} />
                </td>
                <td className="px-4 py-3.5 text-center align-middle">
                  <button
                    onClick={() => onSave(item.id)}
                    disabled={saving[item.id]}
                    title="Kaydet"
                    className="w-8 h-8 flex items-center justify-center mx-auto rounded-lg bg-orange-500 hover:bg-orange-600 text-white transition disabled:opacity-50"
                  >
                    {saving[item.id] ? (
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Save className="w-3.5 h-3.5" />
                    )}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
          {itemsWithCost.length > 0 && (
            <tfoot>
              <tr className="border-t-2 border-border bg-secondary/40">
                <td className="px-5 py-3 text-xs font-bold text-muted-foreground uppercase tracking-wide" colSpan={1}>
                  Kategori Toplamı ({itemsWithCost.length} ürün)
                </td>
                <td className="px-4 py-3 text-right font-bold text-foreground">{formatCurrency(totalRevenue)}</td>
                <td className="px-4 py-3 text-right font-bold text-red-600 dark:text-red-400">{formatCurrency(totalCost)}</td>
                <td className="px-4 py-3 text-right font-bold text-green-600 dark:text-green-400">{formatCurrency(totalProfit)}</td>
                <td className="px-4 py-3 text-right">
                  <MarginBadge margin={avgMargin} />
                </td>
                <td />
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </div>
  );
}


type ScheduleRow = {
  name: string;
  menu_item_id: number;
  total_qty: number;
  total_revenue: number;
  cost: number | null;
  category: string | null;
  total_cost: number | null;
  total_profit: number | null;
};

type Period = "daily" | "weekly" | "monthly" | "yearly";
const PERIODS: { key: Period; label: string }[] = [
  { key: "daily", label: "Günlük" },
  { key: "weekly", label: "Haftalık" },
  { key: "monthly", label: "Aylık" },
  { key: "yearly", label: "Yıllık" },
];

function CostSchedule() {
  const [period, setPeriod] = useState<Period>("daily");
  const [rows, setRows] = useState<ScheduleRow[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchSchedule = useCallback(async (p: Period) => {
    setLoading(true);
    try {
      const res = await fetch(`${API}/admin/cost-schedule?period=${p}`);
      const data = await res.json();
      setRows(Array.isArray(data) ? data : []);
    } catch {
      setRows([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchSchedule(period); }, [period, fetchSchedule]);

  const totalRevenue = rows.reduce((s, r) => s + (r.total_revenue ?? 0), 0);
  const totalCost = rows.every((r) => r.total_cost === null) ? null : rows.reduce((s, r) => s + (r.total_cost ?? 0), 0);
  const totalProfit = totalCost !== null ? totalRevenue - totalCost : null;
  const totalQty = rows.reduce((s, r) => s + (r.total_qty ?? 0), 0);

  return (
    <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-sm">
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 px-5 py-4 border-b border-border bg-secondary/30">
        <h3 className="font-bold text-foreground flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-orange-500" />
          Maliyet Çizelgesi
        </h3>
        <div className="flex gap-1 bg-secondary rounded-xl p-1">
          {PERIODS.map(({ key, label }) => (
            <button
              key={key}
              onClick={() => setPeriod(key)}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold transition-all ${
                period === key
                  ? "bg-orange-500 text-white shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
          <RefreshCw className="w-4 h-4 animate-spin mr-2" /> Yükleniyor…
        </div>
      ) : rows.length === 0 ? (
        <div className="flex items-center justify-center h-32 text-muted-foreground text-sm">
          Bu dönemde sipariş bulunmuyor.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border bg-secondary/20">
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3">Ürün Adı</th>
                <th className="text-left text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 hidden sm:table-cell">Kategori</th>
                <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-20">Adet</th>
                <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-32">Satış Tutarı</th>
                <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-4 py-3 w-32">Maliyet</th>
                <th className="text-right text-xs font-bold text-muted-foreground uppercase tracking-wide px-5 py-3 w-32">Kâr</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map((row, i) => (
                <tr key={i} className="hover:bg-secondary/30 transition-colors">
                  <td className="px-5 py-3 align-middle font-medium text-foreground">{row.name}</td>
                  <td className="px-4 py-3 align-middle text-muted-foreground text-xs hidden sm:table-cell">{row.category ?? "—"}</td>
                  <td className="px-4 py-3 align-middle text-right font-semibold text-foreground">{row.total_qty}</td>
                  <td className="px-4 py-3 align-middle text-right font-semibold text-foreground">{formatCurrency(row.total_revenue)}</td>
                  <td className="px-4 py-3 align-middle text-right">
                    {row.total_cost !== null
                      ? <span className="text-red-600 dark:text-red-400 font-semibold">{formatCurrency(row.total_cost)}</span>
                      : <span className="text-muted-foreground text-xs">Maliyet girilmemiş</span>
                    }
                  </td>
                  <td className="px-5 py-3 align-middle text-right">
                    {row.total_profit !== null
                      ? <span className={`font-bold ${row.total_profit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-500"}`}>{formatCurrency(row.total_profit)}</span>
                      : <span className="text-muted-foreground text-xs">—</span>
                    }
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-border bg-secondary/50">
                <td className="px-5 py-3 font-bold text-foreground text-sm" colSpan={2}>TOPLAM</td>
                <td className="px-4 py-3 text-right font-bold text-foreground">{totalQty}</td>
                <td className="px-4 py-3 text-right font-bold text-foreground">{formatCurrency(totalRevenue)}</td>
                <td className="px-4 py-3 text-right font-bold text-red-600 dark:text-red-400">
                  {totalCost !== null ? formatCurrency(totalCost) : "—"}
                </td>
                <td className="px-5 py-3 text-right font-bold">
                  {totalProfit !== null
                    ? <span className={totalProfit >= 0 ? "text-green-600 dark:text-green-400" : "text-red-500"}>{formatCurrency(totalProfit)}</span>
                    : <span className="text-muted-foreground">—</span>
                  }
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}

function renderAiText(text: string) {
  if (!text) return null;
  return text.split("\n").map((line, i) => {
    const trimmed = line.trim();
    if (!trimmed) return <div key={i} className="h-2" />;

    const isLossWarning = /zarar|zarardasın|zarar ediyorsunuz|zararda/i.test(trimmed);
    const isLowProfitWarning = /çok az kâr|az kazanıyorsunuz|düşük marj|düşük kâr/i.test(trimmed);
    const isProfitGood = /kârlı|iyi marj|iyi durum/i.test(trimmed);

    const isBullet = trimmed.startsWith("- ") || trimmed.startsWith("• ");
    const raw = isBullet ? trimmed.slice(2) : trimmed;

    const formatted = raw.split(/(\*\*[^*]+\*\*)/g).map((part, j) =>
      part.startsWith("**") && part.endsWith("**")
        ? <strong key={j} className="font-semibold text-foreground">{part.slice(2, -2)}</strong>
        : <span key={j}>{part}</span>
    );

    if (isBullet) {
      const dotColor = isLossWarning
        ? "text-red-500"
        : isLowProfitWarning
        ? "text-amber-500"
        : isProfitGood
        ? "text-green-500"
        : "text-emerald-500";
      const rowBg = isLossWarning
        ? "bg-red-50/50 dark:bg-red-900/10 border-l-2 border-red-400 pl-2 rounded-r"
        : isLowProfitWarning
        ? "bg-amber-50/50 dark:bg-amber-900/10 border-l-2 border-amber-400 pl-2 rounded-r"
        : "";
      return (
        <div key={i} className={`flex gap-2.5 items-start py-1 animate-in fade-in slide-in-from-left-2 duration-300 ${rowBg}`}>
          <Tag className={`mt-1 w-3 h-3 flex-shrink-0 ${dotColor}`} />
          <p className="text-sm text-foreground/90 leading-relaxed">{formatted}</p>
        </div>
      );
    }

    if (trimmed.startsWith("#")) {
      return <p key={i} className="text-sm font-bold text-emerald-700 dark:text-emerald-400 mt-3 mb-1">{trimmed.replace(/^#+\s*/, "")}</p>;
    }

    if (isLossWarning && !isBullet) {
      return (
        <div key={i} className="flex items-center gap-2 bg-red-50 dark:bg-red-900/15 border border-red-200 dark:border-red-800 rounded-xl px-3 py-2 my-1 animate-in fade-in duration-300">
          <span className="text-base">🔴</span>
          <p className="text-sm font-semibold text-red-700 dark:text-red-400 leading-relaxed">{formatted}</p>
        </div>
      );
    }

    if (isLowProfitWarning && !isBullet) {
      return (
        <div key={i} className="flex items-center gap-2 bg-amber-50 dark:bg-amber-900/15 border border-amber-200 dark:border-amber-800 rounded-xl px-3 py-2 my-1 animate-in fade-in duration-300">
          <span className="text-base">🟡</span>
          <p className="text-sm font-semibold text-amber-700 dark:text-amber-400 leading-relaxed">{formatted}</p>
        </div>
      );
    }

    return <p key={i} className="text-sm text-foreground/80 leading-relaxed py-0.5 animate-in fade-in duration-300">{formatted}</p>;
  });
}

function AiPricingAdvisor({ items, costs }: {
  items: MenuItem[];
  costs: Record<number, string>;
}) {
  const [status, setStatus] = useState<"idle" | "loading" | "streaming" | "done">("idle");
  const [text, setText] = useState("");
  const [expanded, setExpanded] = useState(true);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (status === "streaming") {
      endRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [text, status]);

  const analyze = useCallback(async () => {
    if (abortRef.current) abortRef.current.abort();
    abortRef.current = new AbortController();
    setText("");
    setStatus("loading");
    setExpanded(true);

    const itemsPayload = items.map(item => {
      const costStr = costs[item.id] ?? (item.cost != null ? String(item.cost) : "");
      const costNum = parseFloat(costStr.replace(",", "."));
      const validCost = !isNaN(costNum) && costNum >= 0;
      const profit = validCost ? item.price - costNum : null;
      const margin = validCost && item.price > 0 ? ((item.price - costNum) / item.price) * 100 : null;
      return { name: item.name, category: item.category, price: item.price, cost: validCost ? costNum : null, profit, margin };
    });

    try {
      const schedRes = await fetch(`${API}/admin/cost-schedule?period=monthly`);
      const scheduleRows: ScheduleRow[] = schedRes.ok ? await schedRes.json() : [];

      const res = await fetch(`${API}/ai/cost-analysis`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ items: itemsPayload, scheduleRows }),
        signal: abortRef.current.signal,
      });
      if (!res.ok || !res.body) throw new Error("API hatası");
      setStatus("streaming");
      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.startsWith("data: ")) continue;
          try {
            const parsed = JSON.parse(line.slice(6));
            if (parsed.content) setText(prev => prev + parsed.content);
            if (parsed.done) setStatus("done");
          } catch { /* skip */ }
        }
      }
      setStatus("done");
    } catch (err: unknown) {
      if (err instanceof Error && err.name === "AbortError") return;
      setStatus("idle");
    }
  }, [items, costs]);

  const hasData = items.some(it => {
    const c = costs[it.id] ?? (it.cost != null ? String(it.cost) : "");
    return c !== "" && !isNaN(parseFloat(c));
  });

  return (
    <div className="rounded-3xl overflow-hidden border border-emerald-200/60 dark:border-emerald-800/40 shadow-lg">
      {/* Header */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-600 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-2xl bg-white/20 backdrop-blur flex items-center justify-center">
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div>
            <p className="text-white font-black text-base tracking-tight">AI Fiyat Danışmanı</p>
            <p className="text-emerald-100 text-xs">Ürün bazlı satış & fiyat optimizasyonu</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {status === "done" && (
            <button
              onClick={analyze}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-semibold transition-all"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Yenile
            </button>
          )}
          {status === "idle" && (
            <button
              onClick={analyze}
              disabled={!hasData}
              className="flex items-center gap-2 px-4 py-2 rounded-xl bg-white text-emerald-700 font-bold text-sm hover:bg-emerald-50 transition-all shadow-md disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Sparkles className="w-4 h-4" />
              Analiz Et
            </button>
          )}
          {(status === "streaming" || status === "loading") && (
            <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white/15 text-white text-xs font-semibold">
              <span className="flex gap-1">
                {[0, 0.15, 0.3].map((d, i) => (
                  <span key={i} className="w-1.5 h-1.5 bg-white rounded-full animate-bounce" style={{ animationDelay: `${d}s` }} />
                ))}
              </span>
              Analiz ediliyor…
            </div>
          )}
          {(status === "streaming" || status === "done") && (
            <button
              onClick={() => setExpanded(e => !e)}
              className="w-8 h-8 flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white transition-all"
            >
              {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          )}
        </div>
      </div>

      {status === "loading" && (
        <div className="bg-card px-6 py-10 flex flex-col items-center gap-4">
          <div className="relative w-14 h-14">
            <div className="absolute inset-0 rounded-full border-4 border-emerald-200 dark:border-emerald-800" />
            <div className="absolute inset-0 rounded-full border-4 border-t-emerald-500 animate-spin" />
            <Bot className="absolute inset-0 m-auto w-6 h-6 text-emerald-500" />
          </div>
          <p className="text-sm text-muted-foreground font-medium">Satış verileri ve maliyetler analiz ediliyor…</p>
          <div className="flex flex-wrap justify-center gap-2">
            {["Zarar eden ürünler tespit ediliyor", "Kâr marjları hesaplanıyor", "Öneriler hazırlanıyor"].map((label, i) => (
              <span
                key={label}
                className="text-xs bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800 rounded-full px-3 py-1 font-medium animate-pulse"
                style={{ animationDelay: `${i * 0.3}s` }}
              >
                {label}
              </span>
            ))}
          </div>
        </div>
      )}

      {(status === "streaming" || status === "done") && expanded && (
        <div className="bg-card">
          <div className="px-6 pt-4 pb-2 border-b border-border/50 flex items-center gap-2">
            <div className={`w-2 h-2 rounded-full ${status === "streaming" ? "bg-emerald-500 animate-pulse" : "bg-slate-400"}`} />
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-widest">
              {status === "streaming" ? "Yanıt yazılıyor…" : "Analiz tamamlandı"}
            </span>
          </div>
          <div className="px-6 py-5 space-y-0.5">
            {renderAiText(text)}
            {status === "streaming" && (
              <span className="inline-block w-0.5 h-4 bg-emerald-500 animate-pulse ml-0.5" />
            )}
            <div ref={endRef} />
          </div>
          {status === "done" && (
            <div className="px-6 pb-5 flex justify-end">
              <button
                onClick={analyze}
                className="flex items-center gap-2 px-4 py-2 rounded-xl border border-emerald-300 dark:border-emerald-700 text-emerald-600 dark:text-emerald-400 text-sm font-semibold hover:bg-emerald-50 dark:hover:bg-emerald-900/20 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Yeniden Analiz Et
              </button>
            </div>
          )}
        </div>
      )}

      {status === "idle" && !hasData && (
        <div className="bg-card px-6 py-6 flex flex-col items-center gap-2 text-center">
          <Bot className="w-8 h-8 text-emerald-300" />
          <p className="text-sm text-muted-foreground">Fiyat önerileri için önce ürünlerin maliyetlerini girin.</p>
        </div>
      )}

      {status === "idle" && hasData && (
        <div className="bg-gradient-to-b from-emerald-50/50 to-card dark:from-emerald-900/10 px-6 py-6 flex flex-col items-center gap-3">
          <div className="flex gap-1">
            {["💡", "💰", "📈"].map((e, i) => (
              <span key={i} className="text-2xl animate-bounce" style={{ animationDelay: `${i * 0.2}s` }}>{e}</span>
            ))}
          </div>
          <p className="text-sm text-muted-foreground text-center max-w-xs">
            Maliyet verileriniz hazır. <strong className="text-emerald-600">Analiz Et</strong> butonuna basarak hangi ürüne ne kadar satmanız gerektiğini öğrenin.
          </p>
        </div>
      )}
    </div>
  );
}

function CostTableContent() {
  const { restaurantId } = useRestaurant();
  const [items, setItems] = useState<MenuItem[]>([]);
  const [costs, setCosts] = useState<Record<number, string>>({});
  const [saving, setSaving] = useState<Record<number, boolean>>({});
  const [loading, setLoading] = useState(true);
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);
  const [dbCategoryNames, setDbCategoryNames] = useState<string[]>([]);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 2500);
  };

  const fetchItems = useCallback(async () => {
    try {
      const [itemsRes, catsRes] = await Promise.all([
        fetch(`${API}/menu-items?restaurantId=${restaurantId}`),
        fetch(`${API}/menu-categories?restaurantId=${restaurantId}`),
      ]);
      const data: MenuItem[] = await itemsRes.json();
      const cats: { name: string; displayOrder: number }[] = catsRes.ok ? await catsRes.json() : [];
      setItems(data);
      if (Array.isArray(cats) && cats.length > 0) {
        const sorted = [...cats].sort((a, b) => a.displayOrder - b.displayOrder);
        setDbCategoryNames(sorted.map((c) => c.name));
      }
      const initial: Record<number, string> = {};
      data.forEach((it) => {
        if (it.cost != null) initial[it.id] = String(it.cost);
      });
      setCosts((prev) => ({ ...initial, ...prev }));
    } catch {
      showToast("Menü yüklenemedi", false);
    } finally {
      setLoading(false);
    }
  }, [restaurantId]);

  useEffect(() => { fetchItems(); }, [fetchItems]);

  const handleCostChange = (id: number, val: string) => {
    setCosts((prev) => ({ ...prev, [id]: val }));
  };

  const handleSave = async (id: number) => {
    const costStr = costs[id] ?? "";
    const costNum = parseFloat(costStr.replace(",", "."));
    const cost = costStr === "" ? null : isNaN(costNum) ? null : costNum;
    setSaving((prev) => ({ ...prev, [id]: true }));
    try {
      const res = await fetch(`${API}/menu-items/${id}/cost`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ cost }),
      });
      if (!res.ok) throw new Error();
      const updated: MenuItem = await res.json();
      setItems((prev) => prev.map((it) => (it.id === updated.id ? { ...it, cost: updated.cost } : it)));
      showToast("Maliyet kaydedildi");
    } catch {
      showToast("Kayıt başarısız", false);
    } finally {
      setSaving((prev) => ({ ...prev, [id]: false }));
    }
  };

  const itemCategories = Array.from(new Set(items.map((it) => it.category).filter(Boolean)));
  const orderedCategories = dbCategoryNames.length > 0
    ? [
        ...dbCategoryNames.filter((c) => itemCategories.includes(c)),
        ...itemCategories.filter((c) => !dbCategoryNames.includes(c)),
      ]
    : itemCategories;
  const grouped = orderedCategories.map((cat) => ({
    category: cat,
    items: items.filter((it) => it.category === cat),
  })).filter((g) => g.items.length > 0);

  const allWithCost = items.filter((it) => {
    const costStr = costs[it.id] ?? (it.cost != null ? String(it.cost) : "");
    const v = parseFloat(costStr.replace(",", "."));
    return !isNaN(v) && v >= 0;
  });
  const grandRevenue = allWithCost.reduce((s, it) => s + it.price, 0);
  const grandCost = allWithCost.reduce((s, it) => {
    const v = parseFloat((costs[it.id] ?? String(it.cost ?? 0)).replace(",", "."));
    return s + (isNaN(v) ? 0 : v);
  }, 0);
  const grandProfit = grandRevenue - grandCost;
  const grandMargin = grandRevenue > 0 ? (grandProfit / grandRevenue) * 100 : null;

  return (
    <div className="max-w-5xl mx-auto px-4 py-6 space-y-6">
      {toast && (
        <div className={`fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-3 rounded-xl shadow-lg text-white text-sm font-semibold transition-all ${toast.ok ? "bg-green-600" : "bg-red-500"}`}>
          {toast.msg}
        </div>
      )}

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-foreground">Maliyet Tablosu</h1>
          <p className="text-sm text-muted-foreground mt-1">Her ürün için maliyet girerek kâr marjınızı takip edin</p>
        </div>
        <button onClick={fetchItems} className="flex items-center gap-2 text-sm border border-border rounded-xl px-4 py-2 hover:bg-secondary transition">
          <RefreshCw className="w-4 h-4" /> Yenile
        </button>
      </div>

      <AiPricingAdvisor items={items} costs={costs} />

      {allWithCost.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          {[
            {
              label: "Toplam Satış Fiyatı",
              value: formatCurrency(grandRevenue),
              icon: DollarSign,
              gradient: "from-blue-600 to-indigo-600",
              blob: "bg-blue-400/20",
              iconBg: "bg-white/20",
              text: "text-white",
              sub: "text-blue-100",
            },
            {
              label: "Toplam Maliyet",
              value: formatCurrency(grandCost),
              icon: TrendingDown,
              gradient: "from-red-500 to-rose-600",
              blob: "bg-red-300/20",
              iconBg: "bg-white/20",
              text: "text-white",
              sub: "text-red-100",
            },
            {
              label: "Toplam Kâr",
              value: formatCurrency(grandProfit),
              icon: TrendingUp,
              gradient: grandProfit >= 0 ? "from-emerald-500 to-teal-600" : "from-red-500 to-rose-600",
              blob: grandProfit >= 0 ? "bg-emerald-300/20" : "bg-red-300/20",
              iconBg: "bg-white/20",
              text: "text-white",
              sub: grandProfit >= 0 ? "text-emerald-100" : "text-red-100",
            },
            {
              label: "Ortalama Marj",
              value: grandMargin !== null ? `%${grandMargin.toFixed(1)}` : "—",
              icon: Minus,
              gradient: grandMargin !== null && grandMargin >= 50 ? "from-amber-400 to-orange-500" : "from-orange-500 to-amber-600",
              blob: "bg-amber-300/20",
              iconBg: "bg-white/20",
              text: "text-white",
              sub: "text-amber-100",
            },
          ].map(({ label, value, icon: Icon, gradient, blob, iconBg, text, sub }) => (
            <div key={label} className={`relative bg-gradient-to-br ${gradient} rounded-2xl p-4 shadow-md overflow-hidden`}>
              <div className={`absolute -top-4 -right-4 w-20 h-20 rounded-full ${blob} blur-2xl pointer-events-none`} />
              <div className="flex items-center gap-2 mb-2">
                <div className={`w-7 h-7 rounded-xl ${iconBg} flex items-center justify-center`}>
                  <Icon className={`w-4 h-4 ${text}`} />
                </div>
                <span className={`text-xs font-medium ${sub}`}>{label}</span>
              </div>
              <p className={`text-xl font-extrabold ${text} leading-none`}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center h-40 text-muted-foreground text-sm">
          <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Yükleniyor…
        </div>
      ) : (
        <div className="space-y-6">
          {grouped.map(({ category, items: catItems }) => (
            <CategoryTable
              key={category}
              category={category}
              items={catItems}
              costs={costs}
              onCostChange={handleCostChange}
              onSave={handleSave}
              saving={saving}
            />
          ))}
        </div>
      )}

      <div className="border-t border-border pt-6">
        <CostSchedule />
      </div>
    </div>
  );
}

export default function CostTablePage() {
  return (
    <PinProtected title="Maliyet Tablosu">
      <CostTableContent />
    </PinProtected>
  );
}
