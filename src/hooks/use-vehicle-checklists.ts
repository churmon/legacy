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
  list: (limit: number) => [...checklistKeys.lists(), { limit }] as const,
};

export function useVehicleChecklistsQuery(limit = 25) {
  return useQuery<AppwriteChecklistRow[], Error>({
    queryKey: checklistKeys.list(limit),
    queryFn: async () => {
      const response = await tablesDB.listRows({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.checklistTableId,
        queries: [Query.orderDesc("$createdAt"), Query.limit(limit)],
      });

      return response.rows as unknown as AppwriteChecklistRow[];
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

// import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
// import { Query } from "appwrite";
// import { APPWRITE_CONFIG, tablesDB } from "@/lib/appwrite";
// import type { VehicleChecklistValues } from "@/lib/schemas/vehicle-checklist-schema";
// import type { AppwriteChecklistRow } from "@/lib/types/checklist-record";
// import {
//   deleteVehicleChecklistFromAppwrite,
//   submitVehicleChecklistToAppwrite,
//   updateVehicleChecklistInAppwrite,
// } from "@/services/checklist-service";

// export const checklistKeys = {
//   all: ["vehicle-checklists"] as const,
//   lists: () => [...checklistKeys.all, "list"] as const,
//   list: (limit: number) => [...checklistKeys.lists(), { limit }] as const,
// };

// export async function fetchVehicleChecklists(
//   limit = 25
// ): Promise<AppwriteChecklistRow[]> {
//   const res = await tablesDB.listRows({
//     databaseId: APPWRITE_CONFIG.databaseId,
//     tableId: APPWRITE_CONFIG.checklistTableId,
//     queries: [Query.orderDesc("$createdAt"), Query.limit(limit)],
//   });

//   return res.rows as unknown as AppwriteChecklistRow[];
// }

// export function useVehicleChecklistsQuery(limit = 25) {
//   return useQuery({
//     queryKey: checklistKeys.list(limit),
//     queryFn: () => fetchVehicleChecklists(limit),
//   });
// }

// export function useSubmitVehicleChecklistMutation(options?: {
//   userId?: string;
//   onSuccess?: (result: Awaited<ReturnType<typeof submitVehicleChecklistToAppwrite>>) => void;
// }) {
//   const queryClient = useQueryClient();

//   return useMutation({
//     mutationFn: (values: VehicleChecklistValues) =>
//       submitVehicleChecklistToAppwrite(values, { userId: options?.userId }),
//     onSuccess: (result) => {
//       queryClient.invalidateQueries({ queryKey: checklistKeys.all });
//       options?.onSuccess?.(result);
//     },
//   });
// }

// export function useUpdateVehicleChecklistMutation(userId?: string) {
//   const queryClient = useQueryClient();

//   return useMutation({
//     mutationFn: (input: {
//       row: AppwriteChecklistRow;
//       values: VehicleChecklistValues;
//       replacePhotos?: boolean;
//     }) =>
//       updateVehicleChecklistInAppwrite({
//         ...input,
//         userId: userId ?? "",
//       }),
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: checklistKeys.all });
//     },
//   });
// }

// export function useDeleteVehicleChecklistMutation(userId?: string) {
//   const queryClient = useQueryClient();

//   return useMutation({
//     mutationFn: (row: AppwriteChecklistRow) =>
//       deleteVehicleChecklistFromAppwrite({ row, userId }),
//     onSuccess: () => {
//       queryClient.invalidateQueries({ queryKey: checklistKeys.all });
//     },
//   });
// }