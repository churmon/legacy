import { Query } from 'appwrite';
import { tablesDB, storage, APPWRITE_CONFIG, ID } from '../lib/appwrite';
import type { CreateVehicleInput, Vehicle } from '@/lib/types/models';

export interface VehicleWithUrls extends Vehicle {
  imageUrls: string[];
}

function buildFileUrl(fileId: string): string {
  const endpoint = APPWRITE_CONFIG.endpoint.replace(/\/+$/, '');
  const { bucketId, projectId } = APPWRITE_CONFIG;

  return `${endpoint}/storage/buckets/${bucketId}/files/${fileId}/view?project=${encodeURIComponent(projectId)}`;
}

function attachImageUrls(vehicle: Vehicle): VehicleWithUrls {
  const ids = vehicle.images ?? [];
  return {
    ...vehicle,
    imageUrls: ids.filter(Boolean).map(buildFileUrl),
  };
}

async function cleanupFiles(fileIds: string[]): Promise<void> {
  if (fileIds.length === 0) return;

  const results = await Promise.allSettled(
    fileIds.map((fileId) =>
      storage.deleteFile({
        bucketId: APPWRITE_CONFIG.bucketId,
        fileId,
      })
    )
  );

  for (const result of results) {
    if (result.status === 'rejected') {
      console.warn('Failed to delete image file from storage:', result.reason);
    }
  }
}

async function uploadFiles(files: File[]): Promise<string[]> {
  const results = await Promise.allSettled(
    files.map((file) =>
      storage.createFile({
        bucketId: APPWRITE_CONFIG.bucketId,
        fileId: ID.unique(),
        file,
      })
    )
  );

  const uploadedIds = results.flatMap((result) =>
    result.status === 'fulfilled' ? [result.value.$id] : []
  );
  const failure = results.find((result) => result.status === 'rejected');

  if (failure?.status === 'rejected') {
    await cleanupFiles(uploadedIds);
    throw failure.reason;
  }

  return uploadedIds;
}

export const vehicleService = {
  getFileUrl(fileId: string): string {
    return fileId ? buildFileUrl(fileId) : '';
  },

  getImageUrls(fileIds: string[] = []): string[] {
    return fileIds.filter(Boolean).map(buildFileUrl);
  },

  async getVehicle(postId: string): Promise<VehicleWithUrls> {
    const row = await tablesDB.getRow<Vehicle>({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.vehiclesTableId,
      rowId: postId,
    });
    return attachImageUrls(row);
  },

  async getAllVehicles(): Promise<VehicleWithUrls[]> {
    const res = await tablesDB.listRows<Vehicle>({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.vehiclesTableId,
      queries: [Query.orderDesc('$createdAt'), Query.limit(100)],
    });
    return res.rows.map(attachImageUrls);
  },

  async getUserVehicle(userId: string): Promise<VehicleWithUrls[]> {
    const res = await tablesDB.listRows<Vehicle>({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.vehiclesTableId,
      queries: [Query.equal('userId', userId), Query.orderDesc('$createdAt')],
    });
    return res.rows.map(attachImageUrls);
  },

  async getUserVehiclePage(
    userId: string,
    page = 1,
    pageSize = 10
  ): Promise<{ rows: VehicleWithUrls[]; total: number }> {
    const res = await tablesDB.listRows<Vehicle>({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.vehiclesTableId,
      queries: [
        Query.equal('userId', userId),
        Query.orderDesc('$createdAt'),
        Query.limit(pageSize),
        Query.offset((page - 1) * pageSize),
      ],
    });
    return { rows: res.rows.map(attachImageUrls), total: res.total };
  },

  async listByOwner(userId: string): Promise<VehicleWithUrls[]> {
    return this.getUserVehicle(userId);
  },

  async createVehicle(userId: string, input: CreateVehicleInput): Promise<VehicleWithUrls> {
    const files = input.images?.filter(Boolean) ?? [];
    const imageFileIds = files.length > 0 ? await uploadFiles(files) : [];

    try {
      const created = await tablesDB.createRow<Vehicle>({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.vehiclesTableId,
        rowId: ID.unique(),
        data: {
          userId,
          comments: input.comments?.trim() || undefined,
          model: input.model?.trim() || undefined,
          items: input.items.map((item) => item.trim()).filter(Boolean),
          regNumber: input.regNumber.trim().toUpperCase(),
          images: imageFileIds,
        },
      });
      return attachImageUrls(created);
    } catch (err) {
      await cleanupFiles(imageFileIds);
      throw err;
    }
  },

  async addImages(vehicle: Vehicle, files: File[]): Promise<VehicleWithUrls> {
    const validFiles = files.filter(Boolean);
    if (validFiles.length === 0) return attachImageUrls(vehicle);

    const newIds = await uploadFiles(validFiles);
    const mergedIds = [...(vehicle.images ?? []), ...newIds];

    try {
      const updated = await tablesDB.updateRow<Vehicle>({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.vehiclesTableId,
        rowId: vehicle.$id,
        data: { images: mergedIds },
      });
      return attachImageUrls(updated);
    } catch (err) {
      await cleanupFiles(newIds);
      throw err;
    }
  },

  async removeImage(vehicle: Vehicle, fileId: string): Promise<VehicleWithUrls> {
    const remainingIds = (vehicle.images ?? []).filter((id) => id !== fileId);

    const updated = await tablesDB.updateRow<Vehicle>({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.vehiclesTableId,
      rowId: vehicle.$id,
      data: { images: remainingIds },
    });

    await cleanupFiles([fileId]);
    return attachImageUrls(updated);
  },

  async deleteVehicle(vehicle: Vehicle): Promise<void> {
    await cleanupFiles(vehicle.images ?? []);

    await tablesDB.deleteRow({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.vehiclesTableId,
      rowId: vehicle.$id,
    });
  },
};