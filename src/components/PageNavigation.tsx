export function PageNavigation({ page, pageSize, total, pending = false, onPage, label = "Results Pages" }: { page: number; pageSize: number; total: number; pending?: boolean; onPage: (page: number) => void; label?: string }) {
  if (total <= pageSize) return null;
  return <nav className="pagination" aria-label={label}><button type="button" className="button subtle" disabled={pending || page <= 1} onClick={() => onPage(page - 1)}>Previous</button><span>Page {page} of {Math.ceil(total / pageSize)}</span><button type="button" className="button subtle" disabled={pending || page * pageSize >= total} onClick={() => onPage(page + 1)}>Next</button></nav>;
}
