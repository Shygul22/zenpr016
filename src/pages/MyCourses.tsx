import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { CourseCard } from "@/components/CourseCard";
import { BookOpen } from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";

const MyCourses = () => {
  const { user } = useAuth();

  const { data: enrolledCourses, isLoading, isError, refetch } = useQuery({
    queryKey: ["my-courses", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data: enrollments, error } = await supabase
        .from("enrollments")
        .select("course_id, courses (*)")
        .eq("user_id", user!.id);
      if (error) throw error;
      return (enrollments || [])
        .map((e) => e.courses)
        .filter((c): c is NonNullable<typeof c> => Boolean(c));
    },
  });

  const { data: lessonsMeta } = useQuery({
    queryKey: ["lessons-meta"],
    queryFn: async () => {
      const { data, error } = await supabase.from("lessons").select("id, course_id");
      if (error) throw error;
      return data;
    },
  });

  const lessonCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    lessonsMeta?.forEach((l) => {
      counts[l.course_id] = (counts[l.course_id] || 0) + 1;
    });
    return counts;
  }, [lessonsMeta]);

  const { data: completedLessons } = useQuery({
    queryKey: ["completed-lessons", user?.id],
    enabled: !!user,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lesson_progress")
        .select("lesson_id")
        .eq("user_id", user!.id)
        .eq("completed", true);
      if (error) throw error;
      return data.map((p) => p.lesson_id);
    },
  });

  const progressMap = useMemo(() => {
    if (!enrolledCourses?.length || !lessonsMeta?.length || !completedLessons) return undefined;
    const enrolledSet = new Set(enrolledCourses.map((c) => c.id));
    const completedSet = new Set(completedLessons);
    const courseProgress: Record<string, { completed: number; total: number }> = {};

    lessonsMeta.forEach((l) => {
      if (!enrolledSet.has(l.course_id)) return;
      if (!courseProgress[l.course_id]) courseProgress[l.course_id] = { completed: 0, total: 0 };
      courseProgress[l.course_id].total++;
      if (completedSet.has(l.id)) courseProgress[l.course_id].completed++;
    });

    const result: Record<string, number> = {};
    Object.entries(courseProgress).forEach(([cid, { completed, total }]) => {
      result[cid] = total > 0 ? (completed / total) * 100 : 0;
    });
    return result;
  }, [enrolledCourses, lessonsMeta, completedLessons]);

  return (
    <div className="min-h-screen pb-20 md:pb-0">
      <main className="container py-10">
        <h1 className="text-3xl font-bold font-serif tracking-tight mb-8">My Courses</h1>

        {isLoading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2].map((i) => (
              <div key={i} className="aspect-[4/3] animate-pulse rounded-lg bg-muted" />
            ))}
          </div>
        ) : isError ? (
          <div className="flex flex-col items-center justify-center py-20 text-center space-y-3">
            <h2 className="text-xl font-semibold">Unable to load your courses</h2>
            <p className="text-sm text-muted-foreground">Please check your connection and try again.</p>
            <Button onClick={() => refetch()}>Retry</Button>
          </div>
        ) : !enrolledCourses?.length ? (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <BookOpen className="h-16 w-16 text-muted-foreground/30 mb-4" />
            <h2 className="text-xl font-semibold mb-1">No courses yet</h2>
            <p className="text-muted-foreground mb-4">Enroll in a course to start learning</p>
            <Link to="/">
              <Button>Browse Courses</Button>
            </Link>
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {enrolledCourses.map((course) => (
              <CourseCard
                key={course.id}
                id={course.id}
                title={course.title}
                description={course.description}
                thumbnail_url={course.thumbnail_url}
                lessonCount={lessonCounts?.[course.id] || 0}
                progress={progressMap?.[course.id] ?? 0}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default MyCourses;
