import React, { useMemo, useState } from "react";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Users,
  ShieldBan,
  FileText,
  UserCheck,
} from "lucide-react";
import {
  useAdminUsersQuery,
  useToggleUserBlockedMutation,
  useUpdateUserRoleMutation,
  useUserPostCountsQuery,
} from "@/hooks/use-admin-users";
import type { UserProfile } from "@/lib/types/models";
import { UserDetailDrawer } from "@/components/admin/UserDetailDrawer";

const PAGE_SIZE = 10;

export const AdminUsersPage: React.FC = () => {
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | "driver" | "coordinator" | "admin">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "active" | "blocked">("all");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);

  const usersQuery = useAdminUsersQuery({
    page,
    pageSize: PAGE_SIZE,
    search,
    role: roleFilter,
    status: statusFilter,
  });

  const postCountsQuery = useUserPostCountsQuery();
  const updateRoleMutation = useUpdateUserRoleMutation();
  const toggleBlockMutation = useToggleUserBlockedMutation();

  const users = usersQuery.data?.users ?? [];
  const totalUsers = usersQuery.data?.total ?? 0;
  const totalPages = Math.max(1, Math.ceil(totalUsers / PAGE_SIZE));
  const postCounts = postCountsQuery.data ?? {};

  const selectedUser = useMemo(
    () => users.find((u) => u.$id === selectedUserId) ?? null,
    [users, selectedUserId]
  );

  const pageStats = useMemo(() => {
    const blockedOnPage = users.filter((u) => Boolean(u.blocked)).length;
    const postsOnPage = users.reduce(
      (sum, u) => sum + (postCounts[u.userId || u.$id] ?? 0),
      0
    );
    return { blockedOnPage, postsOnPage };
  }, [users, postCounts]);

  const handleToggleBlock = (user: UserProfile) => {
    toggleBlockMutation.mutate({
      rowId: user.$id,
      blocked: !Boolean(user.blocked),
    });
  };

  const handleRoleChange = (user: UserProfile, role: string) => {
    updateRoleMutation.mutate({ rowId: user.$id, role });
  };

  const isMutating = updateRoleMutation.isPending || toggleBlockMutation.isPending;

  return (
    <div className="mx-auto max-w-7xl space-y-4 px-3 py-4 sm:space-y-6 sm:p-6">
      {/* Header */}
      <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-bold tracking-tight text-slate-900 sm:text-2xl">
            User Management
          </h1>
          <p className="text-xs text-slate-500 sm:text-sm">
            Search users, update roles, block/unblock accounts, and inspect submitted checklists.
          </p>
        </div>
        <div className="shrink-0 text-xs text-slate-500">
          Page <span className="font-semibold text-slate-900">{page}</span> of{" "}
          <span className="font-semibold text-slate-900">{totalPages}</span>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <StatCard icon={Users} label="Matching Users" value={totalUsers} />
        <StatCard
          icon={UserCheck}
          label="Active (Page)"
          value={users.length - pageStats.blockedOnPage}
        />
        <StatCard
          icon={ShieldBan}
          label="Blocked (Page)"
          value={pageStats.blockedOnPage}
        />
        <StatCard
          icon={FileText}
          label="Posts (Page)"
          value={postCountsQuery.isLoading ? "…" : pageStats.postsOnPage}
        />
      </div>

      {/* Filters Bar */}
      <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 sm:flex-row sm:items-center sm:gap-3 sm:p-4">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="Search name, email, phone, or ID..."
            className="w-full rounded-xl border border-slate-300 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 sm:flex sm:shrink-0">
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => {
              setRoleFilter(e.target.value as typeof roleFilter);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            <option value="all">All Roles</option>
            <option value="driver">Driver</option>
            <option value="coordinator">Coordinator</option>
            <option value="admin">Admin</option>
          </select>

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as typeof statusFilter);
              setPage(1);
            }}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-800 focus:border-slate-900 focus:outline-none"
          >
            <option value="all">All Statuses</option>
            <option value="active">Active</option>
            <option value="blocked">Blocked</option>
          </select>
        </div>
      </div>

      {/* Mobile Card List (< md) */}
      <div className="space-y-3 md:hidden">
        {usersQuery.isLoading ? (
          Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="h-36 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
            />
          ))
        ) : users.length === 0 ? (
          <div className="rounded-2xl border border-slate-200 bg-white px-4 py-10 text-center text-sm text-slate-500">
            No users match your current filters.
          </div>
        ) : (
          users.map((user) => {
            const keyId = user.userId || user.$id;
            const fullName = `${user.name ?? ""} ${user.surname ?? ""}`.trim() || "Unnamed";
            const isBlocked = Boolean(user.blocked);
            const postCount = postCounts[keyId] ?? 0;

            return (
              <div
                key={user.$id}
                onClick={() => setSelectedUserId(user.$id)}
                className="cursor-pointer rounded-2xl border border-slate-200 bg-white p-4 shadow-sm active:bg-slate-50"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-slate-900">{fullName}</div>
                    <div className="truncate text-xs text-slate-500">
                      {user.email || user.phone || "No contact info"}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      isBlocked
                        ? "bg-rose-100 text-rose-700"
                        : "bg-emerald-100 text-emerald-700"
                    }`}
                  >
                    {isBlocked ? "Blocked" : "Active"}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs">
                  <div className="text-slate-600">
                    Posts:{" "}
                    <span className="font-semibold text-slate-900">
                      {postCountsQuery.isLoading ? "…" : postCount}
                    </span>
                  </div>
                  <div className="truncate font-mono text-[11px] text-slate-400">
                    {keyId}
                  </div>
                </div>

                <div
                  className="mt-3 flex items-center gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <select
                    aria-label={`Role for ${fullName}`}
                    value={user.role ?? "driver"}
                    disabled={isMutating}
                    onChange={(e) => handleRoleChange(user, e.target.value)}
                    className="min-w-0 flex-1 rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                  >
                    <option value="driver">driver</option>
                    <option value="coordinator">coordinator</option>
                    <option value="admin">admin</option>
                  </select>

                  <button
                    onClick={() => setSelectedUserId(user.$id)}
                    className="rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100"
                  >
                    View
                  </button>

                  <button
                    disabled={isMutating}
                    onClick={() => handleToggleBlock(user)}
                    className={`rounded-lg px-3 py-2 text-xs font-medium text-white disabled:opacity-50 ${
                      isBlocked
                        ? "bg-emerald-600 hover:bg-emerald-700"
                        : "bg-rose-600 hover:bg-rose-700"
                    }`}
                  >
                    {isBlocked ? "Unblock" : "Block"}
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Desktop Table (>= md) */}
      <div className="hidden overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm md:block">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Contact</th>
                <th className="px-5 py-3.5">Role</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Posts</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {usersQuery.isLoading ? (
                Array.from({ length: 5 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={6} className="px-5 py-4">
                      <div className="h-6 animate-pulse rounded bg-slate-100" />
                    </td>
                  </tr>
                ))
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-5 py-12 text-center text-slate-500">
                    No users match your current filters.
                  </td>
                </tr>
              ) : (
                users.map((user) => {
                  const keyId = user.userId || user.$id;
                  const fullName = `${user.name ?? ""} ${user.surname ?? ""}`.trim() || "Unnamed";
                  const isBlocked = Boolean(user.blocked);
                  const postCount = postCounts[keyId] ?? 0;

                  return (
                    <tr
                      key={user.$id}
                      onClick={() => setSelectedUserId(user.$id)}
                      className="cursor-pointer transition hover:bg-slate-50/90"
                    >
                      <td className="px-5 py-4">
                        <div className="font-medium text-slate-900">{fullName}</div>
                        <div className="font-mono text-xs text-slate-400">{keyId}</div>
                      </td>
                      <td className="px-5 py-4 text-slate-600">
                        <div>{user.email || "—"}</div>
                        <div className="text-xs text-slate-400">{user.phone || "—"}</div>
                      </td>
                      <td
                        className="px-5 py-4"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <select
                          aria-label={`Role for ${fullName}`}
                          value={user.role ?? "driver"}
                          disabled={isMutating}
                          onChange={(e) => handleRoleChange(user, e.target.value)}
                          className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-800 focus:border-slate-900 focus:outline-none"
                        >
                          <option value="driver">driver</option>
                          <option value="coordinator">coordinator</option>
                          <option value="admin">admin</option>
                        </select>
                      </td>
                      <td className="px-5 py-4">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            isBlocked
                              ? "bg-rose-100 text-rose-700"
                              : "bg-emerald-100 text-emerald-700"
                          }`}
                        >
                          {isBlocked ? "Blocked" : "Active"}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right font-semibold text-slate-900">
                        {postCountsQuery.isLoading ? "…" : postCount}
                      </td>
                      <td
                        className="px-5 py-4 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => setSelectedUserId(user.$id)}
                            className="rounded-lg border border-slate-300 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                          >
                            View
                          </button>
                          <button
                            disabled={isMutating}
                            onClick={() => handleToggleBlock(user)}
                            className={`rounded-lg px-2.5 py-1 text-xs font-medium text-white disabled:opacity-50 ${
                              isBlocked
                                ? "bg-emerald-600 hover:bg-emerald-700"
                                : "bg-rose-600 hover:bg-rose-700"
                            }`}
                          >
                            {isBlocked ? "Unblock" : "Block"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination Footer */}
      <div className="flex flex-col items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 text-xs shadow-sm sm:flex-row sm:px-5 sm:py-3.5 sm:text-sm">
        <div className="text-center text-slate-600 sm:text-left">
          Showing{" "}
          <span className="font-medium text-slate-900">
            {totalUsers === 0 ? 0 : (page - 1) * PAGE_SIZE + 1}
          </span>{" "}
          to{" "}
          <span className="font-medium text-slate-900">
            {Math.min(page * PAGE_SIZE, totalUsers)}
          </span>{" "}
          of <span className="font-medium text-slate-900">{totalUsers}</span> users
        </div>

        <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">
          <button
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 sm:flex-initial sm:py-1.5"
          >
            <ChevronLeft className="h-4 w-4" /> Prev
          </button>
          <span className="px-1 text-xs font-medium text-slate-500 sm:hidden">
            {page} / {totalPages}
          </span>
          <button
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 sm:flex-initial sm:py-1.5"
          >
            Next <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* User Details Drawer + Posts */}
      <UserDetailDrawer
        user={selectedUser}
        onClose={() => setSelectedUserId(null)}
        onToggleBlock={handleToggleBlock}
        onChangeRole={handleRoleChange}
        isUpdating={isMutating}
      />
    </div>
  );
};

const StatCard: React.FC<{
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  value: number | string;
}> = ({ icon: Icon, label, value }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-3.5 shadow-sm sm:p-4">
    <div className="flex items-center justify-between gap-2">
      <span className="truncate text-[11px] font-medium text-slate-500 sm:text-xs">
        {label}
      </span>
      <Icon className="h-4 w-4 shrink-0 text-slate-400" />
    </div>
    <div className="mt-1.5 text-xl font-bold text-slate-900 sm:mt-2 sm:text-2xl">
      {value}
    </div>
  </div>
);