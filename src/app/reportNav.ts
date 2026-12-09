"use client";

import { createContext, useContext, useEffect } from "react";

// A report that is on the page tells the frame, so that the side menu can say beside it that every claim has a source (RR-18, part C3). The menu no longer holds the report's parts (RR-33).

export const ReportInFrameContext = createContext<(shown: boolean) => void>(() => {});

export function useReportInFrame() {
  const tell = useContext(ReportInFrameContext);
  useEffect(() => {
    tell(true);
    return () => tell(false);
  }, [tell]);
}
