import { useState, useEffect, useRef, useCallback } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Phone, Home, Briefcase, Trash2, ShoppingBag, BookUser, Search, X, Loader2, RefreshCw
} from "lucide-react";
import { formatPhone, rawPhone } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";
import { useRestaurant } from "@/context/RestaurantContext";

const PREFILL_KEY = "cd_paket_prefill";
const PHONE_MAP_KEY = "cd_phone_addr_map";
const LEGACY_BOOK_KEY = "cd_address_book"; // old localStorage key — migrated to DB

type Customer = {
  id: number | string; // number = DB id, "new-xxx" = unsaved local
  phone: string;
  homeAddress: string;
  workAddress: string;
  name?: string;
  _saving?: boolean;
  _dirty?: boolean;
};

function buildPhoneMap(customers: Customer[]) {
  const map: Record<string, string> = {};
  for (const c of customers) {
    const p = rawPhone(c.phone);
    if (p && c.homeAddress) map[p] = c.homeAddress;
    if (p && c.workAddress && !map[p]) map[p] = c.workAddress;
  }
  return map;
}

export default function AddressBook() {
  const { restaurantId } = useRestaurant();
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const saveTimers = useRef<Record<string, ReturnType<typeof setTimeout>>>({});

  // Sync phone map to localStorage so orders page can auto-fill
  const syncPhoneMap = useCallback((list: Customer[]) => {
    try {
      localStorage.setItem(PHONE_MAP_KEY, JSON.stringify(buildPhoneMap(list)));
    } catch {}
  }, []);

  // Migrate legacy localStorage data to DB (one-time, runs if DB is empty)
  const migrateLegacyData = useCallback(async (restaurantId: number) => {
    try {
      const raw = localStorage.getItem(LEGACY_BOOK_KEY);
      if (!raw) return 0;
      const legacy: any[] = JSON.parse(raw);
      if (!legacy.length) return 0;

      // Upload all records in parallel
      const results = await Promise.allSettled(
        legacy
          .filter(c => c.phone?.trim())
          .map(c =>
            fetch("/api/address-book", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({
                restaurantId,
                phone: rawPhone(c.phone) || c.phone,
                name: c.name || "",
                homeAddress: c.homeAddress || "",
                workAddress: c.workAddress || "",
              }),
            })
          )
      );
      const ok = results.filter(r => r.status === "fulfilled").length;
      // Clear legacy storage after successful migration
      localStorage.removeItem(LEGACY_BOOK_KEY);
      return ok;
    } catch {
      return 0;
    }
  }, []);

  // Load from DB (with automatic one-time migration from localStorage)
  const loadFromDB = useCallback(async () => {
    if (!restaurantId) return;
    setLoading(true);
    try {
      const r = await fetch(`/api/address-book?restaurantId=${restaurantId}`);
      if (!r.ok) throw new Error("fetch failed");
      let rows = await r.json();

      // If DB is empty and localStorage has legacy data → migrate first
      if (rows.length === 0) {
        const migrated = await migrateLegacyData(restaurantId);
        if (migrated > 0) {
          toast({ title: `${migrated} kayıt veritabanına aktarıldı`, description: "Artık tüm cihazlarda görünecek." });
          const r2 = await fetch(`/api/address-book?restaurantId=${restaurantId}`);
          if (r2.ok) rows = await r2.json();
        }
      }

      const mapped: Customer[] = rows.map((row: any) => ({
        id: row.id,
        phone: row.phone,
        homeAddress: row.homeAddress,
        workAddress: row.workAddress,
        name: row.name ?? "",
      }));
      setCustomers(mapped);
      syncPhoneMap(mapped);
    } catch {
      toast({ title: "Veriler yüklenemedi", variant: "destructive" });
    } finally {
      setLoading(false);
    }
  }, [restaurantId, syncPhoneMap, toast, migrateLegacyData]);

  useEffect(() => { loadFromDB(); }, [loadFromDB]);

  // Debounced save to DB
  const scheduleSave = useCallback((customer: Customer) => {
    const key = String(customer.id);
    if (saveTimers.current[key]) clearTimeout(saveTimers.current[key]);
    saveTimers.current[key] = setTimeout(async () => {
      setCustomers(prev => prev.map(c => c.id === customer.id ? { ...c, _saving: true } : c));
      try {
        const body: any = {
          restaurantId,
          phone: rawPhone(customer.phone) || customer.phone,
          name: customer.name || "",
          homeAddress: customer.homeAddress,
          workAddress: customer.workAddress,
        };
        if (typeof customer.id === "number") body.id = customer.id;

        const r = await fetch("/api/address-book", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        });
        if (!r.ok) throw new Error("save failed");
        const saved = await r.json();

        setCustomers(prev => {
          const next = prev.map(c =>
            c.id === customer.id
              ? { ...c, id: saved.id, _saving: false, _dirty: false }
              : c
          );
          syncPhoneMap(next);
          return next;
        });
      } catch {
        setCustomers(prev => prev.map(c => c.id === customer.id ? { ...c, _saving: false } : c));
        toast({ title: "Kayıt hatası", variant: "destructive" });
      }
    }, 900);
  }, [restaurantId, syncPhoneMap, toast]);

  const addRow = () => {
    const tempId = `new-${Date.now()}`;
    setCustomers(prev => [{ id: tempId, phone: "", homeAddress: "", workAddress: "", name: "" }, ...prev]);
  };

  const update = (id: string | number, field: keyof Customer, value: string) => {
    setCustomers(prev => {
      const next = prev.map(c => {
        if (c.id !== id) return c;
        const updated = { ...c, [field]: value, _dirty: true };
        return updated;
      });
      const updated = next.find(c => c.id === id);
      if (updated) {
        const p = rawPhone(updated.phone);
        // For new rows, only save once phone has at least 10 digits
        if (typeof id === "string" && id.startsWith("new-") && p.length < 10) return next;
        scheduleSave(updated);
      }
      return next;
    });
  };

  const remove = async (id: string | number) => {
    // Cancel any pending save
    if (saveTimers.current[String(id)]) {
      clearTimeout(saveTimers.current[String(id)]);
      delete saveTimers.current[String(id)];
    }
    setCustomers(prev => {
      const next = prev.filter(c => c.id !== id);
      syncPhoneMap(next);
      return next;
    });
    if (typeof id === "number") {
      try {
        await fetch(`/api/address-book/${id}`, { method: "DELETE" });
        toast({ title: "Müşteri silindi" });
      } catch {
        toast({ title: "Silme hatası", variant: "destructive" });
        loadFromDB();
      }
    }
  };

  const assignOrder = (customer: Customer, addressType: "home" | "work") => {
    const address = addressType === "home" ? customer.homeAddress : customer.workAddress;
    if (!customer.phone.trim()) {
      toast({ title: "Telefon numarası giriniz", variant: "destructive" });
      return;
    }
    localStorage.setItem(PREFILL_KEY, JSON.stringify({ phone: rawPhone(customer.phone), address: address.trim() }));
    navigate("/paket");
  };

  const filtered = customers.filter(c => {
    const q = search.toLowerCase();
    if (!q) return true;
    return (
      c.phone.includes(q) ||
      (c.name ?? "").toLowerCase().includes(q) ||
      c.homeAddress.toLowerCase().includes(q) ||
      c.workAddress.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5 pb-8">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground">Adres Bilgileri</h1>
          <p className="text-muted-foreground mt-1">Müşteri telefon ve adres rehberi</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={loadFromDB}
            disabled={loading}
            className="flex items-center gap-2 px-3 py-2.5 rounded-xl border border-border bg-card text-sm font-medium text-muted-foreground hover:text-foreground transition-all"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={addRow}
            className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 active:scale-95 transition-all shadow-sm"
          >
            <Plus className="w-4 h-4" />
            Yeni Müşteri
          </button>
        </div>
      </div>

      {/* İstatistikler */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-4 py-2.5 shadow-sm">
          <BookUser className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">{customers.filter(c => rawPhone(c.phone).length >= 10).length}</span>
          <span className="text-xs text-muted-foreground">kayıtlı müşteri</span>
        </div>
        <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-4 py-2.5 shadow-sm">
          <Home className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">{customers.filter(c => c.homeAddress.trim() || c.workAddress.trim()).length}</span>
          <span className="text-xs text-muted-foreground">kayıtlı adres</span>
        </div>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <input
          type="text"
          placeholder="Telefon veya isim ara..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 text-sm bg-secondary border border-border rounded-xl focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all"
        />
        {search && (
          <button onClick={() => setSearch("")} className="absolute right-3 top-1/2 -translate-y-1/2">
            <X className="w-3.5 h-3.5 text-muted-foreground hover:text-foreground" />
          </button>
        )}
      </div>

      {/* Loading */}
      {loading && (
        <div className="flex items-center justify-center py-16 gap-3 text-muted-foreground">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-sm">Yükleniyor…</span>
        </div>
      )}

      {/* Empty state */}
      {!loading && filtered.length === 0 && (
        <div className="flex flex-col items-center justify-center py-20 gap-4 text-muted-foreground">
          <BookUser className="w-12 h-12 opacity-20" />
          <div className="text-center">
            <p className="font-semibold text-foreground">
              {customers.length === 0 ? "Henüz müşteri yok" : "Sonuç bulunamadı"}
            </p>
            <p className="text-sm mt-1">
              {customers.length === 0
                ? "\"Yeni Müşteri\" butonuna basarak müşteri ekleyin."
                : "Arama terimini değiştirin."}
            </p>
          </div>
          {customers.length === 0 && (
            <button
              onClick={addRow}
              className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 transition-all shadow-sm"
            >
              <Plus className="w-4 h-4" />
              İlk Müşteri Ekle
            </button>
          )}
        </div>
      )}

      {/* Customer cards */}
      {!loading && (
        <div className="space-y-2">
          <AnimatePresence initial={false}>
            {filtered.map(customer => (
              <motion.div
                key={String(customer.id)}
                initial={{ opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, height: 0, marginBottom: 0 }}
                transition={{ duration: 0.15 }}
                className="bg-card border border-border/60 rounded-xl shadow-subtle overflow-hidden"
              >
                {/* Card header row */}
                <div className="flex items-center gap-2 px-3 py-2 border-b border-border/40 bg-secondary/20">
                  <Phone className="w-3.5 h-3.5 text-primary flex-shrink-0" />
                  <input
                    type="tel"
                    inputMode="numeric"
                    placeholder="Telefon numarası *"
                    value={customer.phone}
                    onChange={e => update(customer.id, "phone", formatPhone(e.target.value))}
                    className="flex-1 min-w-0 bg-transparent border-none outline-none text-sm font-bold text-foreground placeholder:text-muted-foreground/60 placeholder:font-normal"
                  />
                  <input
                    type="text"
                    placeholder="İsim (opsiyonel)"
                    value={customer.name ?? ""}
                    onChange={e => update(customer.id, "name", e.target.value)}
                    className="w-32 bg-transparent border-none outline-none text-xs text-muted-foreground placeholder:text-muted-foreground/50"
                  />
                  {customer._saving ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-muted-foreground flex-shrink-0" />
                  ) : (
                    <button
                      onClick={() => remove(customer.id)}
                      className="w-6 h-6 rounded-lg hover:bg-destructive/10 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors flex-shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>

                {/* Address rows */}
                <div className="divide-y divide-border/20">
                  <AddressRow
                    icon={<Home className="w-3 h-3 text-blue-500" />}
                    label="Ev"
                    value={customer.homeAddress}
                    onChange={v => update(customer.id, "homeAddress", v)}
                    onAssign={() => assignOrder(customer, "home")}
                    colorClass="text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/30 dark:hover:bg-blue-900/40 border-blue-200 dark:border-blue-800/40"
                  />
                  <AddressRow
                    icon={<Briefcase className="w-3 h-3 text-amber-500" />}
                    label="İş"
                    value={customer.workAddress}
                    onChange={v => update(customer.id, "workAddress", v)}
                    onAssign={() => assignOrder(customer, "work")}
                    colorClass="text-amber-600 bg-amber-50 hover:bg-amber-100 dark:bg-amber-950/30 dark:hover:bg-amber-900/40 border-amber-200 dark:border-amber-800/40"
                  />
                </div>
              </motion.div>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Info */}
      {!loading && customers.length > 0 && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Loader2 className="w-3 h-3 opacity-0" />
          Değişiklikler otomatik olarak tüm cihazlarda senkronize edilir
        </p>
      )}
    </div>
  );
}

function AddressRow({
  icon, label, value, onChange, onAssign, colorClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
  onChange: (v: string) => void;
  onAssign: () => void;
  colorClass: string;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5">
      <div className="flex items-center gap-1 w-8 flex-shrink-0">
        {icon}
        <span className="text-[10px] font-semibold text-muted-foreground">{label}</span>
      </div>
      <input
        type="text"
        placeholder={`${label} adresi…`}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="flex-1 text-xs bg-secondary border border-border rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all text-foreground placeholder:text-muted-foreground/50"
      />
      <button
        onClick={onAssign}
        title="Bu adrese sipariş ata"
        className={`flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-[11px] font-bold border transition-all active:scale-95 flex-shrink-0 ${colorClass}`}
      >
        <ShoppingBag className="w-3 h-3" />
        <span>Sipariş Ata</span>
      </button>
    </div>
  );
}
