import { describe, it, expect } from "vitest";

// Pricing & coupon discount calculation helper (CheckoutModal logic)
export const calculateFinalPrice = ({
  coursePrice,
  discountPercent = 0,
  additionalFee = 0,
}: {
  coursePrice: number;
  discountPercent?: number;
  additionalFee?: number;
}) => {
  const discountAmount = Math.round((coursePrice * discountPercent) / 100);
  const discountedSubtotal = Math.max(0, coursePrice - discountAmount);
  const total = discountedSubtotal + additionalFee;
  return {
    subtotal: coursePrice,
    discountAmount,
    discountedSubtotal,
    additionalFee,
    total,
    amountInPaise: Math.round(total * 100),
  };
};

describe("Manual Course Access & Pricing Calculations", () => {
  describe("calculateFinalPrice", () => {
    it("should calculate standard course price without coupon or extra fees", () => {
      const result = calculateFinalPrice({ coursePrice: 1999 });
      expect(result.subtotal).toBe(1999);
      expect(result.discountAmount).toBe(0);
      expect(result.total).toBe(1999);
      expect(result.amountInPaise).toBe(199900);
    });

    it("should apply percentage coupon discount correctly", () => {
      const result = calculateFinalPrice({ coursePrice: 2000, discountPercent: 20 });
      expect(result.discountAmount).toBe(400);
      expect(result.discountedSubtotal).toBe(1600);
      expect(result.total).toBe(1600);
      expect(result.amountInPaise).toBe(160000);
    });

    it("should include admin additional fee correctly", () => {
      const result = calculateFinalPrice({ coursePrice: 1000, additionalFee: 50 });
      expect(result.total).toBe(1050);
      expect(result.amountInPaise).toBe(105000);
    });

    it("should handle 100% discount properly", () => {
      const result = calculateFinalPrice({ coursePrice: 2500, discountPercent: 100 });
      expect(result.discountAmount).toBe(2500);
      expect(result.total).toBe(0);
      expect(result.amountInPaise).toBe(0);
    });
  });

  describe("Manual Course Access Status Resolution", () => {
    it("should auto-approve user status when manual access is granted", () => {
      const initialUser = { id: "user-1", email: "student@test.com", status: "pending" };
      
      const grantAccess = (user: typeof initialUser) => {
        return {
          ...user,
          status: "approved", // User is automatically activated so they can access the app immediately
        };
      };

      const updated = grantAccess(initialUser);
      expect(updated.status).toBe("approved");
    });

    it("should correctly detect if a student is enrolled in a specific course", () => {
      const enrollments = [
        { user_id: "user-1", course_id: "course-101" },
        { user_id: "user-1", course_id: "course-102" },
      ];

      const isEnrolled = (userId: string, courseId: string) => {
        return enrollments.some((e) => e.user_id === userId && e.course_id === courseId);
      };

      expect(isEnrolled("user-1", "course-101")).toBe(true);
      expect(isEnrolled("user-1", "course-102")).toBe(true);
      expect(isEnrolled("user-1", "course-999")).toBe(false);
    });
  });
});

