import { Permission, Query, Role } from 'appwrite';
import { account, tablesDB, ID, APPWRITE_CONFIG } from '../lib/appwrite';
import type { UserProfile } from '@/lib/types/models';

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
          email: normalizedEmail,
          role: 'driver',
          phone: phone?.trim() || '',
          blocked: false,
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

  async getAllUsers(): Promise<UserProfile[]> {
    const res = await tablesDB.listRows<UserProfile>({
      databaseId: APPWRITE_CONFIG.databaseId,
      tableId: APPWRITE_CONFIG.usersTableId,
      queries: [Query.orderDesc('$createdAt'), Query.limit(100)],
    });
    return res.rows;
  },
};