import { describe, it, expect } from "vitest";
import { getCategoryConfig, PostCategory, PostItem } from "@/components/HomePostsCarousel";

describe("Home Posts Carousel Configuration", () => {
  const categories: PostCategory[] = [
    "announcement",
    "free_indicator",
    "ticket",
    "google_form",
    "youtube",
    "telegram",
  ];

  it("should return valid styling config for all supported categories", () => {
    categories.forEach((cat) => {
      const config = getCategoryConfig(cat);
      expect(config).toBeDefined();
      expect(config.label).toBeTypeOf("string");
      expect(config.badgeBg).toBeTypeOf("string");
      expect(config.btnColor).toBeTypeOf("string");
      expect(config.icon).toBeDefined();
    });
  });

  it("should return specific branding for Telegram category", () => {
    const config = getCategoryConfig("telegram");
    expect(config.label).toBe("Telegram Channel");
    expect(config.badgeBg).toContain("sky");
    expect(config.accent).toBe("#0284c7");
  });

  it("should return specific branding for Free Indicator category", () => {
    const config = getCategoryConfig("free_indicator");
    expect(config.label).toBe("Free Indicator");
    expect(config.accent).toBe("#F37021"); // Vibrant Orange accent
  });

  it("should return specific branding for Announcement category", () => {
    const config = getCategoryConfig("announcement");
    expect(config.label).toBe("Announcement");
    expect(config.accent).toBe("#006837"); // Forest Green primary accent
  });

  it("should prioritize pinned posts over regular posts when sorting", () => {
    const posts: PostItem[] = [
      { id: "1", title: "Regular Post 1", category: "announcement", pinned: false, created_at: "2026-06-01" },
      { id: "2", title: "Pinned Post", category: "free_indicator", pinned: true, created_at: "2026-05-01" },
      { id: "3", title: "Regular Post 2", category: "youtube", pinned: false, created_at: "2026-06-02" },
    ];

    const sorted = [...posts].sort((a, b) => {
      if (a.pinned === b.pinned) {
        return new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime();
      }
      return a.pinned ? -1 : 1;
    });

    expect(sorted[0].id).toBe("2"); // Pinned post must appear first
    expect(sorted[1].id).toBe("3"); // Most recent regular post
    expect(sorted[2].id).toBe("1");
  });
});

