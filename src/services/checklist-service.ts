// "@/services/checklist-service.ts"

import { ID, Permission, Role } from "appwrite";
import type { VehicleChecklistValues } from "@/lib/schemas/vehicle-checklist-schema";
import type { AppwriteChecklistRow } from "@/lib/types/checklist-record";
import { APPWRITE_CONFIG, storage, tablesDB } from "@/lib/appwrite";
import { buildAppwriteFileViewUrl } from "@/lib/file-url";

export const CHECKLIST_EDIT_WINDOW_MS = 10 * 60 * 1000; // 10 minutes

export interface SubmittedChecklistResult {
  rowId: string;
  imageIds: string[];
  imageUrls: string[];
  date: string;
  inspectionTime: string;
}

export interface UpdateChecklistInput {
  row: AppwriteChecklistRow;
  values: VehicleChecklistValues;
  userId?: string;
  /** Set true to replace existing photos with values.images. Defaults to true when new files are attached. */
  replacePhotos?: boolean;
}

export function getChecklistCreatedAtMs(
  record: Pick<AppwriteChecklistRow, "$createdAt" | "date" | "inspectionTime">
): number | null {
  if (record.$createdAt) {
    const parsed = Date.parse(record.$createdAt);
    if (!Number.isNaN(parsed)) return parsed;
  }

  if (record.date) {
    const time = record.inspectionTime
      ? `${record.inspectionTime}:00`
      : "00:00:00";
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

function buildRowPermissions(userId?: string): string[] {
  if (!userId) {
    return [Permission.read(Role.users())];
  }
  return [
    Permission.read(Role.users()),
    Permission.update(Role.user(userId)),
    Permission.delete(Role.user(userId)),
  ];
}

function buildFilePermissions(userId?: string): string[] | undefined {
  if (!userId) {
    return [Permission.read(Role.users())];
  }
  return [
    Permission.read(Role.users()),
    Permission.delete(Role.user(userId)),
  ];
}

function assertOwnerWithinWindow(
  row: AppwriteChecklistRow,
  userId?: string,
  action: "update" | "delete" = "update"
): asserts userId is string {
  if (!userId) {
    throw new Error(`You must be signed in to ${action} this checklist.`);
  }
  if (!row.submittedByUserId || row.submittedByUserId !== userId) {
    throw new Error(`Only the owner can ${action} this checklist.`);
  }
  if (!isWithinChecklistEditWindow(row)) {
    throw new Error(
      `Checklists can only be ${action === "update" ? "edited" : "deleted"} within 10 minutes of submission.`
    );
  }
}

function serializeInspectionItems(
  items: VehicleChecklistValues["items"]
): string[] {
  return Object.entries(items).map(([key, value]) => {
    const cleanNote = (value.note ?? "").replaceAll("|", "/").trim();
    return `${key}|${value.status}|${cleanNote}`;
  });
}

function serializeHandoverChecks(
  checks: VehicleChecklistValues["handoverChecks"]
): string[] {
  const active: string[] = [];
  if (checks.refuelledOrCharged) active.push("refuelledOrCharged");
  if (checks.cleaned) active.push("cleaned");
  if (checks.lostPropertyChecked) active.push("lostPropertyChecked");
  return active;
}

async function deleteStorageFilesBestEffort(fileIds: string[] = []): Promise<void> {
  if (fileIds.length === 0) return;
  await Promise.allSettled(
    fileIds.map((fileId) =>
      storage.deleteFile({
        bucketId: APPWRITE_CONFIG.photosBucketId,
        fileId,
      })
    )
  );
}

async function uploadChecklistPhotos(
  files: File[],
  userId?: string
): Promise<string[]> {
  const results = await Promise.allSettled(
    files.map((file) =>
      storage.createFile({
        bucketId: APPWRITE_CONFIG.photosBucketId,
        fileId: ID.unique(),
        file,
        permissions: buildFilePermissions(userId),
      })
    )
  );

  const uploadedIds = results.flatMap((result) =>
    result.status === "fulfilled" ? [result.value.$id] : []
  );
  const failure = results.find((result) => result.status === "rejected");

  if (failure?.status === "rejected") {
    await deleteStorageFilesBestEffort(uploadedIds);
    throw failure.reason;
  }

  return uploadedIds;
}

export async function submitVehicleChecklistToAppwrite(
  values: VehicleChecklistValues,
  options?: { userId?: string }
): Promise<SubmittedChecklistResult> {
  const now = new Date();
  const date = now.toISOString().split("T")[0];
  const inspectionTime = now.toTimeString().slice(0, 5);

  const uploadedFileIds = await uploadChecklistPhotos(
    values.images,
    options?.userId
  );

  try {
    const imageUrls = uploadedFileIds.map((fileId) =>
      buildAppwriteFileViewUrl(fileId, APPWRITE_CONFIG.photosBucketId)
    );

    const rowData = {
      registration: values.registration.trim(),
      vehicleModel: values.vehicleModel.trim(),
      driver: values.driver?.trim() || null,
      location: values.location.trim(),
      odometerStart: Number(values.odometerStart),
      fuelStart: values.fuelStart.trim(),
      odometerEnd:
        values.odometerEnd === "" || values.odometerEnd === undefined
          ? null
          : Number(values.odometerEnd),
      fuelChargeEnd: values.fuelChargeEnd?.trim() || null,
      newDamage: values.newDamage,
      defectReportedTo: values.defectReportedTo?.trim() || null,
      timePhotoRef: values.timePhotoRef?.trim() || null,
      driverSignature: values.driverSignature?.trim() || null,
      managerCoordinator: values.managerCoordinator?.trim() || null,
      date,
      inspectionTime,
      inspectionItems: serializeInspectionItems(values.items),
      handoverChecks: serializeHandoverChecks(values.handoverChecks),
      imageIds: uploadedFileIds,
      imageUrls,
      submittedByUserId: options?.userId ?? null,
    };

    const row = await tablesDB.createRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.checklistTableId,
      rowId: ID.unique(),
      data: rowData,
      permissions: buildRowPermissions(options?.userId),
    });

    return {
      rowId: row.$id,
      imageIds: uploadedFileIds,
      imageUrls,
      date,
      inspectionTime,
    };
  } catch (error) {
    await deleteStorageFilesBestEffort(uploadedFileIds);
    throw error;
  }
}

