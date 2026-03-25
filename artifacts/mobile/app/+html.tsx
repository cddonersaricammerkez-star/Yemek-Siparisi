import { ScrollViewStyleReset } from "expo-router/html";
import type { PropsWithChildren } from "react";

export default function Root({ children }: PropsWithChildren) {
  return (
    <html lang="tr">
      <head>
        <meta charSet="utf-8" />
        <meta httpEquiv="X-UA-Compatible" content="IE=edge" />
        <meta
          name="viewport"
          content="width=device-width, initial-scale=1, shrink-to-fit=no, viewport-fit=cover"
        />

        {/* PWA: Temel */}
        <meta name="application-name" content="ÇD Döner GO" />
        <meta name="theme-color" content="#FF5722" />
        <link rel="manifest" href="/manifest.json" />

        {/* PWA: iOS Safari "Ana Ekrana Ekle" */}
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="ÇD - GO" />
        <link rel="apple-touch-icon" href="/icons/icon-512.png" />
        <link rel="apple-touch-icon" sizes="180x180" href="/icons/icon-512.png" />

        {/* PWA: Favicon */}
        <link rel="icon" type="image/png" href="/icons/icon-512.png" />

        {/* Splash ekranı rengini turuncu yap */}
        <meta name="msapplication-TileColor" content="#FF5722" />

        {/* Expo scroll sıfırlama */}
        <ScrollViewStyleReset />

        {/* Servis Worker kaydı */}
        <script dangerouslySetInnerHTML={{
          __html: `
            if ('serviceWorker' in navigator) {
              window.addEventListener('load', function() {
                navigator.serviceWorker.register('/sw.js').catch(function() {});
              });
            }
          `
        }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
