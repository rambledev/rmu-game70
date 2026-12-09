import type { NavGroup } from "@/components/layout/AppShell";

/** What athletes and team managers follow, like the public: live scores, streams, medal table. */
export const FOLLOW_NAV: NavGroup = {
  title: "ติดตามการแข่งขัน",
  separated: true,
  items: [
    { href: "/live", label: "ผลการแข่งขันสด (Livescore)", icon: "live" },
    { href: "/live/streams", label: "ถ่ายทอดสด (Livestream)", icon: "streams" },
    { href: "/live/medals", label: "สรุปเหรียญรางวัล", icon: "medals" },
  ],
};
