"use client";

import { createContext, useContext, useEffect } from "react";

// A report that is on the page tells the frame, so that the sidebar can hold its parts (RR-18, part C3).

export type ReportParts = { battlecards: number; changes: boolean };

export const ReportPartsContext = createContext<(parts: ReportParts | null) => void>(() => {});

export function useReportInFrame(battlecards: number, changes: boolean) {
  const tell = useContext(ReportPartsContext);
  useEffect(() => {
    tell({ battlecards, changes });
    return () => tell(null);
  }, [tell, battlecards, changes]);
}
