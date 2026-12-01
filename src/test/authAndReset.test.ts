import { describe, it, expect } from "vitest";

// Logic matching ForgotPassword.tsx phone normalization
export const normalizePhone = (p?: string | null): string => {
  if (!p) return "";
  const digits = p.replace(/\D/g, "");
  return digits.length >= 10 ? digits.slice(-10) : digits;
};

export const validatePasswordReset = (
  newPassword: string,
  confirmPassword: string
): { valid: boolean; error?: string } => {
  if (newPassword.length < 6) {
    return { valid: false, error: "Password must be at least 6 characters long." };
  }
  if (newPassword !== confirmPassword) {
    return { valid: false, error: "New passwords do not match. Please re-enter." };
  }
  return { valid: true };
};

describe("Authentication & Password Reset Logic", () => {
  describe("normalizePhone", () => {
    it("should extract last 10 digits from plain 10-digit number", () => {
      expect(normalizePhone("9876543210")).toBe("9876543210");
    });

    it("should strip country code +91 and spaces", () => {
      expect(normalizePhone("+91 98765 43210")).toBe("9876543210");
      expect(normalizePhone("+919876543210")).toBe("9876543210");
    });

    it("should strip leading 0 for landline/STD format", () => {
      expect(normalizePhone("09876543210")).toBe("9876543210");
    });

    it("should strip hyphens, parentheses, and special characters", () => {
      expect(normalizePhone("(+91) 98765-43210")).toBe("9876543210");
      expect(normalizePhone("9876-543-210")).toBe("9876543210");
    });

    it("should successfully match user input with database record across different formats", () => {
      const dbPhone = "+91 98765 43210";
      const userInput1 = "9876543210";
      const userInput2 = "09876543210";
      const userInput3 = "+919876543210";
      const mismatch = "9876512345";

      expect(normalizePhone(userInput1)).toBe(normalizePhone(dbPhone));
      expect(normalizePhone(userInput2)).toBe(normalizePhone(dbPhone));
      expect(normalizePhone(userInput3)).toBe(normalizePhone(dbPhone));
      expect(normalizePhone(mismatch)).not.toBe(normalizePhone(dbPhone));
    });

    it("should handle null or empty values gracefully", () => {
      expect(normalizePhone(null)).toBe("");
      expect(normalizePhone(undefined)).toBe("");
      expect(normalizePhone("")).toBe("");
    });
  });

  describe("validatePasswordReset", () => {
    it("should validate matching passwords with 6 or more characters", () => {
      const result = validatePasswordReset("Secure@123", "Secure@123");
      expect(result.valid).toBe(true);
      expect(result.error).toBeUndefined();
    });

    it("should reject passwords shorter than 6 characters", () => {
      const result = validatePasswordReset("12345", "12345");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("at least 6 characters");
    });

    it("should reject non-matching confirmation passwords", () => {
      const result = validatePasswordReset("Password123", "Password456");
      expect(result.valid).toBe(false);
      expect(result.error).toContain("do not match");
    });
  });
});

