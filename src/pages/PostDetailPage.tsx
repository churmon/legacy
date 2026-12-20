import React, { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { authService } from '@/services/authService';
import { vehicleService, type VehicleWithUrls } from '@/services/vehicleService';
import type { UserProfile } from '@/lib/types/models';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';

export const PostDetailPage: React.FC = () => {
  const { postId } = useParams<{ postId: string }>();
  const navigate = useNavigate();
  const { profile, logout } = useAuth();
  const [post, setPost] = useState<VehicleWithUrls | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [owner, setOwner] = useState<UserProfile | null>(null);
  const [selectedImage, setSelectedImage] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!postId) return;

    const loadPost = async () => {
      setLoading(true);
      setError(null);
      try {
        const vehicle = await vehicleService.getVehicle(postId);
        setPost(vehicle);
        const profile = await authService.getUserProfile(vehicle.userId);
        setOwner(profile);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load post details');
      } finally {
        setLoading(false);
      }
    };

    void loadPost();
  }, [postId]);

  const formatDate = (value?: string) => {
    if (!value) return '—';
    const date = new Date(value);
    return Number.isNaN(date.getTime())
      ? '—'
      : date.toLocaleString(undefined, {
          year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
        });
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const handleDeletePost = async () => {
    if (!post || profile?.role !== 'admin') return;
    if (!window.confirm('Delete this post permanently? This also deletes all attached photos.')) return;

    setDeleting(true);
    setError(null);
    try {
      await vehicleService.deleteVehicle(post);
      navigate('/admin', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete post');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div>
            <h1 className="text-lg font-semibold tracking-tight sm:text-xl">Post details</h1>
            <p className="text-xs text-muted-foreground sm:text-sm">Vehicle information and photos</p>
          </div>
          <div className="flex items-center gap-2">
            {profile?.role === 'admin' && (
              <Button
                variant="destructive"
                size="sm"
                disabled={loading || deleting || !post}
                onClick={() => void handleDeletePost()}
              >
                {deleting ? 'Deleting...' : 'Delete post'}
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={() => navigate(-1)}>Back</Button>
            <Button variant="outline" size="sm" onClick={handleLogout}>Sign out</Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-5 px-4 py-6 sm:px-6">
        {error && (
          <Alert variant="destructive">
            <AlertTitle>Unable to load post</AlertTitle>
            <AlertDescription>{error}</AlertDescription>
          </Alert>
        )}

        {loading ? (
          <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">Loading…</div>
        ) : !post ? (
          <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">Post not found.</div>
        ) : (
          <>
            <section className="grid gap-5 rounded-lg border bg-card p-5 md:grid-cols-2">
              <div>
                <p className="text-xs font-medium text-muted-foreground">Vehicle</p>
                <p className="mt-1 text-xl font-semibold">{post.model || 'Not specified'}</p>
              </div>
              <div>
                <p className="text-xs font-medium text-muted-foreground">Registration number</p>
                <p className="mt-1 text-xl font-semibold">{post.regNumber}</p>
              </div>

              <div>
                <p className="text-xs font-medium text-muted-foreground">Owner</p>
                {owner ? (
                  <button
                    type="button"
                    onClick={() => navigate(`/admin/users/${post.userId}`)}
                    className="mt-1 text-left"
                  >
                    <p className="font-medium underline-offset-4 hover:underline">{`${owner.name} ${owner.surname}`.trim()}</p>
                    <p className="text-sm text-muted-foreground">{owner.email}</p>
                  </button>
                ) : (
                  <p className="mt-1 text-sm">Unknown user ({post.userId})</p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-muted-foreground">Created</p>
                <p className="mt-1">{formatDate(post.$createdAt)}</p>
              </div>

              <div className="md:col-span-2">
                <p className="text-xs font-medium text-muted-foreground">Items</p>
                {post.items?.length ? (
                  <div className="mt-2 flex flex-wrap gap-2">
                    {post.items.map((item) => <Badge key={item} variant="secondary">{item}</Badge>)}
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-muted-foreground">No items listed.</p>
                )}
              </div>

              <div className="md:col-span-2">
                <p className="text-xs font-medium text-muted-foreground">Comments</p>
                <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted/40 p-3 text-sm">{post.comments || 'No comments.'}</p>
              </div>
            </section>

            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold">Photos</h2>
                <Badge variant="outline">{post.imageUrls.length} image{post.imageUrls.length === 1 ? '' : 's'}</Badge>
              </div>

              {post.imageUrls.length === 0 ? (
                <div className="rounded-lg border p-10 text-center text-sm text-muted-foreground">No photos attached.</div>
              ) : (
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
                  {post.imageUrls.map((url, index) => (
                    <button
                      key={url}
                      type="button"
                      onClick={() => setSelectedImage(url)}
                      className="aspect-square overflow-hidden rounded-lg border bg-muted"
                      aria-label={`View image ${index + 1}`}
                    >
                      <img src={url} alt={`${post.model || 'Vehicle'} ${index + 1}`} className="h-full w-full object-cover transition-transform hover:scale-105" />
                    </button>
                  ))}
                </div>
              )}
            </section>

            {selectedImage && (
              <div
                role="dialog"
                aria-modal="true"
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
                onClick={() => setSelectedImage(null)}
              >
                <button
                  type="button"
                  className="absolute right-4 top-4 rounded-md border border-white/20 bg-black/50 px-3 py-1.5 text-sm text-white"
                  onClick={() => setSelectedImage(null)}
                >
                  Close
                </button>
                <img
                  src={selectedImage}
                  alt="Full size vehicle"
                  className="max-h-[90vh] max-w-full object-contain"
                  onClick={(event) => event.stopPropagation()}
                />
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
};
