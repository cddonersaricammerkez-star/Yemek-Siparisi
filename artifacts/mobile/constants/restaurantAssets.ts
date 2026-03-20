// Restoran ID'lerine göre yerel logo haritası
const restaurantLogos: Record<number, ReturnType<typeof require>> = {
  3: require("@/assets/images/cd-doner-logo.jpeg"),
};

export function getRestaurantLogo(id: number) {
  return restaurantLogos[id] ?? null;
}
