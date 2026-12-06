"use client";

import { ConfigProvider } from "antd";
import { ReactNode, useEffect } from "react";
import { partnerFontVars } from "../partner-fonts";

/** Antd tokens for the partner portal (login, register and /partner/*). */
export function PartnerTheme({ children }: { children: ReactNode }) {
  // Modals, dropdowns and messages render in <body>, so expose the font variables there too.
  useEffect(() => {
    const classes = partnerFontVars.split(" ");
    document.body.classList.add(...classes, "pp-body-scope");
    return () => document.body.classList.remove(...classes, "pp-body-scope");
  }, []);

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#1b1915",
          colorInfo: "#2450b8",
          colorError: "#b42318",
          colorSuccess: "#1e7247",
          colorWarning: "#9a5b05",
          colorText: "#1b1915",
          colorTextSecondary: "#77705f",
          colorTextPlaceholder: "#a39c8c",
          colorBorder: "#d8d1c2",
          colorBorderSecondary: "#e8e3d8",
          colorBgContainer: "#ffffff",
          colorBgLayout: "#f3f0e8",
          borderRadius: 10,
          borderRadiusLG: 16,
          borderRadiusSM: 8,
          fontFamily: "var(--pf-ui), system-ui, sans-serif",
          fontSize: 14,
          controlHeight: 40,
          controlHeightLG: 44,
        },
        components: {
          Button: {
            borderRadius: 10,
            borderRadiusLG: 10,
            borderRadiusSM: 8,
            fontWeight: 600,
            primaryShadow: "none",
            defaultShadow: "none",
            dangerShadow: "none",
            controlHeight: 40,
            controlHeightLG: 44,
          },
          Table: {
            headerBg: "#faf8f3",
            headerColor: "#77705f",
            rowHoverBg: "#fbf9f4",
            headerSplitColor: "transparent",
            borderColor: "#e8e3d8",
            cellPaddingBlock: 14,
            cellPaddingInline: 16,
          },
          Modal: { borderRadiusLG: 16, titleFontSize: 18 },
          Input: { borderRadius: 10, controlHeight: 42 },
          InputNumber: { borderRadius: 10, controlHeight: 42 },
          Select: { borderRadius: 10, controlHeight: 42 },
          DatePicker: { borderRadius: 10, controlHeight: 42 },
          Switch: { colorPrimary: "#1e7247", colorPrimaryHover: "#185f3b" },
          Dropdown: { borderRadiusLG: 12 },
        },
      }}
    >
      {children}
    </ConfigProvider>
  );
}
