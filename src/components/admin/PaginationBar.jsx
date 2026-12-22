import React, { useState, useMemo, useEffect } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';

/**
 * Reusable client-side pagination hook.
 * Automatically clamps/resets to page 1 when item count shrinks or resetKey changes.
 */
export function usePagination(items = [], defaultPageSize = 20, resetKey = '') {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(defaultPageSize);

  const safeItems = Array.isArray(items) ? items : [];
  const totalItems = safeItems.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));

  // Reset to page 1 when filters/search/tabs change
  useEffect(() => {
    setPage(1);
  }, [resetKey, pageSize]);

  // Clamp page if items shrink below current page
  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const currentPage = Math.min(page, totalPages);

  const paginatedItems = useMemo(() => {
    const start = (currentPage - 1) * pageSize;
    return safeItems.slice(start, start + pageSize);
  }, [safeItems, currentPage, pageSize]);

  return {
    page: currentPage,
    setPage,
    pageSize,
    setPageSize,
    totalItems,
    totalPages,
    paginatedItems,
  };
}

/**
 * Build compact page number list with ellipsis, e.g. [1, '...', 4, 5, 6, '...', 12]
 */
function buildPageNumbers(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = [1];
  const left = Math.max(2, currentPage - 1);
  const right = Math.min(totalPages - 1, currentPage + 1);

  if (left > 2) pages.push('ellipsis-left');
  for (let p = left; p <= right; p++) {
    pages.push(p);
  }
  if (right < totalPages - 1) pages.push('ellipsis-right');
  pages.push(totalPages);
  return pages;
}

export default function PaginationBar({
  page = 1,
  pageSize = 20,
  totalItems = 0,
  totalPages = 1,
  onPageChange,
  onPageSizeChange,
  pageSizeOptions = [10, 20, 50, 100],
  itemLabel = 'items',
  className = '',
}) {
  if (totalItems === 0) return null;

  const startIdx = (page - 1) * pageSize + 1;
  const endIdx = Math.min(page * pageSize, totalItems);
  const pageNumbers = buildPageNumbers(page, totalPages);

  return (
    <div
      className={`mt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-sand-50/70 border border-sand-200/80 text-xs text-ink-600 ${className}`}
    >
      {/* Left: Range summary */}
      <div className="flex items-center gap-2 text-xs text-ink-500">
        <span>
          Showing{' '}
          <strong className="font-semibold text-ink-900">
            {startIdx}–{endIdx}
          </strong>{' '}
          of{' '}
          <strong className="font-semibold text-ink-900">
            {totalItems.toLocaleString()}
          </strong>{' '}
          {itemLabel}
        </span>
      </div>

      {/* Right: Per-page segmented pills + Page navigation */}
      <div className="flex items-center justify-between sm:justify-end gap-3 flex-wrap">
        {onPageSizeChange && (
          <div className="inline-flex items-center gap-1.5">
            <span className="text-[11px] font-medium text-ink-400">Per page</span>
            <div className="inline-flex items-center p-0.5 rounded-lg bg-white border border-sand-200 shadow-2xs">
              {pageSizeOptions.map((opt) => {
                const isSelected = opt === pageSize;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => onPageSizeChange(opt)}
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-primary-900 text-white shadow-2xs'
                        : 'text-ink-500 hover:text-ink-900 hover:bg-sand-100/70'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="hidden sm:block h-4 w-px bg-sand-200" />

        {/* Page Controls (always shown for visual balance) */}
        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => onPageChange(page - 1)}
            aria-label="Previous page"
            className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-sand-200 bg-white hover:bg-sand-100/70 text-ink-700 text-[11px] font-semibold disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <ChevronLeft size={13} />
            <span className="hidden md:inline">Prev</span>
          </button>

          {pageNumbers.map((item) => {
            if (typeof item === 'string') {
              return (
                <span key={item} className="px-1 text-ink-400 select-none text-[11px]">
                  …
                </span>
              );
            }
            const isActive = item === page;
            return (
              <button
                key={item}
                type="button"
                onClick={() => onPageChange(item)}
                className={`min-w-[28px] h-7 px-2 rounded-lg text-[11px] font-bold transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-primary-900 text-white shadow-2xs'
                    : 'border border-sand-200 bg-white hover:bg-sand-100/70 text-ink-700'
                }`}
              >
                {item}
              </button>
            );
          })}

          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => onPageChange(page + 1)}
            aria-label="Next page"
            className="inline-flex items-center gap-1 h-7 px-2 rounded-lg border border-sand-200 bg-white hover:bg-sand-100/70 text-ink-700 text-[11px] font-semibold disabled:opacity-40 disabled:hover:bg-white disabled:cursor-not-allowed transition-colors cursor-pointer"
          >
            <span className="hidden md:inline">Next</span>
            <ChevronRight size={13} />
          </button>
        </div>
      </div>
    </div>
  );
}
