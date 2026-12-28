import React from "react";
import { X, ShieldAlert, ShieldCheck, FileCheck2, Mail, Phone, Calendar } from "lucide-react";
import { Link } from "react-router-dom";
import type { UserProfile } from "@/lib/types/models";
import { useUserPostsQuery } from "@/hooks/use-admin-users";// adjust import path if needed
import { buildAppwriteFileViewUrl } from "@/lib/profile-file-client";
// import { buildAppwriteFileViewUrl } from "@/lib/file-url";

interface UserDetailDrawerProps {
  user: UserProfile | null;
  onClose: () => void;
  onToggleBlock: (user: UserProfile) => void;
  onChangeRole: (user: UserProfile, role: string) => void;
  isUpdating?: boolean;
}

export const UserDetailDrawer: React.FC<UserDetailDrawerProps> = ({
  user,
  onClose,
  onToggleBlock,
  onChangeRole,
  isUpdating,
}) => {
  const targetUserId = user?.userId || user?.$id || null;
  const { data: posts = [], isLoading, isError, error } = useUserPostsQuery(targetUserId);

  if (!user) return null;

  const fullName = `${user.name ?? ""} ${user.surname ?? ""}`.trim() || "Unnamed User";
  const isBlocked = Boolean(user.blocked);

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[1px]">
      <aside className="flex h-full w-full max-w-xl flex-col bg-white shadow-2xl border-l border-slate-200">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div className="flex items-center gap-3.5">
            {user.img ? (
              <img
                src={user.img.startsWith("http") ? user.img : buildAppwriteFileViewUrl(user.img)}
                alt={fullName}
                className="h-12 w-12 rounded-full object-cover border border-slate-200"
              />
            ) : (
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white">
                {(user.name?.[0] ?? "U").toUpperCase()}
                {(user.surname?.[0] ?? "").toUpperCase()}
              </div>
            )}
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-semibold text-slate-900">{fullName}</h2>
                <span
                  className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
                    isBlocked
                      ? "bg-rose-100 text-rose-700"
                      : "bg-emerald-100 text-emerald-700"
                  }`}
                >
                  {isBlocked ? "Blocked" : "Active"}
                </span>
              </div>
              <p className="text-xs text-slate-500 font-mono">{targetUserId}</p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-900"
            aria-label="Close user details"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Metadata & Quick Controls */}
        <div className="grid grid-cols-1 gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-4 sm:grid-cols-2">
          <div className="space-y-1.5 text-sm text-slate-700">
            <div className="flex items-center gap-2">
              <Mail className="h-4 w-4 text-slate-400" />
              <span>{user.email || "No email on profile"}</span>
            </div>
            <div className="flex items-center gap-2">
              <Phone className="h-4 w-4 text-slate-400" />
              <span>{user.phone || "No phone number"}</span>
            </div>
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-400" />
              <span>
                Joined{" "}
                {user.$createdAt
                  ? new Date(user.$createdAt).toLocaleDateString()
                  : "—"}
              </span>
            </div>
          </div>

          <div className="flex flex-col justify-between gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-500 mb-1">
                Role
              </label>
              <select
                value={user.role ?? "driver"}
                disabled={isUpdating}
                onChange={(e) => onChangeRole(user, e.target.value)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                <option value="driver">Driver</option>
                <option value="coordinator">Coordinator</option>
                <option value="admin">Admin</option>
              </select>
            </div>

            <button
              disabled={isUpdating}
              onClick={() => onToggleBlock(user)}
              className={`inline-flex items-center justify-center gap-2 rounded-lg px-3.5 py-2 text-sm font-medium transition ${
                isBlocked
                  ? "bg-emerald-600 text-white hover:bg-emerald-700"
                  : "bg-rose-600 text-white hover:bg-rose-700"
              } disabled:opacity-50`}
            >
              {isBlocked ? (
                <>
                  <ShieldCheck className="h-4 w-4" /> Unblock User
                </>
              ) : (
                <>
                  <ShieldAlert className="h-4 w-4" /> Block User
                </>
              )}
            </button>
          </div>
        </div>

        {/* User's Submitted Posts / Checklists */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <FileCheck2 className="h-4 w-4 text-slate-700" />
              <h3 className="text-sm font-semibold text-slate-900">
                Submitted Checklists / Posts
              </h3>
            </div>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700">
              {isLoading ? "…" : posts.length}
            </span>
          </div>

          {isLoading ? (
            <div className="space-y-3">
              {[1, 2, 3].map((n) => (
                <div key={n} className="h-20 animate-pulse rounded-xl bg-slate-100" />
              ))}
            </div>
          ) : isError ? (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
              Failed to load posts: {error.message}
            </div>
          ) : posts.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-sm text-slate-500">
              This user hasn&apos;t submitted any checklists yet.
            </div>
          ) : (
            <div className="space-y-3">
              {posts.map((post) => (
                <Link
                  key={post.$id}
                  to={`/checklists/${encodeURIComponent(post.$id)}`}
                  aria-label={`View checklist details for ${post.registration}`}
                  className="block rounded-xl border border-slate-200 p-4 transition hover:border-slate-400 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-500"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900">
                        {post.registration} · {post.vehicleModel}
                      </p>
                      <p className="text-xs text-slate-500 mt-0.5">
                        {post.location} · {post.date} ({post.inspectionTime})
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        post.newDamage === "YES"
                          ? "bg-amber-100 text-amber-800"
                          : "bg-slate-100 text-slate-700"
                      }`}
                    >
                      Damage: {post.newDamage}
                    </span>
                  </div>
                  <div className="mt-2.5 flex flex-wrap gap-3 text-xs text-slate-600">
                    <span>Odometer: {post.odometerStart} km</span>
                    <span>Fuel: {post.fuelStart}</span>
                    {post.imageIds?.length ? (
                      <span>{post.imageIds.length} photo(s)</span>
                    ) : null}
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
};