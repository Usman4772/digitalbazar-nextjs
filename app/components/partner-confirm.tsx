"use client";

import { Modal } from "antd";
import type { ReactNode } from "react";
import { PIcon } from "./partner-icons";
import { Spinner } from "./spinner";

type Props = {
  open: boolean;
  title: ReactNode;
  subtitle?: ReactNode;
  children?: ReactNode;
  confirmLabel: ReactNode;
  cancelLabel?: string;
  tone?: "ok" | "danger" | "warn";
  icon?: string;
  busy?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
};

/** Small confirmation modal used before every consequential partner action. */
export function PartnerConfirm({
  open,
  title,
  subtitle,
  children,
  confirmLabel,
  cancelLabel = "Not now",
  tone = "ok",
  icon,
  busy = false,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Modal
      className="pp-modal"
      open={open}
      onCancel={() => !busy && onCancel()}
      centered
      width={460}
      destroyOnHidden
      mask={{ closable: !busy }}
      footer={null}
      styles={{ mask: { backdropFilter: "blur(3px)" } }}
    >
      <div className="pp-confirm">
        <span className={`pp-confirm-ico${tone === "danger" ? " is-danger" : tone === "warn" ? " is-warn" : ""}`}>
          <PIcon name={icon ?? (tone === "danger" ? "trash" : tone === "warn" ? "alert" : "check")} />
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h3>{title}</h3>
          {subtitle ? <span className="pp-sub">{subtitle}</span> : null}
          {children ? <p>{children}</p> : null}
        </div>
      </div>
      <div className="pp-modal-foot" style={{ marginTop: 18 }}>
        <button type="button" className="pp-btn pp-btn-secondary" onClick={onCancel} disabled={busy}>
          {cancelLabel}
        </button>
        <button
          type="button"
          className={`pp-btn ${tone === "danger" ? "pp-btn-danger-solid" : "pp-btn-primary"}`}
          onClick={onConfirm}
          disabled={busy}
        >
          {busy ? <Spinner size="sm" className="is-light" /> : null}
          {confirmLabel}
        </button>
      </div>
    </Modal>
  );
}