export async function updateVehicleChecklistInAppwrite({
  row,
  values,
  userId,
  replacePhotos = false,
}: UpdateChecklistInput): Promise<SubmittedChecklistResult> {
  assertOwnerWithinWindow(row, userId, "update");

  const shouldReplacePhotos = replacePhotos || values.images.length > 0;
  let finalImageIds = row.imageIds ?? [];
  let finalImageUrls = row.imageUrls ?? [];
  let newlyUploadedIds: string[] = [];

  try {
    if (shouldReplacePhotos) {
      // 1. Delete existing photos from storage first
      await deleteStorageFilesBestEffort(row.imageIds ?? []);

      // 2. Upload replacement photos
      newlyUploadedIds = await uploadChecklistPhotos(values.images, userId);

      finalImageIds = newlyUploadedIds;
      finalImageUrls = newlyUploadedIds.map((fileId) =>
        buildAppwriteFileViewUrl(fileId, APPWRITE_CONFIG.photosBucketId)
      );
    }

    const rowData = {
      registration: values.registration.trim(),
      vehicleModel: values.vehicleModel.trim(),
      driver: values.driver?.trim() || null,
      location: values.location.trim(),
      odometerStart: Number(values.odometerStart),
      fuelStart: values.fuelStart.trim(),
      odometerEnd:
        values.odometerEnd === "" || values.odometerEnd === undefined
          ? null
          : Number(values.odometerEnd),
      fuelChargeEnd: values.fuelChargeEnd?.trim() || null,
      newDamage: values.newDamage,
      defectReportedTo: values.defectReportedTo?.trim() || null,
      timePhotoRef: values.timePhotoRef?.trim() || null,
      driverSignature: values.driverSignature?.trim() || null,
      managerCoordinator: values.managerCoordinator?.trim() || null,
      inspectionItems: serializeInspectionItems(values.items),
      handoverChecks: serializeHandoverChecks(values.handoverChecks),
      imageIds: finalImageIds,
      imageUrls: finalImageUrls,
    };

    const updated = await tablesDB.updateRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.checklistTableId,
      rowId: row.$id,
      data: rowData,
    });

    return {
      rowId: updated.$id,
      imageIds: finalImageIds,
      imageUrls: finalImageUrls,
      date: row.date,
      inspectionTime: row.inspectionTime,
    };
  } catch (error) {
    // Roll back newly uploaded files if the row update fails
    await deleteStorageFilesBestEffort(newlyUploadedIds);
    throw error;
  }
}

export async function deleteVehicleChecklistFromAppwrite(params: {
  row: AppwriteChecklistRow;
  userId?: string;
}): Promise<void> {
  const { row, userId } = params;
  assertOwnerWithinWindow(row, userId, "delete");

  // Delete attached photos from storage first
  await deleteStorageFilesBestEffort(row.imageIds ?? []);

  await tablesDB.deleteRow({
    databaseId: APPWRITE_CONFIG.databaseId,
    tableId: APPWRITE_CONFIG.checklistTableId,
    rowId: row.$id,
  });
}