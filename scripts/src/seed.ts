import { db, restaurantsTable, menuItemsTable } from "@workspace/db";

async function seed() {
  console.log("🌱 Seed verisi ekleniyor...");

  const restaurants = await db
    .insert(restaurantsTable)
    .values([
      {
        name: "Burger Palace",
        description: "En lezzetli burger ve fastfood seçenekleri",
        imageUrl: null,
        rating: 4.8,
        deliveryTime: "20-35 dk",
        minOrder: 75,
        category: "Burger",
      },
      {
        name: "Pizza House",
        description: "Geleneksel İtalyan tarifi ile taş fırın pizzalar",
        imageUrl: null,
        rating: 4.6,
        deliveryTime: "25-40 dk",
        minOrder: 60,
        category: "Pizza",
      },
      {
        name: "ÇD Döner",
        description: "Gülümseten lezzet - Günlük taze döner ve Türk mutfağı lezzetleri",
        imageUrl: null,
        rating: 4.9,
        deliveryTime: "15-25 dk",
        minOrder: 50,
        category: "Türk Mutfağı",
      },
      {
        name: "Sushi Garden",
        description: "Taze malzemelerle hazırlanan otantik Japon mutfağı",
        imageUrl: null,
        rating: 4.7,
        deliveryTime: "35-50 dk",
        minOrder: 100,
        category: "Japon",
      },
    ])
    .returning();

  const [burger, pizza, doner, sushi] = restaurants;

  await db.insert(menuItemsTable).values([
    // Burger Palace
    { restaurantId: burger.id, name: "Klasik Burger", description: "Dana köfte, marul, domates, soğan", price: 89, category: "Burgerler" },
    { restaurantId: burger.id, name: "Çift Katlı Burger", description: "İki katlı dana köfte, özel sos", price: 119, category: "Burgerler" },
    { restaurantId: burger.id, name: "Tavuk Burger", description: "Izgara tavuk, avokado, marul", price: 79, category: "Burgerler" },
    { restaurantId: burger.id, name: "Patates Kızartması", description: "Çıtır patates kızartması", price: 35, category: "Yanlar" },
    { restaurantId: burger.id, name: "Soğan Halkası", description: "Altın sarısı soğan halkası", price: 40, category: "Yanlar" },
    { restaurantId: burger.id, name: "Kola", description: "330ml", price: 20, category: "İçecekler" },
    { restaurantId: burger.id, name: "Ayran", description: "Ev yapımı ayran", price: 15, category: "İçecekler" },

    // Pizza House
    { restaurantId: pizza.id, name: "Margarita", description: "Domates sosu, mozzarella, fesleğen", price: 85, category: "Pizzalar" },
    { restaurantId: pizza.id, name: "Pepperoni", description: "Domates sosu, mozzarella, pepperoni", price: 99, category: "Pizzalar" },
    { restaurantId: pizza.id, name: "4 Peynirli", description: "Mozzarella, parmesan, gouda, cheddar", price: 109, category: "Pizzalar" },
    { restaurantId: pizza.id, name: "Karışık", description: "Sosis, mantar, biber, mısır, zeytin", price: 105, category: "Pizzalar" },
    { restaurantId: pizza.id, name: "Sarımsaklı Ekmek", description: "Tereyağı, sarımsak, maydanoz", price: 30, category: "Yanlar" },
    { restaurantId: pizza.id, name: "Kola", description: "330ml", price: 20, category: "İçecekler" },

    // Döner Usta
    { restaurantId: doner.id, name: "Tavuk Döner", description: "Taze pide ekmeği ile tavuk döner", price: 65, category: "Dönerler" },
    { restaurantId: doner.id, name: "Et Döner", description: "Dana eti ile lezzetli döner", price: 80, category: "Dönerler" },
    { restaurantId: doner.id, name: "Karışık Döner", description: "Tavuk ve et karışık döner", price: 90, category: "Dönerler" },
    { restaurantId: doner.id, name: "Köfte Ekmek", description: "Izgara köfte, salata, domates", price: 55, category: "Diğer" },
    { restaurantId: doner.id, name: "Çorba", description: "Günlük taze mercimek çorbası", price: 25, category: "Diğer" },
    { restaurantId: doner.id, name: "Ayran", description: "Soğuk ayran", price: 12, category: "İçecekler" },

    // Sushi Garden
    { restaurantId: sushi.id, name: "Salmon Roll (8 adet)", description: "Taze somon, salatalık, avokado", price: 145, category: "Sushi Rolls" },
    { restaurantId: sushi.id, name: "Tuna Roll (8 adet)", description: "Orkinos, salatalık, susamlı", price: 155, category: "Sushi Rolls" },
    { restaurantId: sushi.id, name: "California Roll (8 adet)", description: "Yengeç, avokado, salatalık", price: 135, category: "Sushi Rolls" },
    { restaurantId: sushi.id, name: "Gyoza (6 adet)", description: "Buharda pişirilmiş Japon mantısı", price: 95, category: "Başlangıçlar" },
    { restaurantId: sushi.id, name: "Miso Çorbası", description: "Geleneksel Japon çorbası", price: 45, category: "Başlangıçlar" },
    { restaurantId: sushi.id, name: "Yeşil Çay", description: "Sıcak Japon yeşil çayı", price: 30, category: "İçecekler" },
  ]);

  console.log("✅ Seed tamamlandı!");
  process.exit(0);
}

seed().catch((err) => {
  console.error("Seed hatası:", err);
  process.exit(1);
});
