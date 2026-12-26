// "@/hooks/use-vehicle-checklists.ts"

import { Query } from "appwrite";
import {
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";

import { APPWRITE_CONFIG, tablesDB } from "@/lib/appwrite";
import type { VehicleChecklistValues } from "@/lib/schemas/vehicle-checklist-schema";
import type { AppwriteChecklistRow } from "@/lib/types/checklist-record";
import {
  deleteVehicleChecklistFromAppwrite,
  submitVehicleChecklistToAppwrite,
  updateVehicleChecklistInAppwrite,
  type SubmittedChecklistResult,
} from "@/services/checklist-service";

export const checklistKeys = {
  all: ["vehicle-checklists"] as const,
  lists: () => [...checklistKeys.all, "list"] as const,
  list: (limit: number, userId?: string) =>
    [...checklistKeys.lists(), { limit, userId: userId ?? null }] as const,
  detail: (checklistId: string) => [...checklistKeys.all, "detail", checklistId] as const,
};

function useChecklistsQuery(limit: number, userId?: string, enabled = true) {
  return useQuery<AppwriteChecklistRow[], Error>({
    queryKey: checklistKeys.list(limit, userId),
    enabled,
    queryFn: async () => {
      const queries = [
        ...(userId ? [Query.equal("submittedByUserId", [userId])] : []),
        Query.orderDesc("$createdAt"),
        Query.limit(limit),
      ];
      const response = await tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.checklistTableId,
        queries,
      });

      return response.rows as unknown as AppwriteChecklistRow[];
    },
  });
}

export function useVehicleChecklistsQuery(limit = 25) {
  return useChecklistsQuery(limit);
}

export function useMyVehicleChecklistsQuery(userId?: string, limit = 25) {
  return useChecklistsQuery(limit, userId, Boolean(userId));
}

export function useVehicleChecklistQuery(checklistId: string | undefined) {
  return useQuery<AppwriteChecklistRow, Error>({
    queryKey: checklistKeys.detail(checklistId ?? ""),
    enabled: Boolean(checklistId),
    queryFn: async () => {
      if (!checklistId) throw new Error("A checklist ID is required.");

      const row = await tablesDB.getRow({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.checklistTableId,
        rowId: checklistId,
      });
      return row as unknown as AppwriteChecklistRow;
    },
  });
}

export interface SubmitChecklistMutationOptions {
  userId?: string;
  onSuccess?: (result: SubmittedChecklistResult) => void;
  onError?: (error: Error) => void;
}

export function useSubmitVehicleChecklistMutation(
  options?: SubmitChecklistMutationOptions
) {
  const queryClient = useQueryClient();

  return useMutation<SubmittedChecklistResult, Error, VehicleChecklistValues>({
    mutationFn: (values) =>
      submitVehicleChecklistToAppwrite(values, {
        userId: options?.userId,
      }),
    onSuccess: async (result) => {
      await queryClient.invalidateQueries({ queryKey: checklistKeys.all });
      options?.onSuccess?.(result);
    },
    onError: (error) => {
      options?.onError?.(error);
    },
  });
}

export interface UpdateChecklistMutationInput {
  row: AppwriteChecklistRow;
  values: VehicleChecklistValues;
  replacePhotos?: boolean;
}

export function useUpdateVehicleChecklistMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation<
    SubmittedChecklistResult,
    Error,
    UpdateChecklistMutationInput
  >({
    mutationFn: (input) =>
      updateVehicleChecklistInAppwrite({
        row: input.row,
        values: input.values,
        userId,
        replacePhotos: input.replacePhotos,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: checklistKeys.all });
    },
  });
}

export function useDeleteVehicleChecklistMutation(userId?: string) {
  const queryClient = useQueryClient();

  return useMutation<void, Error, AppwriteChecklistRow>({
    mutationFn: (row) =>
      deleteVehicleChecklistFromAppwrite({
        row,
        userId,
      }),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: checklistKeys.all });
    },
  });
}