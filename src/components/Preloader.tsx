import { useEffect, useState } from "react";

const BOOTED_KEY = "ott_app_booted";

export const Preloader = () => {
  const alreadyBooted =
    typeof window !== "undefined" &&
    (sessionStorage.getItem(BOOTED_KEY) === "1" || !!localStorage.getItem("ott_sec_v1:auth_cache"));

  const [loading, setLoading] = useState(!alreadyBooted);
  const [isVisible, setIsVisible] = useState(!alreadyBooted);

  useEffect(() => {
    if (alreadyBooted) return;

    sessionStorage.setItem(BOOTED_KEY, "1");
    const timer = setTimeout(() => {
      setLoading(false);
      const hideTimer = setTimeout(() => setIsVisible(false), 300);
      return () => clearTimeout(hideTimer);
    }, 350);

    return () => clearTimeout(timer);
  }, [alreadyBooted]);

  if (!isVisible) return null;

  return (
    <div
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-background transition-all duration-300 ease-in-out ${
        loading ? "opacity-100" : "opacity-0 pointer-events-none scale-105"
      }`}
    >
      <div className="relative flex flex-col items-center">
        <div className="absolute -z-10 h-36 w-36 animate-[ping_3s_infinite] rounded-full bg-[#006837]/20 blur-2xl" />
        <div className="absolute -z-10 h-52 w-52 animate-[pulse_4s_infinite] rounded-full bg-[#F37021]/15 blur-3xl" />

        <div className="mb-6 flex h-24 w-24 items-center justify-center rounded-2xl bg-white shadow-2xl ring-2 ring-primary/30 overflow-hidden">
          <img
            src="/logo.jpeg"
            alt="Option Tamil Trader Logo"
            className="h-full w-full object-cover rounded-2xl"
          />
        </div>

        <h1 className="text-4xl font-bold font-serif tracking-tight text-foreground text-center">
          Option Tamil Trader
        </h1>

        <p className="mt-4 text-xs font-bold uppercase tracking-[0.3em] text-muted-foreground">
          Starting your journey
        </p>
      </div>
    </div>
  );
};
