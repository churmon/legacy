import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { authService } from '@/services/authService';
import { vehicleService, type VehicleWithUrls } from '@/services/vehicleService';
import type { UserProfile } from '@/lib/types/models';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

export const AdminPage: React.FC = () => {
  const { logout } = useAuth();
  const navigate = useNavigate();
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [posts, setPosts] = useState<VehicleWithUrls[]>([]);
  const [activeTab, setActiveTab] = useState<'users' | 'posts'>('users');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError(null);
      try {
        const [allUsers, allPosts] = await Promise.all([
          authService.getAllUsers(),
          vehicleService.getAllVehicles(),
        ]);
        setUsers(allUsers);
        setPosts(allPosts);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load admin data');
      } finally {
        setLoading(false);
      }
    };

    void load();
  }, []);

  const userById = useMemo(
    () => new Map(users.map((user) => [user.userId, user])),
    [users]
  );

  const filteredUsers = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter((user) =>
      `${user.name} ${user.surname} ${user.email} ${user.phone ?? ''} ${user.role ?? ''}`
        .toLowerCase()
        .includes(term)
    );
  }, [search, users]);

  const filteredPosts = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return posts;
    return posts.filter((post) => {
      const owner = userById.get(post.userId);
      return `${post.model ?? ''} ${post.regNumber} ${post.comments ?? ''} ${(post.items ?? []).join(' ')} ${owner?.name ?? ''} ${owner?.surname ?? ''} ${owner?.email ?? ''}`
        .toLowerCase()
        .includes(term);
    });
  }, [posts, search, userById]);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const formatDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? '—'
      : date.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6 lg:px-8">
          <div>
            <h1 className="text-lg font-semibold tracking-tight sm:text-xl">Admin dashboard</h1>
            <p className="text-xs text-muted-foreground sm:text-sm">Users and vehicle posts</p>
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => navigate('/dashboard')}>
              My dashboard
            </Button>
            <Button variant="outline" size="sm" onClick={handleLogout}>Sign out</Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6 lg:px-8">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Unable to load admin data</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-2 gap-3 sm:max-w-md">
          <button
            type="button"
            onClick={() => setActiveTab('users')}
            className="rounded-lg border bg-card px-4 py-3 text-left shadow-xs"
          >
            <p className="text-xs text-muted-foreground">Users</p>
            <p className="mt-1 text-2xl font-semibold">{loading ? '—' : users.length}</p>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('posts')}
            className="rounded-lg border bg-card px-4 py-3 text-left shadow-xs"
          >
            <p className="text-xs text-muted-foreground">Vehicle posts</p>
            <p className="mt-1 text-2xl font-semibold">{loading ? '—' : posts.length}</p>
          </button>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex rounded-lg border p-1 bg-muted/40">
            <button
              type="button"
              onClick={() => setActiveTab('users')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${activeTab === 'users' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}
            >
              Users
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('posts')}
              className={`rounded-md px-3 py-1.5 text-sm font-medium ${activeTab === 'posts' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}
            >
              Posts
            </button>
          </div>
          <Input
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={activeTab === 'users' ? 'Search users...' : 'Search posts...'}
            className="sm:w-72"
          />
        </div>

        {loading ? (
          <div className="rounded-lg border p-8 text-center text-sm text-muted-foreground">Loading…</div>
        ) : activeTab === 'users' ? (
          <div className="overflow-hidden rounded-lg border">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">User</th>
                    <th className="px-4 py-3 font-medium">Email</th>
                    <th className="px-4 py-3 font-medium">Phone</th>
                    <th className="px-4 py-3 font-medium">Role</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                    <th className="px-4 py-3 font-medium">Joined</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredUsers.map((user) => (
                    <tr key={user.$id}>
                      <td className="px-4 py-3 font-medium">
                        <button
                          type="button"
                          onClick={() => navigate(`/admin/users/${user.userId}`)}
                          className="text-left font-medium underline-offset-4 hover:underline"
                        >
                          {`${user.name} ${user.surname}`.trim()}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-muted-foreground">{user.email}</td>
                      <td className="px-4 py-3">{user.phone || '—'}</td>
                      <td className="px-4 py-3"><Badge variant="secondary" className="capitalize">{user.role || 'driver'}</Badge></td>
                      <td className="px-4 py-3"><Badge variant={user.blocked ? 'destructive' : 'outline'}>{user.blocked ? 'Blocked' : 'Active'}</Badge></td>
                      <td className="px-4 py-3 text-muted-foreground">{formatDate(user.$createdAt)}</td>
                    </tr>
                  ))}
                  {filteredUsers.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No users found.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-muted/50 text-left">
                  <tr>
                    <th className="px-4 py-3 font-medium">Owner</th>
                    <th className="px-4 py-3 font-medium">Vehicle</th>
                    <th className="px-4 py-3 font-medium">Reg. number</th>
                    <th className="px-4 py-3 font-medium">Items</th>
                    <th className="px-4 py-3 font-medium">Photos</th>
                    <th className="px-4 py-3 font-medium">Created</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {filteredPosts.map((post) => {
                    const owner = userById.get(post.userId);
                    return (
                      <tr key={post.$id}>
                        <td className="px-4 py-3">
                          {owner ? (
                            <button type="button" onClick={() => navigate(`/admin/users/${post.userId}`)} className="text-left">
                              <p className="font-medium underline-offset-4 hover:underline">{`${owner.name} ${owner.surname}`.trim()}</p>
                              <p className="text-xs text-muted-foreground">{owner.email}</p>
                            </button>
                          ) : <p className="font-medium">Unknown user</p>}
                        </td>
                        <td className="px-4 py-3">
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
                        <td className="max-w-64 px-4 py-3 text-muted-foreground">{post.items?.length ? post.items.join(', ') : '—'}</td>
                        <td className="px-4 py-3">{post.images?.length ?? 0}</td>
                        <td className="px-4 py-3 text-muted-foreground">{formatDate(post.$createdAt)}</td>
                      </tr>
                    );
                  })}
                  {filteredPosts.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-muted-foreground">No posts found.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
