import { useEffect, useState } from "react";
import cdLogo from "./cd-logo.jpeg";

const PRIMARY = "#FF5722";
const PRIMARY_DARK = "#E64A19";
const BLACK = "#111111";
const WHITE = "#FFFFFF";
const GRAY_LIGHT = "#F5F5F5";
const GRAY_MID = "#9CA3AF";
const GRAY_TEXT = "#4B5563";

const RESTAURANT_ID = 3;
const API_BASE = "/api";

interface MenuItem {
  id: number;
  restaurantId: number;
  name: string;
  description: string;
  price: number;
  discountPrice: number | null;
  campaignLabel: string | null;
  imageUrl: string | null;
  category: string;
  available: boolean;
}

const FALLBACK_MENU: MenuItem[] = [
  { id: 1, restaurantId: 3, name: "Et Döner Dürüm", description: "Özel baharatlı et döner, taze lavaş ekmeğinde", price: 120, discountPrice: null, campaignLabel: null, imageUrl: null, category: "Et Döner", available: true },
  { id: 2, restaurantId: 3, name: "Et Döner Tabak", description: "Pilav ve salata ile servis edilen et döner tabağı", price: 150, discountPrice: null, campaignLabel: null, imageUrl: null, category: "Et Döner", available: true },
  { id: 3, restaurantId: 3, name: "Yarım Et Döner", description: "Küçük porsiyon et döner dürüm", price: 80, discountPrice: null, campaignLabel: null, imageUrl: null, category: "Et Döner", available: true },
  { id: 4, restaurantId: 3, name: "Tavuk Döner Dürüm", description: "Özel baharatlı tavuk döner, taze lavaş ekmeğinde", price: 100, discountPrice: null, campaignLabel: null, imageUrl: null, category: "Tavuk Döner", available: true },
  { id: 5, restaurantId: 3, name: "Tavuk Döner Tabak", description: "Pilav ve salata ile servis edilen tavuk döner tabağı", price: 130, discountPrice: null, campaignLabel: null, imageUrl: null, category: "Tavuk Döner", available: true },
  { id: 6, restaurantId: 3, name: "Yarım Tavuk Döner", description: "Küçük porsiyon tavuk döner dürüm", price: 70, discountPrice: null, campaignLabel: null, imageUrl: null, category: "Tavuk Döner", available: true },
  { id: 7, restaurantId: 3, name: "Klasik Hamburger", description: "Dana köfte, marul, domates, turşu ve özel sos", price: 110, discountPrice: null, campaignLabel: null, imageUrl: null, category: "Hamburger", available: true },
  { id: 8, restaurantId: 3, name: "Çift Köfteli Hamburger", description: "İki adet dana köfte, özel sos ve malzemeler", price: 150, discountPrice: null, campaignLabel: null, imageUrl: null, category: "Hamburger", available: true },
  { id: 9, restaurantId: 3, name: "Tavuklu Burger", description: "Çıtır tavuk, marul, domates ve ranch sos", price: 120, discountPrice: null, campaignLabel: null, imageUrl: null, category: "Hamburger", available: true },
  { id: 10, restaurantId: 3, name: "Cola", description: "330ml kutu", price: 30, discountPrice: null, campaignLabel: null, imageUrl: null, category: "İçecekler", available: true },
  { id: 11, restaurantId: 3, name: "Ayran", description: "300ml", price: 20, discountPrice: null, campaignLabel: null, imageUrl: null, category: "İçecekler", available: true },
  { id: 12, restaurantId: 3, name: "Su", description: "500ml şişe", price: 10, discountPrice: null, campaignLabel: null, imageUrl: null, category: "İçecekler", available: true },
];

const CATEGORY_ICONS: Record<string, string> = {
  "Et Döner": "🥙",
  "Tavuk Döner": "🍗",
  "Hamburger": "🍔",
  "İçecekler": "🥤",
};

