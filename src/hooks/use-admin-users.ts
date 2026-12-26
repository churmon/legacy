import { Query } from "appwrite";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { APPWRITE_CONFIG, tablesDB } from "@/lib/appwrite";
import type { UserProfile } from "@/lib/types/models";
import type { AppwriteChecklistRow } from "@/lib/types/checklist-record";
import { checklistKeys } from "@/hooks/use-vehicle-checklists";

export const adminKeys = {
  all: ["admin"] as const,
  users: () => [...adminKeys.all, "users"] as const,
  usersList: (params: { page: number; pageSize: number; search: string; role: string; status: string }) =>
    [...adminKeys.users(), "list", params] as const,
  userPosts: (userId: string) => [...adminKeys.all, "user-posts", userId] as const,
  postCounts: () => [...adminKeys.all, "post-counts"] as const,
};

export interface AdminUsersParams {
  page: number;        // 1-based
  pageSize: number;    // e.g. 10
  search: string;
  role: "all" | "driver" | "coordinator" | "admin";
  status: "all" | "active" | "blocked";
}

export interface AdminUsersPageResult {
  users: UserProfile[];
  total: number;
}

export function useAdminUsersQuery(params: AdminUsersParams) {
  return useQuery<AdminUsersPageResult, Error>({
    queryKey: adminKeys.usersList(params),
    placeholderData: (prev) => prev,
    queryFn: async () => {
      const queries: string[] = [Query.orderDesc("$createdAt")];

      if (params.role !== "all") {
        queries.push(Query.equal("role", params.role));
      }
      if (params.status === "blocked") {
        queries.push(Query.equal("blocked", true));
      } else if (params.status === "active") {
        queries.push(Query.notEqual("blocked", true));
      }

      const trimmed = params.search.trim().toLowerCase();
      const hasSearch = trimmed.length > 0;

      // Fetch a larger window when searching client-side (safe if indexes aren't set),
      // otherwise paginate directly with Appwrite offset/limit.
      if (!hasSearch) {
        const offset = (params.page - 1) * params.pageSize;
        queries.push(Query.limit(params.pageSize), Query.offset(offset));
      } else {
        queries.push(Query.limit(250));
      }

      const res = await tablesDB.listRows<UserProfile>({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.usersTableId,
        queries,
      });

      if (!hasSearch) {
        return {
          users: res.rows,
          total: res.total ?? res.rows.length,
        };
      }

      const filtered = res.rows.filter((u) => {
        const haystack = [
          u.name,
          u.surname,
          u.email,
          u.phone,
          u.role,
          u.userId,
          u.$id,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        return haystack.includes(trimmed);
      });

      const start = (params.page - 1) * params.pageSize;
      return {
        users: filtered.slice(start, start + params.pageSize),
        total: filtered.length,
      };
    },
  });
}

/**
 * Fetches post counts per `submittedByUserId` across checklists.
 * For large datasets (>1000 rows), replace with a dedicated Appwrite Function / counter attribute.
 */
export function useUserPostCountsQuery() {
  return useQuery<Record<string, number>, Error>({
    queryKey: adminKeys.postCounts(),
    staleTime: 1000 * 60,
    queryFn: async () => {
      const counts: Record<string, number> = {};
      const limit = 250;
      let offset = 0;

      while (true) {
        const res = await tablesDB.listRows({
          databaseId: APPWRITE_CONFIG.databaseId,
          tableId: APPWRITE_CONFIG.checklistTableId,
          queries: [Query.select(["$id", "submittedByUserId"]), Query.limit(limit), Query.offset(offset)],
        });

        const rows = res.rows as unknown as Array<{ submittedByUserId?: string | null }>;
        for (const row of rows) {
          if (row.submittedByUserId) {
            counts[row.submittedByUserId] = (counts[row.submittedByUserId] ?? 0) + 1;
          }
        }

        if (rows.length < limit) break;
        offset += limit;
      }

      return counts;
    },
  });
}

export function useUserPostsQuery(userId: string | null) {
  return useQuery<AppwriteChecklistRow[], Error>({
    queryKey: adminKeys.userPosts(userId ?? ""),
    enabled: Boolean(userId),
    queryFn: async () => {
      const posts: AppwriteChecklistRow[] = [];
      const pageSize = 100;
      let offset = 0;

      while (true) {
        const res = await tablesDB.listRows({
          databaseId: APPWRITE_CONFIG.databaseId,
          tableId: APPWRITE_CONFIG.checklistTableId,
          queries: [
            Query.equal("submittedByUserId", userId!),
            Query.orderDesc("$createdAt"),
            Query.limit(pageSize),
            Query.offset(offset),
          ],
        });
        const rows = res.rows as unknown as AppwriteChecklistRow[];
        posts.push(...rows);

        if (rows.length < pageSize) break;
        offset += pageSize;
      }

      return posts;
    },
  });
}

export function useUpdateUserRoleMutation() {
  const queryClient = useQueryClient();
  return useMutation<UserProfile, Error, { rowId: string; role: string }>({
    mutationFn: async ({ rowId, role }) => {
      return tablesDB.updateRow<UserProfile>({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.usersTableId,
        rowId,
        data: { role },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.users() });
    },
  });
}

export function useToggleUserBlockedMutation() {
  const queryClient = useQueryClient();
  return useMutation<UserProfile, Error, { rowId: string; blocked: boolean }>({
    mutationFn: async ({ rowId, blocked }) => {
      return tablesDB.updateRow<UserProfile>({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.usersTableId,
        rowId,
        data: { blocked },
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: adminKeys.users() });
      await queryClient.invalidateQueries({ queryKey: checklistKeys.all });
    },
  });
}