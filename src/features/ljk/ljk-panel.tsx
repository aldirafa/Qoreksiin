import { useState } from "react";
import type { ExamDocument } from "@/types/exam";
import { LjkPrintCard } from "./ljk-print";
import { LjkScanCard, type ScanItem } from "./ljk-scan";

/** The LJK tab: print answer sheets, then read them back into the students' answers. */
export function LjkPanel({
  doc,
  onChange,
  onSaved,
  active,
}: {
  doc: ExamDocument;
  onChange: (doc: ExamDocument) => void;
  /** Called after readings are saved, e.g. to show the answers. */
  onSaved: () => void;
  /** Whether the tab is shown; the camera is turned off while it is not. */
  active: boolean;
}) {
  const [items, setItems] = useState<ScanItem[]>([]);
  return (
    <div className="flex flex-col gap-4">
      <LjkPrintCard doc={doc} onChange={onChange} />
      <LjkScanCard
        doc={doc}
        onChange={onChange}
        items={items}
        setItems={setItems}
        onSaved={onSaved}
        active={active}
      />
    </div>
  );
}
