import { useState } from "react";
import { useLocation } from "wouter";
import { ArrowLeft, Star } from "lucide-react";
import { useMutation } from "@tanstack/react-query";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { API, RESTAURANT_ID } from "@/lib/utils";

const BASE = import.meta.env.BASE_URL;

export default function RateRestaurantPage() {
  const { phone } = useAuth();
  const [, navigate] = useLocation();
  const [rating, setRating] = useState(0);
  const [hovered, setHovered] = useState(0);
  const [comment, setComment] = useState("");

  const mutation = useMutation({
    mutationFn: async () => {
      const res = await fetch(`${API}/ratings`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          restaurantId: RESTAURANT_ID,
          rating,
          comment: comment.trim() || null,
          phoneNumber: phone,
        }),
      });
      if (!res.ok) throw new Error("Değerlendirme gönderilemedi");
      return res.json();
    },
    onSuccess: () => {
      toast.success("Değerlendirmeniz alındı, teşekkürler!");
      navigate(`${BASE}menu`);
    },
    onError: (err: Error) => {
      toast.error(err.message);
    },
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (rating === 0) {
      toast.error("Lütfen yıldız seçin");
      return;
    }
    mutation.mutate();
  }

  const stars = [1, 2, 3, 4, 5];
  const labels = ["", "Berbat", "Kötü", "İdare eder", "İyi", "Mükemmel"];

  return (
    <div className="min-h-screen flex flex-col bg-gray-50">
      <div className="bg-white border-b border-gray-100 px-4 py-4 flex items-center gap-3">
        <button onClick={() => navigate(`${BASE}menu`)} className="p-2 rounded-full hover:bg-gray-100">
          <ArrowLeft size={20} />
        </button>
        <h1 className="font-bold text-lg">Restoran Değerlendir</h1>
      </div>

      <div className="flex-1 p-6">
        <div className="bg-white rounded-3xl p-6 shadow-sm">
          <div className="text-center mb-8">
            <div className="text-5xl mb-3">🥙</div>
            <h2 className="text-xl font-bold text-gray-800">ÇD Döner Sarıçam</h2>
            <p className="text-gray-500 text-sm mt-1">Deneyiminizi puanlayın</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <div className="flex justify-center gap-3 mb-2">
                {stars.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setRating(s)}
                    onMouseEnter={() => setHovered(s)}
                    onMouseLeave={() => setHovered(0)}
                    className="transition-transform hover:scale-110"
                  >
                    <Star
                      size={40}
                      className={`transition-colors ${
                        s <= (hovered || rating)
                          ? "fill-yellow-400 text-yellow-400"
                          : "text-gray-200"
                      }`}
                    />
                  </button>
                ))}
              </div>
              {(hovered || rating) > 0 && (
                <p className="text-center text-sm font-medium text-gray-600">
                  {labels[hovered || rating]}
                </p>
              )}
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Yorumunuz (opsiyonel)
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Yemek, hizmet veya teslimat hakkında görüşünüz..."
                rows={4}
                className="w-full border-2 border-gray-100 rounded-2xl px-4 py-3 text-sm focus:outline-none focus:border-orange-400 resize-none transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={rating === 0 || mutation.isPending}
              className="w-full py-4 rounded-2xl font-bold text-white transition-all disabled:opacity-50"
              style={{ background: "var(--primary)" }}
            >
              {mutation.isPending ? "Gönderiliyor..." : "Değerlendirmeyi Gönder"}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
