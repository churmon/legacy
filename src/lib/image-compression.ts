const COMPRESSIBLE_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
]);

/** Compress supported raster images in the browser before storage upload. */
export async function compressImageForStorage(file: File): Promise<File> {
  if (!file || file.size <= 0) {
    throw new Error("The selected image is empty. Please choose another file.");
  }

  if (!COMPRESSIBLE_IMAGE_TYPES.has(file.type)) return file;

  try {
    const { default: imageCompression } = await import("browser-image-compression");
    const compressed = await imageCompression(file, {
      maxSizeMB: 1,
      maxWidthOrHeight: 1920,
      useWebWorker: true,
      fileType: file.type,
    });

    // Appwrite's web SDK specifically checks `value instanceof File` when it
    // builds multipart requests. Re-wrap the worker result in the main thread
    // so it is recognized as a File instead of being serialized as an object.
    if (compressed.size > 0) {
      return new File([compressed], file.name, {
        type: compressed.type || file.type,
        lastModified: file.lastModified,
      });
    }
  } catch (error) {
    // Compression is an optimization, not a requirement. If it fails, the
    // original valid file can still be uploaded successfully.
    console.warn("Image compression failed; using the original file", error);
  }

  return file;
}
