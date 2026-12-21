"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Film, Trophy, Shield, User } from "lucide-react";

type IconKey = "movies" | "wrestling" | "admin" | "profile";

const ICONS: Record<IconKey, React.ElementType> = {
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
  // (e.g. /movies/title/...) still highlight their tab.
  const active = pathname === href || pathname.startsWith(href + "/");
  const Icon = ICONS[icon];

  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={`flex flex-col items-center justify-center gap-0.5 transition-colors ${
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
