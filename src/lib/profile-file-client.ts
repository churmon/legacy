import { APPWRITE_CONFIG } from "./appwrite";


const endpoint = (import.meta.env.VITE_APPWRITE_ENDPOINT as string).replace(
  /\/+$/,
  ""
);
const projectId = import.meta.env.VITE_APPWRITE_PROJECT_ID as string;

export function buildAppwriteFileViewUrl(
  fileId: string,
  bucketId: string = APPWRITE_CONFIG.profileBucketId
): string {
  const params = new URLSearchParams({ project: projectId });
  return `${endpoint}/storage/buckets/${encodeURIComponent(
    bucketId
  )}/files/${encodeURIComponent(fileId)}/view?${params.toString()}`;
}

export function buildAppwriteFileDownloadUrl(
  fileId: string,
  bucketId: string = APPWRITE_CONFIG.profileBucketId
): string {
  const params = new URLSearchParams({ project: projectId });
  return `${endpoint}/storage/buckets/${encodeURIComponent(
    bucketId
  )}/files/${encodeURIComponent(fileId)}/download?${params.toString()}`;
}