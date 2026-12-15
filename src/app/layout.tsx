import Solicitud from '@/components/Solicitud';
import React from "react";
import "./globals.css";
import AnalyticsPixel from "@/components/AnalyticsPixel";
import CookieConsent from "@/components/CookieConsent";
import AnaliticaWeb from "@/components/AnaliticaWeb";
import CapturaVendedor from "@/components/CapturaVendedor";

export const metadata = {
  metadataBase: new URL("https://dkitchencorporate.es"),
  title: "DKitchen Corporate | App de pedidos propia y marcas para cocinas de reparto",
  description: "Tu propia app de pedidos sin comisión por pedido y marcas de comida a domicilio listas para tu cocina. Carta digital QR, eventos y auditoría como servicios adicionales.",
  keywords: ["carta digital qr restaurante", "menú qr", "app propia restaurante sin comisiones", "digitalización restaurantes", "eventos para restaurantes", "dark kitchen multimarca", "marcas virtuales", "alérgenos carta"],
  authors: [{ name: "DKitchen Corporate" }],
  // Verificación del dominio en Meta (Muse, 15/12/2026): porfolio Dkitchen Corp.
  other: { "facebook-domain-verification": "yljy4kmx0nk23z8qujr38eaoanjfi7" },
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  // La imagen para compartir la genera cada página (opengraph-image.tsx).
  openGraph: {
    title: "DKitchen · Tus pedidos, con tu propia app",
    description: "App de pedidos propia sin comisión por pedido y marcas de comida a domicilio. Te la enseñamos montada antes de pagar.",
    url: "https://dkitchencorporate.es",
    siteName: "DKitchen",
    locale: "es_ES",
    type: "website",
  },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/favicon-96.png", sizes: "96x96", type: "image/png" }, { url: "/favicon-48.png", sizes: "48x48", type: "image/png" }, { url: "/favicon-32.png", sizes: "32x32", type: "image/png" }], apple: "/apple-touch-icon.png" },
  manifest: "/manifest.webmanifest",
  twitter: {
    card: "summary_large_image",
    title: "DKitchen · Tus pedidos, con tu propia app",
    description: "Tu propia app de pedidos, con tu marca y sin comisión por pedido. Te la enseñamos montada antes de pagar.",
  }
};

import { Inter, Bricolage_Grotesque, Cormorant_Garamond } from "next/font/google";

const inter = Inter({ subsets: ["latin"] });
// Identidad 29/09/2026: titulares en Bricolage Grotesque; Cormorant para las cartas de muestra.
const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["400", "500", "600", "700"], variable: "--fuente-display", display: "swap" });
const serifWeb = Cormorant_Garamond({ subsets: ["latin"], weight: ["500", "600"], style: ["normal", "italic"], variable: "--fuente-serif-web", display: "swap" });

// NAP coherente con Google Business (08/10/2026): empresa de área de servicio en
// toda España, sin calle publicada. `sameAs` enlaza los perfiles oficiales para
// que Google una la web, la ficha y las redes en una sola entidad.
const jsonLdOrganizacion = {
  "@context": "https://schema.org",
  "@type": "Organization",
  "@id": "https://dkitchencorporate.es/#organizacion",
  name: "DKitchen Corporate",
  alternateName: "DKitchen",
  url: "https://dkitchencorporate.es",
  logo: "https://dkitchencorporate.es/icon-512.png",
  image: "https://dkitchencorporate.es/icon-512.png",
  description: "Digitalización para hostelería sin comisiones: carta digital con QR, app de pedidos propia, eventos gastronómicos llave en mano y dark kitchen multimarca.",
  email: "dkitchen@dkitchencorporate.es",
  telephone: "+34622652659",
  address: { "@type": "PostalAddress", addressCountry: "ES" },
  areaServed: { "@type": "Country", name: "España" },
  sameAs: [
    "https://www.instagram.com/dkitchen_es/",
    "https://www.facebook.com/dkitchencorporate",
    "https://www.tiktok.com/@dkitchencorporate",
    "https://x.com/dkitchen_es",
    "https://www.linkedin.com/company/dkitchencorporate/",
  ],
  contactPoint: {
    "@type": "ContactPoint",
    telephone: "+34622652659",
    email: "dkitchen@dkitchencorporate.es",
    contactType: "customer service",
    areaServed: "ES",
    availableLanguage: "Spanish",
  },
};

const jsonLdWeb = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": "https://dkitchencorporate.es/#web",
  name: "DKitchen Corporate",
  url: "https://dkitchencorporate.es",
  inLanguage: "es-ES",
  publisher: { "@id": "https://dkitchencorporate.es/#organizacion" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" suppressHydrationWarning>
      <body className={`${inter.className} ${display.variable} ${serifWeb.variable} bg-background text-foreground antialiased`}>
        {/* Web dual (07/12): marca el modo licenciado antes de pintar, para que no se vea nada de licencias ni un instante. */}
        <script dangerouslySetInnerHTML={{ __html: "(function(){try{var v=(new URLSearchParams(location.search).get('v')||'').trim().toUpperCase();if(!/^[A-Z0-9]{3,12}$/.test(v)){var m=document.cookie.match(/(?:^|; )dk_v=([A-Z0-9]{3,12})/);v=m?m[1]:(sessionStorage.getItem('dk_v_sesion')||'');}if(/^[A-Z0-9]{3,12}$/.test(v)){document.documentElement.setAttribute('data-vendedor',v);sessionStorage.setItem('dk_v_sesion',v);if(location.pathname.indexOf('/emprende')===0||location.pathname.indexOf('/pagar/licencia')===0)location.replace('/');}}catch(e){}})();" }} />
        <script
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{ __html: JSON.stringify([jsonLdOrganizacion, jsonLdWeb]) }}
        />
        <AnalyticsPixel />
        {children}
        <Solicitud />
        <CookieConsent />
        <AnaliticaWeb />
        <CapturaVendedor />
      </body>
    </html>
  );
}
