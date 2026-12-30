// "@/services/checklist-service.ts"

import { ID, Permission, Role } from "appwrite";
import type { VehicleChecklistValues } from "@/lib/schemas/vehicle-checklist-schema";
import type { AppwriteChecklistRow } from "@/lib/types/checklist-record";
import {
  CHECKLIST_EDIT_WINDOW_MS,
  getChecklistCreatedAtMs,
  isWithinChecklistEditWindow,
} from "@/lib/checklist-window";
import { APPWRITE_CONFIG, storage, tablesDB } from "@/lib/appwrite";
import { buildAppwriteFileViewUrl } from "@/lib/file-url";

export {
  CHECKLIST_EDIT_WINDOW_MS,
  getChecklistCreatedAtMs,
  isWithinChecklistEditWindow,
};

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
  const uploadedIds: string[] = [];
  const uploadOne = async (file: File) => {
    if (!(file instanceof File) || file.size === 0) {
      throw new Error("An uploaded photo is empty. Please remove it and select it again.");
    }

    return storage.createFile({
      bucketId: APPWRITE_CONFIG.photosBucketId,
      fileId: ID.unique(),
      file,
      permissions: buildFilePermissions(userId),
    });
  };

  try {
    // Avoid flooding the browser, reverse proxy, or Appwrite with one request
    // per photo at once. A small worker pool keeps uploads concurrent without
    // making large selections (such as 15 photos) fragile.
    const concurrency = Math.min(3, files.length);
    let nextIndex = 0;
    let uploadFailure: unknown;

    const worker = async () => {
      while (nextIndex < files.length && uploadFailure === undefined) {
        const index = nextIndex++;
        try {
          const uploaded = await uploadOne(files[index]);
          uploadedIds.push(uploaded.$id);
        } catch (error) {
          uploadFailure = error;
        }
      }
    };

    await Promise.all(Array.from({ length: concurrency }, () => worker()));
    if (uploadFailure !== undefined) throw uploadFailure;

    return uploadedIds;
  } catch (error) {
    await deleteStorageFilesBestEffort(uploadedIds);
    throw error;
  }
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