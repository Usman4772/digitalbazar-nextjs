"use client";

import { App } from "antd";
import Link from "next/link";
import type { ReactNode } from "react";
import "../partner.css";
import { partnerFontVars } from "../partner-fonts";
import { PIcon } from "./partner-icons";
import { PartnerTheme } from "./partner-theme";

const POINTS = [
  { icon: "orders", title: "Orders in one list", text: "Confirm, ship and deliver with one tap per order." },
  { icon: "box", title: "Stock that stays honest", text: "Sizes and colors update the moment something sells." },
  { icon: "cash", title: "Know your profit", text: "Your cost stays private. We show what you actually earn." },
];

/** Split layout for partner sign in, register and business picker. */
export function PartnerAuthShell({
  children,
  wide,
  aside,
}: {
  children: ReactNode;
  wide?: boolean;
  aside?: ReactNode;
}) {
  return (
    <PartnerTheme>
      <App>
        <div className={`pa ${partnerFontVars}`}>
          <div className={`pa-split${wide ? " is-wide" : ""}`}>
            <aside className="pa-panel">
              <Link href="/" className="pa-brand" aria-label="Sab aik jaga home">
                <span className="pp-brand-mark" aria-hidden>
                  S<i />
                </span>
                <span>
                  <b>sab aik jaga</b>
                  <small>Partner portal</small>
                </span>
              </Link>
              <div className="pa-panel-body">
                {aside ?? (
                  <>
                    <p className="pa-eyebrow">
                      <span className="pa-dot" /> For business partners
                    </p>
                    <h2>Your stall on Pakistan&rsquo;s bazaar, in one place.</h2>
                    <ul className="pa-points">
                      {POINTS.map((p) => (
                        <li key={p.title}>
                          <span className="pa-point-ico">
                            <PIcon name={p.icon} size={17} />
                          </span>
                          <span>
                            <strong>{p.title}</strong>
                            <small>{p.text}</small>
                          </span>
                        </li>
                      ))}
                    </ul>
                  </>
                )}
              </div>
              <Link href="/" className="pa-back">
                <PIcon name="chevl" size={14} /> Back to the bazaar
              </Link>
            </aside>
            <main id="main" className="pa-main">
              {children}
            </main>
          </div>
        </div>
      </App>
    </PartnerTheme>
  );
}
