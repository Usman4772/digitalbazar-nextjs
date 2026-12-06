import { STATUS_LABEL, type OrderStatus } from "../../lib/order-api";

export function OrderStatusTag({ status }: { status: OrderStatus }) {
  return <span className={`pp-pill is-${status}`}>{STATUS_LABEL[status]}</span>;
}

export function formatPkt(value: string | Date, withTime = true) {
  return new Date(value).toLocaleString("en-PK", {
    dateStyle: "medium",
    ...(withTime ? { timeStyle: "short" as const } : {}),
    timeZone: "Asia/Karachi",
  });
}
