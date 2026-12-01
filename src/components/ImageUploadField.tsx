import { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { uploadImageWithFallback } from "@/lib/imageUpload";

interface ImageUploadFieldProps {
  label?: string;
  value: string;
  onChange: (url: string) => void;
  bucket?: string;
  placeholder?: string;
}

/**
 * Reusable image uploader with preview, file upload (Supabase Storage + compressed fallback),
 * and direct URL input.
 */
export const ImageUploadField = ({
  label = "Banner Image (Optional)",
  value,
  onChange,
  bucket = "course-thumbnails",
  placeholder = "https://... image URL",
}: ImageUploadFieldProps) => {
  const inputId = useId();
  const [isUploading, setIsUploading] = useState(false);

  const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    setIsUploading(true);
    try {
      const { url, usedFallback } = await uploadImageWithFallback(file, bucket);
      onChange(url);
      toast.success(usedFallback ? "Image attached (compressed)" : "Image uploaded");
    } catch (error: unknown) {
      toast.error("Upload failed: " + (error instanceof Error ? error.message : "Unknown error"));
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <div className="space-y-2">
      <Label className="text-xs font-semibold">{label}</Label>
      {value && (
        <div className="relative aspect-video w-full overflow-hidden rounded-xl border bg-muted">
          <img
            src={value.replace("mfbyllgfcbihqxuukgcp.supabase.co", "vowsjebbiusziwotxfhz.supabase.co")}
            alt="Image preview"
            className="h-full w-full object-cover"
          />
          <Button
            type="button"
            variant="destructive"
            size="icon"
            className="absolute top-2 right-2 h-7 w-7 opacity-85 hover:opacity-100"
            onClick={() => onChange("")}
          >
            <Trash2 className="h-4 w-4" />
          </Button>
        </div>
      )}

      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Input
            id={inputId}
            type="file"
            accept="image/*"
            onChange={handleFileChange}
            disabled={isUploading}
            className="hidden"
          />
          <Label
            htmlFor={inputId}
            className={`flex h-16 w-full cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-muted-foreground/25 bg-muted/10 transition-colors hover:bg-muted/20 ${
              isUploading ? "opacity-50 pointer-events-none" : ""
            }`}
          >
            {isUploading ? (
              <Loader2 className="h-5 w-5 animate-spin text-muted-foreground" />
            ) : (
              <>
                <Upload className="mb-1 h-4 w-4 text-muted-foreground" />
                <span className="text-[11px] text-muted-foreground">Click to upload image</span>
              </>
            )}
          </Label>
        </div>

        <div className="flex-1 space-y-1">
          <p className="text-[10px] text-muted-foreground uppercase font-bold">Or paste URL</p>
          <Input
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder}
            className="rounded-xl h-9 text-xs"
          />
        </div>
      </div>
    </div>
  );
};
