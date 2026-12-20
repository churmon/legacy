import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { authService } from '@/services/authService';
import { vehicleService, type VehicleWithUrls } from '@/services/vehicleService';
import type { UserProfile } from '@/lib/types/models';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

const PAGE_SIZE = 10;

export const UserDetailPage: React.FC = () => {
  const { userId } = useParams<{ userId: string }>();
  const navigate = useNavigate();
  const { logout } = useAuth();
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [posts, setPosts] = useState<VehicleWithUrls[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!userId) return;
    const loadProfile = async () => {
      setLoading(true);
      setError(null);
      try {
        const [userProfile, vehiclePage] = await Promise.all([
          authService.getUserProfile(userId),
          vehicleService.getUserVehiclePage(userId, page, PAGE_SIZE),
        ]);
        setProfile(userProfile);
        setPosts(vehiclePage.rows);
        setTotal(vehiclePage.total);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load user details');
      } finally {
        setLoading(false);
      }
    };
    void loadProfile();
  }, [userId, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  const formatDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? '—'
      : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div className="min-w-0">
            <h1 className="truncate text-lg font-semibold tracking-tight sm:text-xl">User details</h1>
            <p className="text-xs text-muted-foreground sm:text-sm">Vehicle posts</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/admin')}>Back to admin</Button>
            <Button variant="outline" size="sm" onClick={handleLogout}>Sign out</Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Unable to load user</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {loading ? (
          <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">Loading…</div>
        ) : !profile ? (
          <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">User not found.</div>
        ) : (
          <>
            <section className="grid gap-4 rounded-lg border bg-card p-5 md:grid-cols-2">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Name</p>
                <p className="mt-1 text-xl font-semibold">{`${profile.name} ${profile.surname}`.trim()}</p>
              </div>
              <div className="flex flex-wrap gap-2 md:justify-end md:self-start">
                <Badge variant="secondary" className="capitalize">{profile.role || 'driver'}</Badge>
                <Badge variant={profile.blocked ? 'destructive' : 'outline'}>
                  {profile.blocked ? 'Blocked' : 'Active'}
                </Badge>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Email</p>
                <p className="mt-1">{profile.email}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Phone</p>
                <p className="mt-1">{profile.phone || '—'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Joined</p>
                <p className="mt-1">{formatDate(profile.$createdAt)}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Total posts</p>
                <p className="mt-1 text-lg font-semibold">{total}</p>
              </div>
            </section>

            <section className="space-y-3">
              <h2 className="text-base font-semibold">All posts</h2>
              {posts.length === 0 ? (
                <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">This user has no posts.</div>
              ) : (
                <div className="overflow-hidden rounded-lg border">
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead className="bg-muted/50 text-left">
                        <tr>
                          <th className="px-4 py-3 font-medium">Vehicle</th>
                          <th className="px-4 py-3 font-medium">Reg. number</th>
                          <th className="px-4 py-3 font-medium">Items</th>
                          <th className="px-4 py-3 font-medium">Comments</th>
                          <th className="px-4 py-3 font-medium">Photos</th>
                          <th className="px-4 py-3 font-medium">Created</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y">
                        {posts.map((post) => (
                          <tr key={post.$id}>
                            <td className="px-4 py-3 font-medium">
                              <button
                                type="button"
                                onClick={() => navigate(`/admin/posts/${post.$id}`)}
                                className="font-medium underline-offset-4 hover:underline"
                              >
                                {post.model || '—'}
                              </button>
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => navigate(`/admin/posts/${post.$id}`)}
                                className="font-medium underline-offset-4 hover:underline"
                              >
                                {post.regNumber}
                              </button>
                            </td>
                            <td className="max-w-56 px-4 py-3 text-muted-foreground">{post.items?.length ? post.items.join(', ') : '—'}</td>
                            <td className="max-w-64 px-4 py-3 text-muted-foreground">{post.comments || '—'}</td>
                            <td className="px-4 py-3">{post.images?.length ?? 0}</td>
                            <td className="px-4 py-3 text-muted-foreground">{formatDate(post.$createdAt)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              )}

              {totalPages > 1 && (
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <p className="text-sm text-muted-foreground">Page {page} of {totalPages}</p>
                  <div className="flex gap-2">
                    <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage((current) => Math.max(1, current - 1))}>Previous</Button>
                    <Button variant="outline" size="sm" disabled={page >= totalPages} onClick={() => setPage((current) => Math.min(totalPages, current + 1))}>Next</Button>
                  </div>
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
};
