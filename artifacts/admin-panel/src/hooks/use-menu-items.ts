import { useQuery, useMutation } from "@tanstack/react-query";

const API = "/api";

export const getListMenuItemsQueryKey = ({ restaurantId }: { restaurantId: number }) =>
  ["menu-items", restaurantId] as const;

export function useListMenuItems({ restaurantId }: { restaurantId: number }) {
  return useQuery({
    queryKey: getListMenuItemsQueryKey({ restaurantId }),
    queryFn: async () => {
      const res = await fetch(`${API}/restaurants/${restaurantId}/menu-items`);
      if (!res.ok) throw new Error("Menü yüklenemedi");
      return res.json() as Promise<any[]>;
    },
  });
}

export function useCreateMenuItem(options?: { mutation?: { onSuccess?: () => void; onError?: (err: any) => void } }) {
  return useMutation({
    mutationFn: async ({ data }: { data: any }) => {
      const res = await fetch(`${API}/menu-items`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Ürün eklenemedi");
      }
      return res.json();
    },
    onSuccess: options?.mutation?.onSuccess,
    onError: options?.mutation?.onError,
  });
}

export function useUpdateMenuItem(options?: { mutation?: { onSuccess?: () => void; onError?: (err: any) => void } }) {
  return useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      const res = await fetch(`${API}/menu-items/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ data }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Ürün güncellenemedi");
      }
      return res.json();
    },
    onSuccess: options?.mutation?.onSuccess,
    onError: options?.mutation?.onError,
  });
}

export function useDeleteMenuItem(options?: { mutation?: { onSuccess?: () => void; onError?: (err: any) => void } }) {
  return useMutation({
    mutationFn: async ({ id }: { id: number }) => {
      const res = await fetch(`${API}/menu-items/${id}`, { method: "DELETE" });
      if (!res.ok && res.status !== 204) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err?.error ?? "Ürün silinemedi");
      }
    },
    onSuccess: options?.mutation?.onSuccess,
    onError: options?.mutation?.onError,
  });
}
