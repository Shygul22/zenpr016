import { describe, it, expect } from "vitest";

// Testing helper matching VideoEmbed logic
export const getEmbedUrl = (url: string): string | null => {
  // YouTube
  const ytMatch = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|live\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;

  // Vimeo
  const vimeoMatch = url.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;

  // Google Drive
  const gdMatch = url.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (gdMatch) return `https://drive.google.com/file/d/${gdMatch[1]}/preview`;

  return null;
};

export const formatTime = (seconds: number): string => {
  if (isNaN(seconds) || seconds < 0) return "00:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
  }
  return `${m < 10 ? "0" : ""}${m}:${s < 10 ? "0" : ""}${s}`;
};

describe("Video Player Helpers", () => {
  describe("getEmbedUrl", () => {
    it("should parse standard YouTube watch URLs", () => {
      const url = "https://www.youtube.com/watch?v=dQw4w9WgXcQ";
      expect(getEmbedUrl(url)).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
    });

    it("should parse YouTube short URLs (youtu.be)", () => {
      const url = "https://youtu.be/dQw4w9WgXcQ";
      expect(getEmbedUrl(url)).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
    });

    it("should parse YouTube live URLs", () => {
      const url = "https://youtube.com/live/dQw4w9WgXcQ";
      expect(getEmbedUrl(url)).toBe("https://www.youtube.com/embed/dQw4w9WgXcQ");
    });

    it("should parse Vimeo video URLs", () => {
      const url = "https://vimeo.com/76979871";
      expect(getEmbedUrl(url)).toBe("https://player.vimeo.com/video/76979871");
    });

    it("should parse Google Drive video preview URLs", () => {
      const url = "https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs/view";
      expect(getEmbedUrl(url)).toBe("https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs/preview");
    });

    it("should return null for invalid or unsupported URLs", () => {
      expect(getEmbedUrl("https://example.com/video.mp4")).toBeNull();
      expect(getEmbedUrl("not-a-valid-url")).toBeNull();
    });
  });

  describe("formatTime (YouTube-style time formatter)", () => {
    it("should format zero seconds as 00:00", () => {
      expect(formatTime(0)).toBe("00:00");
    });

    it("should format seconds under one minute", () => {
      expect(formatTime(9)).toBe("00:09");
      expect(formatTime(45)).toBe("00:45");
    });

    it("should format minutes and seconds", () => {
      expect(formatTime(65)).toBe("01:05");
      expect(formatTime(145)).toBe("02:25");
      expect(formatTime(600)).toBe("10:00");
    });

    it("should format timestamps over one hour with H:MM:SS", () => {
      expect(formatTime(3665)).toBe("1:01:05");
      expect(formatTime(7200)).toBe("2:00:00");
    });

    it("should handle invalid, NaN, or negative values gracefully", () => {
      expect(formatTime(NaN)).toBe("00:00");
      expect(formatTime(-15)).toBe("00:00");
    });
  });
});
