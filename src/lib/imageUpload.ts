import { supabase } from "@/integrations/supabase/client";

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

/**
 * Compresses an image File into a JPEG data URL (max 800px wide) as a fallback
 * when Supabase Storage upload is unavailable.
 */
export const fileToCompressedDataUrl = (file: File): Promise<string> =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxWidth = 800;
        const scale = img.width > maxWidth ? maxWidth / img.width : 1;
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("Canvas not supported"));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      };
      img.onerror = () => reject(new Error("Invalid image file"));
      img.src = reader.result as string;
    };
    reader.onerror = () => reject(new Error("Failed to read file"));
    reader.readAsDataURL(file);
  });

/**
 * Uploads an image to a Supabase Storage bucket, falling back to a compressed
 * data URL if the bucket or storage permissions are unavailable.
 */
export const uploadImageWithFallback = async (
  file: File,
  bucket = "course-thumbnails"
): Promise<{ url: string; usedFallback: boolean }> => {
  if (file.size > MAX_FILE_SIZE_BYTES) {
    throw new Error("File size must be less than 2MB");
  }

  const fileExt = file.name.split(".").pop() || "jpg";
  const fileName = `${Math.random().toString(36).substring(2)}_${Date.now()}.${fileExt}`;

  const { error: uploadError } = await supabase.storage
    .from(bucket)
    .upload(fileName, file);

  if (uploadError) {
    const dataUrl = await fileToCompressedDataUrl(file);
    return { url: dataUrl, usedFallback: true };
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from(bucket).getPublicUrl(fileName);

  return { url: publicUrl, usedFallback: false };
};
