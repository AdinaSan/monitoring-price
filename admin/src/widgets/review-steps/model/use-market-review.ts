import { useMemo } from "react";
import {
  isEditable,
  reviewOutcome,
  stepRows,
  stepStates,
  useRowCorrections,
  type ReviewRights,
} from "@/entities/review";
import type { ReviewRow, ReviewStore } from "@/shared/api";

interface MarketReviewInput {
  store: ReviewStore;
  rows: readonly ReviewRow[];
  can: ReviewRights;
  /** Срок сбора прошёл. */
  closed: boolean;
}

/** Состояние проверки одного маркета: строки по шагам, чем всё заканчивается и что уже сделано. */
export function useMarketReview({ store, rows: all, can, closed }: MarketReviewInput) {
  const rows = useMemo(() => stepRows(all), [all]);
  const corrected = useRowCorrections(rows.remarks);
  const outcome = reviewOutcome({ store, rows, can, closed });
  return {
    store,
    rows,
    corrected,
    outcome,
    states: stepStates(rows, outcome),
    editable: isEditable(store, can),
  };
}

export type MarketReview = ReturnType<typeof useMarketReview>;
