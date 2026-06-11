export function isHeicFile(file: File): boolean {
  return (
    file.type === 'image/heic' ||
    file.type === 'image/heif' ||
    file.name.toLowerCase().endsWith('.heic') ||
    file.name.toLowerCase().endsWith('.heif')
  );
}

/**
 * Convert a HEIC/HEIF file to a JPEG blob using heic2any (pure client-side).
 * Lazy-imported to avoid bloating the initial bundle.
 */
export async function convertHeicToJpeg(file: File): Promise<Blob> {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const heic2any = (await import('heic2any')).default as any;
  const result = await heic2any(file, { toType: 'image/jpeg', quality: 0.92 });
  return Array.isArray(result) ? result[0] : (result as Blob);
}
