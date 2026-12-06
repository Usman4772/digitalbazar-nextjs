import type { Metadata } from "next";
import { Suspense } from "react";
import { AntdProvider } from "./components/antd-provider";
import HeroRouteObserver from "./components/hero-route-observer";
import "./globals.css";
import "./portal.css";
import "./commerce.css";
import { StoreProvider } from "./components/store";

export const metadata: Metadata = {
  title: "Sab aik jaga — Every local store. One effortless bazaar.",
  description: "Discover verified local businesses across Pakistan, from fashion and tech to home and gifts, all in one place.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {/* AntdRegistry seeds CSS cache with Math.random(); Suspense keeps that out of the prerender shell. */}
        <Suspense fallback={null}>
          <AntdProvider>
            <Suspense fallback={null}>
              <StoreProvider>
                <Suspense fallback={null}>
                  <HeroRouteObserver />
                </Suspense>
                {children}
              </StoreProvider>
            </Suspense>
          </AntdProvider>
        </Suspense>
      </body>
    </html>
  );
}