const CATEGORY_ORDER = ["Et Döner", "Tavuk Döner", "Hamburger", "İçecekler"];

function formatPrice(price: number): string {
  return `${price.toFixed(0)} ₺`;
}

function Navbar() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  return (
    <nav
      style={{
        position: "fixed",
        top: 0,
        left: 0,
        right: 0,
        zIndex: 100,
        backgroundColor: scrolled ? "rgba(17,17,17,0.97)" : "transparent",
        backdropFilter: scrolled ? "blur(12px)" : "none",
        transition: "all 0.3s ease",
        padding: "0 24px",
      }}
    >
      <div
        style={{
          maxWidth: 1100,
          margin: "0 auto",
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          height: 70,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
          <img
            src={cdLogo}
            alt="ÇD Döner Logo"
            style={{ width: 44, height: 44, borderRadius: "50%", objectFit: "cover" }}
          />
          <span
            style={{
              color: WHITE,
              fontSize: 20,
              fontWeight: 700,
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
              letterSpacing: "0.02em",
            }}
          >
            ÇD Döner
          </span>
        </div>
        <div style={{ display: "flex", gap: 32 }}>
          {[
            { label: "Ana Sayfa", href: "#hero" },
            { label: "Menü", href: "#menu" },
            { label: "İletişim", href: "#contact" },
          ].map((link) => (
            <a
              key={link.label}
              href={link.href}
              style={{
                color: "rgba(255,255,255,0.85)",
                textDecoration: "none",
                fontSize: 15,
                fontWeight: 500,
                fontFamily: "'Inter', sans-serif",
                transition: "color 0.2s",
              }}
              onMouseEnter={(e) => ((e.target as HTMLAnchorElement).style.color = PRIMARY)}
              onMouseLeave={(e) => ((e.target as HTMLAnchorElement).style.color = "rgba(255,255,255,0.85)")}
            >
              {link.label}
            </a>
          ))}
        </div>
      </div>
    </nav>
  );
}

function Hero() {
  return (
    <section
      id="hero"
      style={{
        background: `linear-gradient(135deg, ${BLACK} 0%, #1a0a00 50%, #2d0e00 100%)`,
        minHeight: "100vh",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        position: "relative",
        overflow: "hidden",
        padding: "80px 24px 60px",
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: `radial-gradient(circle at 70% 50%, rgba(255,87,34,0.15) 0%, transparent 60%)`,
          pointerEvents: "none",
        }}
      />
      <div
        style={{
          position: "absolute",
          top: -120,
          right: -120,
          width: 500,
          height: 500,
          borderRadius: "50%",
          background: `radial-gradient(circle, rgba(255,87,34,0.08) 0%, transparent 70%)`,
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          maxWidth: 800,
          textAlign: "center",
          position: "relative",
          zIndex: 1,
        }}
      >
        <div
          style={{
            width: 130,
            height: 130,
            borderRadius: "50%",
            overflow: "hidden",
            margin: "0 auto 32px",
            border: `4px solid ${PRIMARY}`,
            boxShadow: `0 0 40px rgba(255,87,34,0.4)`,
          }}
        >
          <img
            src={cdLogo}
            alt="ÇD Döner"
            style={{ width: "100%", height: "100%", objectFit: "cover" }}
          />
        </div>

        <h1
          style={{
            fontSize: "clamp(2.5rem, 6vw, 4.5rem)",
            fontWeight: 800,
            color: WHITE,
            margin: "0 0 8px",
            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            letterSpacing: "-0.02em",
            lineHeight: 1.1,
          }}
        >
          ÇD{" "}
          <span style={{ color: PRIMARY }}>Döner</span>
        </h1>

        <p
          style={{
            fontSize: "clamp(1rem, 2.5vw, 1.4rem)",
            color: "rgba(255,255,255,0.7)",
            margin: "0 0 20px",
            fontFamily: "'Inter', sans-serif",
            fontStyle: "italic",
          }}
        >
          Gülümseten Lezzet...
        </p>

        <p
          style={{
            fontSize: "clamp(1.1rem, 3vw, 1.6rem)",
            fontWeight: 600,
            color: WHITE,
            margin: "0 0 48px",
            fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
          }}
        >
          Lezzetin adresi kapınızda
        </p>

        <div style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap" }}>
          <a
            href="#menu"
            style={{
              display: "inline-block",
              backgroundColor: PRIMARY,
              color: WHITE,
              padding: "16px 40px",
              borderRadius: 50,
              textDecoration: "none",
              fontWeight: 700,
              fontSize: 16,
              fontFamily: "'Inter', sans-serif",
              boxShadow: `0 8px 32px rgba(255,87,34,0.4)`,
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => {
              const el = e.currentTarget as HTMLAnchorElement;
              el.style.backgroundColor = PRIMARY_DARK;
              el.style.transform = "translateY(-2px)";
            }}
            onMouseLeave={(e) => {
              const el = e.currentTarget as HTMLAnchorElement;
              el.style.backgroundColor = PRIMARY;
              el.style.transform = "translateY(0)";
            }}
          >
            Menüyü İncele
          </a>
          <a
            href="#contact"
            style={{
              display: "inline-block",
              backgroundColor: "transparent",
              color: WHITE,
              padding: "16px 40px",
              borderRadius: 50,
              textDecoration: "none",
              fontWeight: 600,
              fontSize: 16,
              fontFamily: "'Inter', sans-serif",
              border: `2px solid rgba(255,255,255,0.3)`,
              transition: "all 0.2s",
            }}
            onMouseEnter={(e) => {
              const el = e.currentTarget as HTMLAnchorElement;
              el.style.borderColor = PRIMARY;
              el.style.color = PRIMARY;
            }}
            onMouseLeave={(e) => {
              const el = e.currentTarget as HTMLAnchorElement;
              el.style.borderColor = "rgba(255,255,255,0.3)";
              el.style.color = WHITE;
            }}
          >
            İletişim
          </a>
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          bottom: 32,
          left: "50%",
          transform: "translateX(-50%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
          color: "rgba(255,255,255,0.4)",
          fontSize: 13,
          fontFamily: "'Inter', sans-serif",
        }}
      >
        <span>Aşağı kaydır</span>
        <div style={{ width: 1, height: 40, background: "rgba(255,255,255,0.2)" }} />
      </div>
    </section>
  );
}

