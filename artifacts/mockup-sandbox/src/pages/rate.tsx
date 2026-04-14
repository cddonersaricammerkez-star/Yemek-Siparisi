import { useState } from "react";
import { useLocation, useParams } from "wouter";
import { ArrowLeft, Star } from "lucide-react";

const RESTAURANT_ID = 3;

export default function Rate() {
  const [, navigate] = useLocation();
  const params = useParams<{ orderId: string }>();
  const orderId = params.orderId;

  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    if (rating === 0 || submitting) return;
    setSubmitting(true);
    setError("");
    try {
      const res = await fetch("/api/ratings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: RESTAURANT_ID,
          orderId,
          rating,
          comment: comment.trim() || undefined,
        }),
      });
      if (!res.ok) throw new Error("Değerlendirme gönderilemedi");
      setDone(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  if (done) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-background px-6 text-center">
        <div className="text-6xl mb-5">⭐</div>
        <h2 className="text-xl font-bold text-foreground mb-2">Değerlendirmeniz Alındı!</h2>
        <p className="text-sm text-muted-foreground mb-8">Geri bildiriminiz için teşekkür ederiz.</p>
        <button
          onClick={() => navigate("/menu")}
          className="px-8 py-3.5 rounded-2xl text-white font-bold"
          style={{ background: "linear-gradient(135deg, #FF5722, #E64A19)" }}
        >
          Menüye Dön
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <div className="sticky top-0 z-40 bg-card border-b border-border">
        <div className="flex items-center gap-3 px-4 py-4">
          <button
            onClick={() => navigate("/menu")}
            className="w-9 h-9 flex items-center justify-center rounded-xl hover:bg-secondary transition-colors"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <h1 className="font-bold text-lg text-foreground">Siparişi Değerlendir</h1>
        </div>
      </div>

      <div className="flex-1 flex flex-col items-center p-6">
        <div className="w-full max-w-sm space-y-8">
          {/* Stars */}
          <div className="flex flex-col items-center gap-4">
            <p className="text-base font-semibold text-foreground">Siparişinizi nasıl buldunuz?</p>
            <div className="flex items-center gap-3">
              {[1, 2, 3, 4, 5].map(n => (
                <button
                  key={n}
                  onClick={() => setRating(n)}
                  onMouseEnter={() => setHovered(n)}
                  onMouseLeave={() => setHovered(0)}
                  className="transition-transform active:scale-90 hover:scale-110"
                >
                  <Star
                    className={`w-10 h-10 transition-colors ${
                      n <= (hovered || rating)
                        ? "text-amber-400 fill-amber-400"
                        : "text-muted-foreground"
                    }`}
                  />
                </button>
              ))}
            </div>
            {rating > 0 && (
              <p className="text-sm font-semibold text-foreground">
                {["", "Çok Kötü", "Kötü", "Orta", "İyi", "Mükemmel"][rating]}
              </p>
            )}
          </div>

          {/* Comment */}
          <div>
            <label className="block text-sm font-medium text-foreground mb-2">
              Yorumunuz <span className="text-muted-foreground font-normal">(isteğe bağlı)</span>
            </label>
            <textarea
              value={comment}
              onChange={e => setComment(e.target.value)}
              placeholder="Siparişiniz hakkındaki düşüncelerinizi paylaşın…"
              rows={4}
              className="w-full px-4 py-3 rounded-2xl border-2 border-border focus:border-primary bg-card text-sm outline-none resize-none transition-all"
            />
          </div>

          {error && <p className="text-sm text-destructive text-center font-medium">{error}</p>}

          <button
            onClick={handleSubmit}
            disabled={rating === 0 || submitting}
            className="w-full h-14 rounded-2xl text-white font-bold text-base disabled:opacity-40 disabled:cursor-not-allowed transition-all active:scale-[0.98]"
            style={{ background: rating > 0 ? "linear-gradient(135deg, #FF5722, #E64A19)" : "#ccc" }}
          >
            {submitting ? "Gönderiliyor…" : "Değerlendirmeyi Gönder"}
          </button>
        </div>
      </div>
    </div>
  );
}
