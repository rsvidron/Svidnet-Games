"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Film, Trophy, Shield, User, LayoutDashboard } from "lucide-react";

type IconKey = "home" | "movies" | "wrestling" | "admin" | "profile";

const ICONS: Record<IconKey, React.ElementType> = {
  home: LayoutDashboard,
  movies: Film,
  wrestling: Trophy,
  admin: Shield,
  profile: User,
};

export default function BottomNavLink({
  href,
  label,
  icon,
}: {
  href: string;
  label: string;
  icon: IconKey;
}) {
  const pathname = usePathname() || "";
  // Active when the URL is this route or anywhere under it, so deep pages
  // (e.g. /movies/title/...) still highlight their tab. The home tab
  // (href "/dashboard") shouldn't light up for /movies etc., which it
  // wouldn't under the prefix rule — but we also want it active on the
  // bare "/" redirect landing while that's in flight.
  const active =
    pathname === href ||
    pathname.startsWith(href + "/") ||
    (href === "/dashboard" && pathname === "/");
  const Icon = ICONS[icon];

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`relative flex flex-col items-center justify-center gap-0.5 transition-colors touch-manipulation select-none ${
        active
          ? "text-accent"
          : "text-fg-muted hover:text-fg active:text-accent"
      }`}
    >
      <Icon className="w-5 h-5" strokeWidth={active ? 2.5 : 2} />
      <span className="text-[10px] font-medium leading-none">{label}</span>
    </Link>
  );
}
