"use client";

export const ADMIN_PAGE_SIZE_OPTIONS = [6, 12, 24, 48] as const;
export const DEFAULT_PAGE_SIZE = 6;

type Props = {
  page: number;
  limit: number;
  total: number;
  onPageChange: (page: number) => void;
  onLimitChange: (limit: number) => void;
  noun?: string;
};

export function AdminPager({
  page,
  limit,
  total,
  onPageChange,
  onLimitChange,
  noun = "items",
}: Props) {
  const totalPages = Math.max(1, Math.ceil(total / limit) || 1);
  const safePage = Math.min(page, totalPages);
  const from = total === 0 ? 0 : (safePage - 1) * limit + 1;
  const to = Math.min(safePage * limit, total);

  return (
    <div className="ap-pager">
      <span className="ap-pager-total">
        {total === 0
          ? `No ${noun}`
          : `Showing ${from}–${to} of ${total} ${noun}`}
      </span>
      <label className="ap-pager-size">
        Per page
        <select
          className="ap-select"
          value={limit}
          onChange={(e) => onLimitChange(Number(e.target.value))}
          aria-label="Rows per page"
        >
          {ADMIN_PAGE_SIZE_OPTIONS.map((n) => (
            <option key={n} value={n}>
              {n}
            </option>
          ))}
        </select>
      </label>
      <div className="ap-pager-nav">
        <button
          type="button"
          className="ap-btn ap-btn-secondary ap-btn-sm"
          disabled={safePage <= 1}
          onClick={() => onPageChange(safePage - 1)}
        >
          Previous
        </button>
        <span className="ap-pager-page">
          {safePage} / {totalPages}
        </span>
        <button
          type="button"
          className="ap-btn ap-btn-secondary ap-btn-sm"
          disabled={safePage >= totalPages}
          onClick={() => onPageChange(safePage + 1)}
        >
          Next
        </button>
      </div>
    </div>
  );
}
