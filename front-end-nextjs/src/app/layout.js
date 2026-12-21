import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import Script from "next/script";
import Providers from "./providers";
import GoogleTagManager from "../components/GoogleTagManager";
import ConsentBanner from "../components/ConsentBanner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata = {
  title: "PRmate Code Reviewer",
  description: "Gradual migration frontend for PRmate",
};

export default function RootLayout({ children }) {
    return (
        <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
        <body>
        {/* Next.js injects beforeInteractive scripts into <head> automatically. */}
        <Script
            id="consent-default"
            strategy="beforeInteractive"
            dangerouslySetInnerHTML={{
                __html: `
            window.dataLayer = window.dataLayer || [];
            function gtag(){dataLayer.push(arguments);}
            gtag('consent', 'default', {
              'analytics_storage':  'denied',
              'ad_storage':         'denied',
              'ad_user_data':       'denied',
              'ad_personalization': 'denied',
              'wait_for_update':    500
            });
          `,
            }}
        />

        {/* GTM noscript fallback */}
        <noscript
            dangerouslySetInnerHTML={{
                __html: `<iframe src="https://www.googletagmanager.com/ns.html?id=GTM-WBFHDLW8"
              height="0" width="0" style="display:none;visibility:hidden"></iframe>`,
            }}
        />

        {/* GTM script */}
        <GoogleTagManager />

        <Providers>
            <ConsentBanner />
            {children}
        </Providers>
        </body>
        </html>
    );
}
