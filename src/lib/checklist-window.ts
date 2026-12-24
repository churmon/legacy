import type { AppwriteChecklistRow } from "./types/checklist-record";

export const CHECKLIST_EDIT_WINDOW_MS = 30 * 60 * 1000; // 30 minutes

export function getChecklistCreatedAtMs(
  record: Pick<AppwriteChecklistRow, "$createdAt" | "date" | "inspectionTime">
): number | null {
  if (record.$createdAt) {
    const parsed = Date.parse(record.$createdAt);
    if (!Number.isNaN(parsed)) return parsed;
  }

  if (record.date) {
    const time = record.inspectionTime ? `${record.inspectionTime}:00` : "00:00:00";
    const parsed = Date.parse(`${record.date}T${time}`);
    if (!Number.isNaN(parsed)) return parsed;
  }

  return null;
}

export function isWithinChecklistEditWindow(
  record: Pick<AppwriteChecklistRow, "$createdAt" | "date" | "inspectionTime">,
  nowMs: number = Date.now()
): boolean {
  const createdAtMs = getChecklistCreatedAtMs(record);
  if (createdAtMs === null) return false;
  return nowMs - createdAtMs <= CHECKLIST_EDIT_WINDOW_MS;
}