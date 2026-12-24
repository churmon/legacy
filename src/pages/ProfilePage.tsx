// "ProfilePage.tsx"

import React, { useEffect, useMemo, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import {
  Camera,
  CheckCircle2,
  Loader2,
  LogOut,
  Mail,
  Phone,
  RotateCcw,
  Save,
  ShieldCheck,
  User,
  X,
} from "lucide-react";

import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const MAX_AVATAR_BYTES = 5 * 1024 * 1024; // 5MB
const ACCEPTED_AVATAR_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];

const profileFormSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "First name is required")
    .max(80, "First name is too long"),
  surname: z
    .string()
    .trim()
    .min(1, "Surname is required")
    .max(80, "Surname is too long"),
  phone: z
    .string()
    .trim()
    .max(30, "Phone number is too long")
    .optional()
    .or(z.literal("")),
});

type ProfileFormValues = z.infer<typeof profileFormSchema>;

function getInitials(name?: string, surname?: string, fallback?: string): string {
  const first = name?.trim()?.[0] ?? "";
  const last = surname?.trim()?.[0] ?? "";
  const combined = `${first}${last}`.toUpperCase();
  if (combined) return combined;
  return (fallback?.trim()?.[0] ?? "U").toUpperCase();
}

export function ProfilePage() {
  const { user, profile, loading: authLoading, logout } = useAuth();

  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      name: profile?.name ?? "",
      surname: profile?.surname ?? "",
      phone: profile?.phone ?? "",
    },
  });

  useEffect(() => {
    if (!profile) return;
    reset({
      name: profile.name ?? "",
      surname: profile.surname ?? "",
      phone: profile.phone ?? "",
    });
    setRemoveAvatar(false);
    setAvatarFile(null);
    setAvatarError(null);
  }, [profile, reset]);

  const avatarPreviewUrl = useMemo(() => {
    if (!avatarFile) return null;
    return URL.createObjectURL(avatarFile);
  }, [avatarFile]);

  useEffect(() => {
    return () => {
      if (avatarPreviewUrl) URL.revokeObjectURL(avatarPreviewUrl);
    };
  }, [avatarPreviewUrl]);

  const displayedAvatarUrl = removeAvatar
    ? null
    : avatarPreviewUrl ?? profile?.img ?? null;

  const hasChanges = isDirty || avatarFile !== null || removeAvatar;

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    setSaveError(null);
    setSaveSuccess(null);

    if (!file) return;

    if (!ACCEPTED_AVATAR_TYPES.includes(file.type)) {
      setAvatarError("Please upload a JPG, PNG, or WEBP image.");
      return;
    }

    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError("Avatar must be 5MB or smaller.");
      return;
    }

    setAvatarError(null);
    setRemoveAvatar(false);
    setAvatarFile(file);
  };

  const handleDiscard = () => {
    reset({
      name: profile?.name ?? "",
      surname: profile?.surname ?? "",
      phone: profile?.phone ?? "",
    });
    setAvatarFile(null);
    setAvatarError(null);
    setRemoveAvatar(false);
    setSaveError(null);
    setSaveSuccess(null);
  };

  const onSubmit = async (values: ProfileFormValues) => {
    if (!user || !profile) return;

    setIsSaving(true);
    setSaveError(null);
    setSaveSuccess(null);

    try {
      // Wire this to your Appwrite profile/account update service:
      // 1. If avatarFile is set, upload to storage and get the view URL.
      // 2. If removeAvatar is true, clear img (or delete old file).
      // 3. Update the user profile row in tablesDB with:
      //    { name: values.name, surname: values.surname, phone: values.phone || null, img }
      // 4. Optionally sync account name via account.updateName(`${values.name} ${values.surname}`).
      // 5. Refresh AuthContext profile state so the header/feed reflect the update.
      await authServiceUpdatePlaceholder({
        userId: user.$id,
        rowId: profile.$id,
        name: values.name,
        surname: values.surname,
        phone: values.phone || null,
        avatarFile,
        removeAvatar,
      });

      reset({
        name: values.name,
        surname: values.surname,
        phone: values.phone ?? "",
      });
      setAvatarFile(null);
      setRemoveAvatar(false);
      setSaveSuccess("Your profile has been updated.");
    } catch (err) {
      setSaveError(
        err instanceof Error ? err.message : "Failed to update your profile."
      );
    } finally {
      setIsSaving(false);
    }
  };

  if (authLoading) {
    return (
      <div className="mx-auto w-full max-w-4xl space-y-6 p-4 sm:p-6">
        <div className="h-44 animate-pulse rounded-xl border bg-muted/40" />
        <div className="h-80 animate-pulse rounded-xl border bg-muted/40" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto w-full max-w-2xl p-4 sm:p-6">
        <Card>
          <CardHeader>
            <CardTitle>Sign in required</CardTitle>
            <CardDescription>
              You need to be signed in to view and update your profile.
            </CardDescription>
          </CardHeader>
        </Card>
      </div>
    );
  }

  const fullName =
    [profile?.name, profile?.surname].filter(Boolean).join(" ") ||
    user.name ||
    "User";

  return (
    <div className="mx-auto w-full max-w-4xl space-y-6 p-3 pb-12 sm:p-6">
      {/* Hero Profile Banner */}
      <Card className="overflow-hidden border-border/80 shadow-sm">
        <div className="h-24 bg-gradient-to-r from-primary/15 via-primary/5 to-muted" />
        <CardContent className="-mt-12 flex flex-col gap-4 px-4 pb-6 sm:flex-row sm:items-end sm:justify-between sm:px-6">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-end">
            <div className="relative">
              <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-2xl border-4 border-background bg-muted text-2xl font-bold text-foreground shadow-md">
                {displayedAvatarUrl ? (
                  <img
                    src={displayedAvatarUrl}
                    alt={fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span>
                    {getInitials(profile?.name, profile?.surname, user.email)}
                  </span>
                )}
              </div>

              <label
                htmlFor="avatar-upload"
                title="Change profile photo"
                className="absolute -bottom-1.5 -right-1.5 flex h-9 w-9 cursor-pointer items-center justify-center rounded-full border bg-background text-foreground shadow-sm transition hover:bg-muted"
              >
                <Camera className="h-4 w-4" />
                <input
                  id="avatar-upload"
                  type="file"
                  accept="image/jpeg,image/jpg,image/png,image/webp"
                  onChange={handleAvatarChange}
                  className="sr-only"
                />
              </label>
            </div>

            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                  {fullName}
                </h1>
                {profile?.role && (
                  <span className="inline-flex items-center gap-1 rounded-full border bg-muted px-2.5 py-0.5 text-xs font-medium capitalize text-muted-foreground">
                    <ShieldCheck className="h-3.5 w-3.5" />
                    {profile.role}
                  </span>
                )}
              </div>
              <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
                <Mail className="h-3.5 w-3.5" />
                {profile?.email || user.email}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {displayedAvatarUrl && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={() => {
                  setAvatarFile(null);
                  setAvatarError(null);
                  setRemoveAvatar(true);
                }}
                disabled={isSaving}
                className="gap-1.5 text-muted-foreground hover:text-destructive"
              >
                <X className="h-4 w-4" />
                Remove photo
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void logout()}
              disabled={isSaving}
              className="gap-1.5"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </Button>
          </div>
        </CardContent>
        {avatarError && (
          <div className="px-6 pb-4 text-xs font-medium text-destructive">
            {avatarError}
          </div>
        )}
      </Card>

      {/* Main Layout: Editable Details + Account Summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="space-y-6 lg:col-span-2"
        >
          <Card>
            <CardHeader>
              <CardTitle className="text-lg">Personal Information</CardTitle>
              <CardDescription>
                Update your display name and contact details used across
                checklists and handovers.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="name">First name</Label>
                  <div className="relative">
                    <User className="pointer-events-none left-3 top-3 h-4 w-4 text-muted-foreground sm:top-2.5 absolute" />
                    <Input
                      id="name"
                      placeholder="First name"
                      className="h-11 pl-9 text-base sm:h-10 sm:text-sm"
                      {...register("name")}
                    />
                  </div>
                  {errors.name && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.name.message}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="surname">Surname</Label>
                  <Input
                    id="surname"
                    placeholder="Surname"
                    className="h-11 text-base sm:h-10 sm:text-sm"
                    {...register("surname")}
                  />
                  {errors.surname && (
                    <p className="text-xs font-medium text-destructive">
                      {errors.surname.message}
                    </p>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone number</Label>
                <div className="relative">
                  <Phone className="pointer-events-none left-3 top-3 h-4 w-4 text-muted-foreground sm:top-2.5 absolute" />
                  <Input
                    id="phone"
                    type="tel"
                    placeholder="e.g. +27 82 000 0000"
                    className="h-11 pl-9 text-base sm:h-10 sm:text-sm"
                    {...register("phone")}
                  />
                </div>
                {errors.phone && (
                  <p className="text-xs font-medium text-destructive">
                    {errors.phone.message}
                  </p>
                )}
              </div>

              {saveError && (
                <div
                  role="alert"
                  className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive"
                >
                  {saveError}
                </div>
              )}

              {saveSuccess && (
                <div
                  role="status"
                  className="flex items-center gap-2 rounded-md border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-700 dark:text-emerald-300"
                >
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>{saveSuccess}</span>
                </div>
              )}

              <div className="flex flex-col-reverse gap-2.5 pt-2 sm:flex-row sm:justify-end">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleDiscard}
                  disabled={!hasChanges || isSaving}
                  className="h-11 gap-1.5 sm:h-10"
                >
                  <RotateCcw className="h-4 w-4" />
                  Discard
                </Button>
                <Button
                  type="submit"
                  disabled={!hasChanges || isSaving}
                  aria-busy={isSaving}
                  className="h-11 gap-2 sm:h-10"
                >
                  {isSaving ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Saving...
                    </>
                  ) : (
                    <>
                      <Save className="h-4 w-4" />
                      Save Changes
                    </>
                  )}
                </Button>
              </div>
            </CardContent>
          </Card>
        </form>

        {/* Read-Only Account Metadata */}
        <Card className="h-fit">
          <CardHeader>
            <CardTitle className="text-base">Account Details</CardTitle>
            <CardDescription>
              Managed by authentication and administrators.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4 text-sm">
            <div className="space-y-1">
              <div className="text-xs font-medium text-muted-foreground">
                Email Address
              </div>
              <div className="break-all font-medium">
                {profile?.email || user.email}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium text-muted-foreground">
                Role
              </div>
              <div className="capitalize font-medium">
                {profile?.role || "Standard user"}
              </div>
            </div>

            <div className="space-y-1">
              <div className="text-xs font-medium text-muted-foreground">
                User ID
              </div>
              <div className="break-all rounded-md border bg-muted/50 px-2.5 py-1.5 font-mono text-xs text-muted-foreground">
                {user.$id}
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}

// Replace with your real Appwrite profile service call.
async function authServiceUpdatePlaceholder(_input: {
  userId: string;
  rowId: string;
  name: string;
  surname: string;
  phone: string | null;
  avatarFile: File | null;
  removeAvatar: boolean;
}): Promise<void> {
  throw new Error(
    "Connect authServiceUpdatePlaceholder to your Appwrite profile update service."
  );
}