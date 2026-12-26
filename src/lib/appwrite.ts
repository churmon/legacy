import { Client, Account, TablesDB, Storage, ID } from 'appwrite';

export const APPWRITE_CONFIG = {
  endpoint: import.meta.env.VITE_APPWRITE_ENDPOINT as string,
  projectId: import.meta.env.VITE_APPWRITE_PROJECT_ID as string,
  databaseId: import.meta.env.VITE_APPWRITE_DATABASE_ID as string,
  usersTableId: import.meta.env.VITE_APPWRITE_USERS_TABLE_ID as string,
  vehiclesTableId: import.meta.env.VITE_APPWRITE_VEHICLES_TABLE_ID as string,
  bucketId: import.meta.env.VITE_APPWRITE_BUCKET_ID as string,
  checklistTableId: import.meta.env.VITE_APPWRITE_CHECKLIST_TABLE_ID as string,
  photosBucketId: import.meta.env.VITE_APPWRITE_PHOTOS_BUCKET_ID as string,
  profileBucketId: import.meta.env.VITE_APPWRITE_PROFILE_BUCKET_ID as string,
};

const client = new Client()
  .setEndpoint(APPWRITE_CONFIG.endpoint)
  .setProject(APPWRITE_CONFIG.projectId);

export const account = new Account(client);
export const tablesDB = new TablesDB(client);
export const storage = new Storage(client);
export {ID};