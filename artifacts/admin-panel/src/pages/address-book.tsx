import { useState, useEffect } from "react";
import { useLocation } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  Plus, Phone, Home, Briefcase, Trash2, ShoppingBag, Save, X, BookUser, Search
} from "lucide-react";
import { formatPhone, rawPhone } from "@/lib/format";
import { useToast } from "@/hooks/use-toast";

const BOOK_KEY = "cd_address_book";
const PREFILL_KEY = "cd_paket_prefill";

type Customer = {
  id: string;
  phone: string;
  homeAddress: string;
  workAddress: string;
  name?: string;
};

function loadBook(): Customer[] {
  try {
    const raw = localStorage.getItem(BOOK_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch { return []; }
}

function saveBook(book: Customer[]) {
  localStorage.setItem(BOOK_KEY, JSON.stringify(book));
}

function newCustomer(): Customer {
  return { id: `${Date.now()}-${Math.random()}`, phone: "", homeAddress: "", workAddress: "", name: "" };
}

export default function AddressBook() {
  const [customers, setCustomers] = useState<Customer[]>(loadBook);
  const [search, setSearch] = useState("");
  const [, navigate] = useLocation();
  const { toast } = useToast();

  useEffect(() => {
    saveBook(customers);
  }, [customers]);

  const addRow = () => {
    setCustomers(prev => [newCustomer(), ...prev]);
  };

  const update = (id: string, field: keyof Customer, value: string) => {
    setCustomers(prev => prev.map(c => c.id === id ? { ...c, [field]: value } : c));
  };

  const remove = (id: string) => {
    setCustomers(prev => prev.filter(c => c.id !== id));
    toast({ title: "Müşteri silindi" });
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
        <button
          onClick={addRow}
          className="flex items-center gap-2 px-4 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 active:scale-95 transition-all shadow-sm"
        >
          <Plus className="w-4 h-4" />
          Yeni Müşteri
        </button>
      </div>

      {/* İstatistikler */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2 bg-card border border-border rounded-xl px-4 py-2.5 shadow-sm">
          <BookUser className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-foreground">{customers.filter(c => c.phone.trim()).length}</span>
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

      {/* Empty state */}
      {filtered.length === 0 && (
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
      <div className="space-y-3">
        <AnimatePresence initial={false}>
          {filtered.map(customer => (
            <motion.div
              key={customer.id}
              initial={{ opacity: 0, y: -12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, height: 0, marginBottom: 0 }}
              transition={{ duration: 0.18 }}
              className="bg-card border border-border/60 rounded-2xl shadow-subtle overflow-hidden"
            >
              {/* Card header row */}
              <div className="flex items-center gap-3 px-4 py-3 border-b border-border/40 bg-secondary/20">
                <div className="w-8 h-8 rounded-xl bg-primary/10 flex items-center justify-center flex-shrink-0">
                  <Phone className="w-4 h-4 text-primary" />
                </div>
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
                  className="w-40 bg-transparent border-none outline-none text-sm text-muted-foreground placeholder:text-muted-foreground/50"
                />
                <button
                  onClick={() => remove(customer.id)}
                  className="w-7 h-7 rounded-lg hover:bg-destructive/10 flex items-center justify-center text-muted-foreground hover:text-destructive transition-colors flex-shrink-0"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Address rows */}
              <div className="divide-y divide-border/30">
                {/* Ev Adresi */}
                <AddressRow
                  icon={<Home className="w-3.5 h-3.5 text-blue-500" />}
                  label="Ev Adresi"
                  value={customer.homeAddress}
                  onChange={v => update(customer.id, "homeAddress", v)}
                  onAssign={() => assignOrder(customer, "home")}
                  colorClass="text-blue-600 bg-blue-50 hover:bg-blue-100 dark:bg-blue-950/30 dark:hover:bg-blue-900/40 border-blue-200 dark:border-blue-800/40"
                />
                {/* İş Adresi */}
                <AddressRow
                  icon={<Briefcase className="w-3.5 h-3.5 text-amber-500" />}
                  label="İş Adresi"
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

      {/* Save hint */}
      {customers.length > 0 && (
        <p className="text-xs text-muted-foreground flex items-center gap-1.5">
          <Save className="w-3 h-3" />
          Değişiklikler otomatik kaydedilir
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
    <div className="flex items-start gap-3 px-4 py-3">
      <div className="flex items-center gap-1.5 w-24 flex-shrink-0 pt-1.5">
        {icon}
        <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      </div>
      <textarea
        rows={2}
        placeholder={`${label} girin…`}
        value={value}
        onChange={e => onChange(e.target.value)}
        className="flex-1 text-sm bg-secondary border border-border rounded-xl px-3 py-1.5 focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary/30 transition-all resize-none text-foreground placeholder:text-muted-foreground/50"
      />
      <button
        onClick={onAssign}
        title="Bu adrese sipariş ata"
        className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold border transition-all active:scale-95 flex-shrink-0 mt-0.5 ${colorClass}`}
      >
        <ShoppingBag className="w-3.5 h-3.5" />
        <span>Sipariş Ata</span>
      </button>
    </div>
  );
}