function MenuCard({ item }: { item: MenuItem }) {
  return (
    <div
      style={{
        backgroundColor: WHITE,
        borderRadius: 16,
        padding: "20px 24px",
        boxShadow: "0 2px 12px rgba(0,0,0,0.07)",
        border: "1px solid rgba(0,0,0,0.06)",
        display: "flex",
        alignItems: "flex-start",
        gap: 16,
        transition: "all 0.2s",
      }}
      onMouseEnter={(e) => {
        const el = e.currentTarget as HTMLDivElement;
        el.style.boxShadow = `0 8px 32px rgba(255,87,34,0.12)`;
        el.style.borderColor = "rgba(255,87,34,0.2)";
        el.style.transform = "translateY(-2px)";
      }}
      onMouseLeave={(e) => {
        const el = e.currentTarget as HTMLDivElement;
        el.style.boxShadow = "0 2px 12px rgba(0,0,0,0.07)";
        el.style.borderColor = "rgba(0,0,0,0.06)";
        el.style.transform = "translateY(0)";
      }}
    >
      <div style={{ flex: 1 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 6 }}>
          <h3
            style={{
              margin: 0,
              fontSize: 16,
              fontWeight: 700,
              color: BLACK,
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            }}
          >
            {item.name}
          </h3>
          {item.campaignLabel && (
            <span
              style={{
                backgroundColor: PRIMARY,
                color: WHITE,
                fontSize: 11,
                fontWeight: 600,
                padding: "2px 8px",
                borderRadius: 20,
                fontFamily: "'Inter', sans-serif",
              }}
            >
              {item.campaignLabel}
            </span>
          )}
        </div>
        <p
          style={{
            margin: 0,
            fontSize: 14,
            color: GRAY_TEXT,
            fontFamily: "'Inter', sans-serif",
            lineHeight: 1.5,
          }}
        >
          {item.description}
        </p>
      </div>
      <div style={{ textAlign: "right", flexShrink: 0 }}>
        {item.discountPrice ? (
          <div>
            <span
              style={{
                fontSize: 13,
                color: GRAY_MID,
                textDecoration: "line-through",
                fontFamily: "'Inter', sans-serif",
              }}
            >
              {formatPrice(item.price)}
            </span>
            <div
              style={{
                fontSize: 18,
                fontWeight: 700,
                color: PRIMARY,
                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
              }}
            >
              {formatPrice(item.discountPrice)}
            </div>
          </div>
        ) : (
          <div
            style={{
              fontSize: 18,
              fontWeight: 700,
              color: PRIMARY,
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
            }}
          >
            {formatPrice(item.price)}
          </div>
        )}
      </div>
    </div>
  );
}

