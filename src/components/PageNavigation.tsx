import { CaretLeft, CaretRight } from "@/components/icons";

export function PageNavigation({
  page,
  pageSize,
  total,
  pending = false,
  onPage,
  label = "Results Pages"
}: {
  page: number;
  pageSize: number;
  total: number;
  pending?: boolean;
  onPage: (page: number) => void;
  label?: string;
}) {
  if (
    !Number.isFinite(total) ||
    !Number.isFinite(pageSize) ||
    !Number.isFinite(page) ||
    pageSize <= 0 ||
    total <= pageSize
  )
    return null;
  const count = Math.ceil(total / pageSize);
  const first = Math.max(1, Math.min(page - 2, count - 4));
  const pages = Array.from({ length: Math.min(5, count) }, (_, index) => first + index);
  return (
    <nav className="pagination" aria-label={label}>
      <span className="pagination-info">
        {((page - 1) * pageSize + 1).toLocaleString()}–
        {Math.min(total, page * pageSize).toLocaleString()} of {total.toLocaleString()}
      </span>
      <button
        type="button"
        className="button subtle pagination-direction"
        aria-label="Previous"
        disabled={pending || page <= 1}
        onClick={() => onPage(page - 1)}
      >
        <CaretLeft size={18} />
      </button>
      {pages.map(value => (
        <button
          type="button"
          key={value}
          className={`button ${value === page ? "" : "subtle"}`}
          aria-label={`Page ${value}`}
          aria-current={value === page ? "page" : undefined}
          disabled={pending}
          onClick={() => {
            if (value !== page) onPage(value);
          }}
        >
          {value}
        </button>
      ))}
      <button
        type="button"
        className="button subtle pagination-direction"
        aria-label="Next"
        disabled={pending || page >= count}
        onClick={() => onPage(page + 1)}
      >
        <CaretRight size={18} />
      </button>
    </nav>
  );
}
