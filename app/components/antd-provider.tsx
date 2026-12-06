"use client";

import { AntdRegistry } from "@ant-design/nextjs-registry";
import { ConfigProvider } from "antd";
import { ReactNode } from "react";

export function AntdProvider({ children }: { children: ReactNode }) {
  return (
    <AntdRegistry>
      <ConfigProvider
        theme={{
          token: {
            colorPrimary: "#c24b2a",
            colorInfo: "#3f6ec9",
            colorError: "#a4362a",
            colorSuccess: "#1e7247",
            colorWarning: "#9a5b05",
            colorText: "#241f1a",
            colorTextSecondary: "#7a7368",
            colorBorder: "#ddd6cb",
            colorBgContainer: "#ffffff",
            borderRadius: 14,
            borderRadiusLG: 20,
            fontFamily: "var(--body)",
            controlHeight: 42,
            controlHeightLG: 46,
          },
          components: {
            Modal: {
              borderRadiusLG: 20,
              paddingContentHorizontalLG: 28,
              titleFontSize: 20,
              titleLineHeight: 1.35,
            },
            Button: {
              borderRadius: 999,
              controlHeight: 42,
              controlHeightLG: 46,
              fontWeight: 700,
              primaryShadow: "none",
            },
            Table: {
              headerBg: "#faf8f4",
              headerColor: "#7a7368",
              rowHoverBg: "#fbf8f3",
              headerSplitColor: "transparent",
              borderColor: "#f0ece5",
              borderRadius: 20,
            },
            Input: {
              borderRadius: 999,
              controlHeight: 44,
            },
            Select: {
              borderRadius: 14,
              controlHeight: 46,
            },
            DatePicker: {
              borderRadius: 14,
              controlHeight: 44,
            },
            Segmented: {
              trackBg: "#f3efe7",
              itemSelectedBg: "#ffffff",
              itemSelectedColor: "#3f6ec9",
              borderRadius: 999,
              borderRadiusSM: 999,
            },
            Tag: {
              borderRadiusSM: 999,
            },
          },
        }}
        modal={{
          centered: true,
        }}
      >
        {children}
      </ConfigProvider>
    </AntdRegistry>
  );
}