function MenuSection() {
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchMenu() {
      try {
        const res = await fetch(`${API_BASE}/menu-items?restaurantId=${RESTAURANT_ID}`);
        if (res.ok) {
          const data: MenuItem[] = await res.json();
          if (data && data.length > 0) {
            setMenuItems(data.filter((i) => i.available));
          } else {
            setMenuItems(FALLBACK_MENU);
          }
        } else {
          setMenuItems(FALLBACK_MENU);
        }
      } catch {
        setMenuItems(FALLBACK_MENU);
      } finally {
        setLoading(false);
      }
    }
    fetchMenu();
  }, []);

  const categories = CATEGORY_ORDER.filter((cat) =>
    menuItems.some((item) => item.category === cat)
  );

  return (
    <section
      id="menu"
      style={{
        background: GRAY_LIGHT,
        padding: "80px 24px",
      }}
    >
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <div style={{ textAlign: "center", marginBottom: 56 }}>
          <span
            style={{
              color: PRIMARY,
              fontSize: 14,
              fontWeight: 600,
              textTransform: "uppercase",
              letterSpacing: "0.12em",
              fontFamily: "'Inter', sans-serif",
            }}
          >
            Ne yemek istersiniz?
          </span>
          <h2
            style={{
              fontSize: "clamp(2rem, 5vw, 3rem)",
              fontWeight: 800,
              color: BLACK,
              margin: "8px 0 0",
              fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
              letterSpacing: "-0.02em",
            }}
          >
            Menümüz
          </h2>
        </div>

        <div
          style={{
            display: "flex",
            gap: 10,
            justifyContent: "center",
            flexWrap: "wrap",
            marginBottom: 56,
          }}
        >
          {categories.map((cat) => (
            <a
              key={cat}
              href={`#cat-${cat.replace(/\s+/g, "-")}`}
              style={{
                padding: "12px 24px",
                borderRadius: 50,
                textDecoration: "none",
                cursor: "pointer",
                fontSize: 15,
                fontWeight: 500,
                fontFamily: "'Inter', sans-serif",
                backgroundColor: WHITE,
                color: GRAY_TEXT,
                boxShadow: "0 2px 8px rgba(0,0,0,0.06)",
                transition: "all 0.2s",
                display: "inline-flex",
                alignItems: "center",
                gap: 8,
              }}
              onMouseEnter={(e) => {
                const el = e.currentTarget as HTMLAnchorElement;
                el.style.backgroundColor = PRIMARY;
                el.style.color = WHITE;
                el.style.boxShadow = "0 4px 20px rgba(255,87,34,0.35)";
              }}
              onMouseLeave={(e) => {
                const el = e.currentTarget as HTMLAnchorElement;
                el.style.backgroundColor = WHITE;
                el.style.color = GRAY_TEXT;
                el.style.boxShadow = "0 2px 8px rgba(0,0,0,0.06)";
              }}
            >
              <span>{CATEGORY_ICONS[cat] || "🍽️"}</span>
              {cat}
            </a>
          ))}
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: 60, color: GRAY_MID, fontFamily: "'Inter', sans-serif" }}>
            Yükleniyor...
          </div>
        ) : (
          <div style={{ display: "flex", flexDirection: "column", gap: 56 }}>
            {categories.map((cat) => {
              const catItems = menuItems.filter((item) => item.category === cat);
              return (
                <div key={cat} id={`cat-${cat.replace(/\s+/g, "-")}`}>
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      marginBottom: 24,
                    }}
                  >
                    <span style={{ fontSize: 28 }}>{CATEGORY_ICONS[cat] || "🍽️"}</span>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: "clamp(1.3rem, 3vw, 1.8rem)",
                        fontWeight: 700,
                        color: BLACK,
                        fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                      }}
                    >
                      {cat}
                    </h3>
                    <div
                      style={{
                        flex: 1,
                        height: 2,
                        background: `linear-gradient(to right, ${PRIMARY}40, transparent)`,
                        borderRadius: 2,
                      }}
                    />
                  </div>
                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(auto-fill, minmax(340px, 1fr))",
                      gap: 16,
                    }}
                  >
                    {catItems.map((item) => (
                      <MenuCard key={item.id} item={item} />
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
}

function InfoCards() {
  const cards = [
    {
      icon: "🔥",
      title: "Taze & Lezzetli",
      desc: "Her gün taze hazırlanan malzemelerle pişirilen eşsiz döner lezzeti.",
    },
    {
      icon: "🚀",
      title: "Hızlı Teslimat",
      desc: "Siparişiniz en kısa sürede sıcak ve taze olarak kapınıza teslim edilir.",
    },
    {
      icon: "❤️",
      title: "Gülümseten Lezzet",
      desc: "Yılların birikimi ve sevgiyle hazırlanan özel döner tarifleri.",
    },
  ];

  return (
    <section
      style={{
        background: BLACK,
        padding: "80px 24px",
      }}
    >
      <div
        style={{
          maxWidth: 900,
          margin: "0 auto",
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
          gap: 32,
        }}
      >
        {cards.map((card) => (
          <div key={card.title} style={{ textAlign: "center" }}>
            <div style={{ fontSize: 48, marginBottom: 16 }}>{card.icon}</div>
            <h3
              style={{
                color: WHITE,
                fontSize: 20,
                fontWeight: 700,
                margin: "0 0 12px",
                fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
              }}
            >
              {card.title}
            </h3>
            <p
              style={{
                color: "rgba(255,255,255,0.55)",
                fontSize: 15,
                margin: 0,
                fontFamily: "'Inter', sans-serif",
                lineHeight: 1.6,
              }}
            >
              {card.desc}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer
      id="contact"
      style={{
        background: "#0a0a0a",
        padding: "60px 24px 32px",
        borderTop: `3px solid ${PRIMARY}`,
      }}
    >
      <div style={{ maxWidth: 900, margin: "0 auto" }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: 48,
            marginBottom: 48,
          }}
        >
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 20 }}>
              <img
                src={cdLogo}
                alt="ÇD Döner"
                style={{ width: 48, height: 48, borderRadius: "50%", objectFit: "cover" }}
              />
              <div>
                <div
                  style={{
                    color: WHITE,
                    fontSize: 18,
                    fontWeight: 700,
                    fontFamily: "'Plus Jakarta Sans', 'Inter', sans-serif",
                  }}
                >
                  ÇD Döner
                </div>
                <div
                  style={{
                    color: PRIMARY,
                    fontSize: 12,
                    fontFamily: "'Inter', sans-serif",
                    fontStyle: "italic",
                  }}
                >
                  Gülümseten Lezzet...
                </div>
              </div>
            </div>
            <p
              style={{
                color: "rgba(255,255,255,0.5)",
                fontSize: 14,
                fontFamily: "'Inter', sans-serif",
                lineHeight: 1.7,
                margin: 0,
              }}
            >
              Adana'nın sevilen döner markası. En taze malzemeler ve özel tarifimizle hazırlanan eşsiz döner lezzetini kapınıza getiriyoruz.
            </p>
          </div>

          <div>
            <h4
              style={{
                color: PRIMARY,
                fontSize: 13,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                margin: "0 0 20px",
                fontFamily: "'Inter', sans-serif",
              }}
            >
              İletişim
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
              <div style={{ display: "flex", gap: 12, alignItems: "flex-start" }}>
                <span style={{ fontSize: 18, flexShrink: 0, marginTop: 2 }}>📍</span>
                <span style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, fontFamily: "'Inter', sans-serif", lineHeight: 1.5 }}>
                  Gültele Mah. Elifsu Uludağ Cad. No: 138<br />Sarıçam / ADANA
                </span>
              </div>
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <span style={{ fontSize: 18, flexShrink: 0 }}>📞</span>
                <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                  <a
                    href="tel:+905321234567"
                    style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, fontFamily: "'Inter', sans-serif", textDecoration: "none" }}
                    onMouseEnter={(e) => ((e.target as HTMLAnchorElement).style.color = PRIMARY)}
                    onMouseLeave={(e) => ((e.target as HTMLAnchorElement).style.color = "rgba(255,255,255,0.7)")}
                  >
                    0532 123 45 67
                  </a>
                  <a
                    href="tel:+903221234567"
                    style={{ color: "rgba(255,255,255,0.7)", fontSize: 14, fontFamily: "'Inter', sans-serif", textDecoration: "none" }}
                    onMouseEnter={(e) => ((e.target as HTMLAnchorElement).style.color = PRIMARY)}
                    onMouseLeave={(e) => ((e.target as HTMLAnchorElement).style.color = "rgba(255,255,255,0.7)")}
                  >
                    0322 123 45 67
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div>
            <h4
              style={{
                color: PRIMARY,
                fontSize: 13,
                fontWeight: 600,
                textTransform: "uppercase",
                letterSpacing: "0.1em",
                margin: "0 0 20px",
                fontFamily: "'Inter', sans-serif",
              }}
            >
              Çalışma Saatleri
            </h4>
            <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
              {[
                { days: "Pazartesi – Cuma", hours: "10:00 – 23:00" },
                { days: "Cumartesi", hours: "10:00 – 24:00" },
                { days: "Pazar", hours: "11:00 – 23:00" },
              ].map((slot) => (
                <div
                  key={slot.days}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    paddingBottom: 8,
                    borderBottom: "1px solid rgba(255,255,255,0.07)",
                  }}
                >
                  <span style={{ color: "rgba(255,255,255,0.55)", fontSize: 14, fontFamily: "'Inter', sans-serif" }}>
                    {slot.days}
                  </span>
                  <span style={{ color: WHITE, fontSize: 14, fontWeight: 600, fontFamily: "'Inter', sans-serif" }}>
                    {slot.hours}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div
          style={{
            borderTop: "1px solid rgba(255,255,255,0.08)",
            paddingTop: 24,
            textAlign: "center",
            color: "rgba(255,255,255,0.3)",
            fontSize: 13,
            fontFamily: "'Inter', sans-serif",
          }}
        >
          © {new Date().getFullYear()} ÇD Döner. Tüm hakları saklıdır.
        </div>
      </div>
    </footer>
  );
}

export default function App() {
  return (
    <div style={{ margin: 0, padding: 0, fontFamily: "'Inter', sans-serif" }}>
      <Navbar />
      <Hero />
      <InfoCards />
      <MenuSection />
      <Footer />
    </div>
  );
}
