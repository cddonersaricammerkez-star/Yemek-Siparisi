# Workspace

## Overview

pnpm workspace monorepo using TypeScript. Yemek sipariş uygulaması (React Native/Expo + Express API + PostgreSQL).

## Stack

- **Monorepo tool**: pnpm workspaces
- **Node.js version**: 24
- **Package manager**: pnpm
- **TypeScript version**: 5.9
- **API framework**: Express 5
- **Database**: PostgreSQL + Drizzle ORM
- **Validation**: Zod, `drizzle-zod`
- **API codegen**: Orval (from OpenAPI spec)
- **Build**: esbuild (CJS bundle)
- **Mobile**: Expo (React Native) with Expo Router

## Structure

```text
artifacts-monorepo/
├── artifacts/              # Deployable applications
│   ├── api-server/         # Express API server
│   └── mobile/             # Expo mobile app
├── lib/                    # Shared libraries
│   ├── api-spec/           # OpenAPI spec + Orval codegen config
│   ├── api-client-react/   # Generated React Query hooks
│   ├── api-zod/            # Generated Zod schemas from OpenAPI
│   └── db/                 # Drizzle ORM schema + DB connection
├── scripts/                # Utility scripts
│   └── src/seed.ts         # Seed script for demo data
├── pnpm-workspace.yaml
├── tsconfig.base.json
├── tsconfig.json
└── package.json
```

## App Features

- **Kullanıcı Girişi**: Telefon numarası ile giriş (AsyncStorage)
- **Restoran Listesi**: Tüm restoranlar listelenir (4 adet seed)
- **Restoran Menüsü**: Her restoranın menüsü kategori bazlı
- **Sepet**: Ürün ekleme/çıkarma, adet güncelleme
- **Sipariş**: Ek not, ödeme yöntemi (nakit/kart), telefon numarası
- **Sipariş Onayı**: Animasyonlu onay ekranı
- **Admin Paneli**: Tüm siparişleri listeler (30s auto-refresh)

## Database Schema

- `restaurants` - Restoran bilgileri
- `menu_items` - Menü ürünleri (restaurant_id FK)
- `orders` - Siparişler (phone, items JSON, payment_method, note)

## API Endpoints

- `GET /api/restaurants` - Tüm restoranlar
- `GET /api/restaurants/:id` - Restoran + menü
- `POST /api/orders` - Sipariş oluştur
- `GET /api/orders/admin` - Admin sipariş listesi

## Restaurant Logos

Local logo assets mapped in `artifacts/mobile/constants/restaurantAssets.ts`
- Restaurant ID 3 (ÇD Döner): `assets/images/cd-doner-logo.jpeg`
