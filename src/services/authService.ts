import { Permission, Query, Role } from 'appwrite';
import { account, tablesDB, storage, ID, APPWRITE_CONFIG } from '../lib/appwrite';
import type { UserProfile } from '@/lib/types/models';
import { compressImageForStorage } from '@/lib/image-compression';

export interface UpdateProfileInput {
  name: string;
  surname: string;
  phone: string | null;
  avatarFile: File | null;
  removeAvatar: boolean;
}

function getProfileStorageFileId(img?: string | null): string | null {
  if (!img) return null;

  if (!img.includes('/') && !img.includes(':')) return img;

  try {
    const url = new URL(img);
    const segments = url.pathname.split('/').filter(Boolean);
    const filesIndex = segments.lastIndexOf('files');
    if (
      filesIndex < 1 ||
      decodeURIComponent(segments[filesIndex - 1]) !== APPWRITE_CONFIG.profileBucketId ||
      !segments[filesIndex + 1]
    ) {
      return null;
    }
    return decodeURIComponent(segments[filesIndex + 1]);
  } catch {
    return null;
  }
}

export const authService = {
  async register(
    email: string,
    password: string,
    name: string,
    surname: string,
    phone?: string
  ) {
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = name.trim();
    const trimmedSurname = surname.trim();
    const fullName = `${trimmedName} ${trimmedSurname}`.trim();

    // 1. Create Auth account
    const authUser = await account.create({
      userId: ID.unique(),
      email: normalizedEmail,
      password,
      name: fullName,
    });

    // 2. Log in immediately so we have a session to write to TablesDB
    await account.createEmailPasswordSession({
      email: normalizedEmail,
      password,
    });

    // 3. Create profile row in the `users` table
    try {
      const profile = await tablesDB.createRow<UserProfile>({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.usersTableId,
        // Use the auth ID as the row ID so profiles can be loaded without
        // requiring a database index on the userId column.
        rowId: authUser.$id,
        data: {
          userId: authUser.$id,
          name: trimmedName,
          surname: trimmedSurname,
          role: 'driver',
          phone: phone?.trim() || '',
        },
        permissions: [
          Permission.read(Role.user(authUser.$id)),
          Permission.update(Role.user(authUser.$id)),
        ],
      });

      return { authUser, profile };
    } catch (err) {
      // Best-effort session cleanup if profile row creation fails
      await account.deleteSession({ sessionId: 'current' }).catch(() => {});
      throw err;
    }
  },

  async login(email: string, password: string) {
    return account.createEmailPasswordSession({
      email: email.trim().toLowerCase(),
      password,
    });
  },

  async logout() {
    return account.deleteSession({ sessionId: 'current' });
  },

  async getCurrentUser() {
    try {
      return await account.get();
    } catch {
      return null;
    }
  },

  async getUserProfile(userId: string): Promise<UserProfile | null> {
    try {
      return await tablesDB.getRow<UserProfile>({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.usersTableId,
        rowId: userId,
      });
    } catch {
      // Support profiles created before row IDs were tied to auth user IDs.
      const res = await tablesDB.listRows<UserProfile>({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.usersTableId,
        queries: [Query.equal('userId', userId), Query.limit(1)],
      });
      return res.rows[0] ?? null;
    }
  },

  async updateProfile(
    userId: string,
    rowId: string,
    input: UpdateProfileInput,
    previousImg?: string | null
  ): Promise<{ profile: UserProfile; oldImageDeleted: boolean }> {
    let uploadedFileId: string | null = null;
    const oldFileId = getProfileStorageFileId(previousImg);

    if (input.avatarFile) {
      const compressedAvatar = await compressImageForStorage(input.avatarFile);
      const uploaded = await storage.createFile({
        bucketId: APPWRITE_CONFIG.profileBucketId,
        fileId: ID.unique(),
        file: compressedAvatar,
        permissions: [
          Permission.read(Role.users()),
          Permission.delete(Role.user(userId)),
        ],
      });
      uploadedFileId = uploaded.$id;
    }

    const img = uploadedFileId ?? (input.removeAvatar ? null : undefined);

    let updatedProfile: UserProfile;
    try {
      updatedProfile = await tablesDB.updateRow<UserProfile>({
        databaseId: APPWRITE_CONFIG.databaseId,
        tableId: APPWRITE_CONFIG.usersTableId,
        rowId,
        data: {
          name: input.name.trim(),
          surname: input.surname.trim(),
          phone: input.phone?.trim() || '',
          ...(img !== undefined ? { img } : {}),
        },
      });
    } catch (error) {
      if (uploadedFileId) {
        await storage
          .deleteFile({
            bucketId: APPWRITE_CONFIG.profileBucketId,
            fileId: uploadedFileId,
          })
          .catch(() => {});
      }
      throw error;
    }

    const fullName = `${input.name.trim()} ${input.surname.trim()}`.trim();
    await account.updateName({ name: fullName }).catch(() => {});

    let oldImageDeleted = true;
    const newFileId = uploadedFileId ?? (input.removeAvatar ? null : oldFileId);
    if (oldFileId && oldFileId !== newFileId) {
      try {
        await storage.deleteFile({
          bucketId: APPWRITE_CONFIG.profileBucketId,
          fileId: oldFileId,
        });
      } catch {
        oldImageDeleted = false;
      }
    }

    return { profile: updatedProfile, oldImageDeleted };
  },

  async getAllUsers(): Promise<UserProfile[]> {
    const res = await tablesDB.listRows<UserProfile>({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.usersTableId,
      queries: [Query.orderDesc('$createdAt'), Query.limit(100)],
    });
    return res.rows;
  },
};