"use client";

import type { UseQueryResult } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { EmptyState, ErrorState, LoadingCard } from "./feedback";

/**
 * One place that turns a data request into the right screen state:
 * loading (skeleton), error (retry), empty (helpful message) or the content.
 */
export function QueryView<T>({
  query,
  isEmpty = (d) => d == null || (Array.isArray(d) && d.length === 0),
  empty,
  loading,
  children,
}: {
  query: UseQueryResult<T>;
  isEmpty?: (d: T) => boolean;
  empty: { title: string; body?: string; action?: ReactNode; icon?: ReactNode };
  loading?: ReactNode;
  children: (data: NonNullable<T>) => ReactNode;
}) {
  if (query.isPending) return <>{loading ?? <LoadingCard />}</>;
  if (query.isError) return <ErrorState onRetry={() => void query.refetch()} />;
  if (isEmpty(query.data)) return <EmptyState {...empty} />;
  return <>{children(query.data as NonNullable<T>)}</>;
}
