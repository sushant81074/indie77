import { useEffect, useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";

const EMPTY = { rows: [], hasNext: false, hasPrev: false };

/**
 * Page-by-page query for the backend's list endpoints.
 * `fetchPage(page)` returns the raw response; `select(res, page)` maps it to
 * `{ rows, hasNext, hasPrev }` because each endpoint paginates differently.
 * The page resets to 1 whenever `resetKey` changes; `refetchInterval` (ms)
 * keeps the first page live.
 */
export function usePagedQuery({ queryKey, fetchPage, select, enabled = true, resetKey, refetchInterval }) {
  const [page, setPage] = useState(1);

  useEffect(() => {
    setPage(1);
  }, [resetKey]);

  const query = useQuery({
    queryKey: [...queryKey, page],
    queryFn: () => fetchPage(page),
    enabled,
    placeholderData: keepPreviousData,
    refetchInterval: page === 1 ? refetchInterval : undefined,
  });

  const ok = query.data?.status === true || query.data?.success === true;
  const mapped = ok ? select(query.data, page) : EMPTY;

  return {
    page,
    setPage,
    rows: mapped.rows ?? [],
    hasNext: Boolean(mapped.hasNext),
    hasPrev: Boolean(mapped.hasPrev),
    // Anything else `select` returned (e.g. totals for the whole range).
    meta: mapped,
    isLoading: query.isPending && enabled,
    isFetching: query.isFetching,
    refetch: query.refetch,
  };
}
