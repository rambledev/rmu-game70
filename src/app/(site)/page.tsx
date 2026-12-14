import { getHomeData } from "@/services/home.service";
import { todayInBangkok } from "@/services/live.service";
import { SiteHeader, SkipLink } from "@/features/home/SiteHeader";
import { Hero } from "@/features/home/Hero";
import { Hub } from "@/features/home/Hub";
import { ScheduleSection } from "@/features/home/ScheduleSection";
import { BroadcastSection } from "@/features/home/BroadcastSection";
import { MedalsSection } from "@/features/home/MedalsSection";
import { SportsSection } from "@/features/home/SportsSection";
import { VenuesSection } from "@/features/home/VenuesSection";
import { TimelineSection } from "@/features/home/TimelineSection";
import { NewsSection } from "@/features/home/NewsSection";
import { MediaSection } from "@/features/home/MediaSection";
import { UniversitiesPartners } from "@/features/home/UniversitiesPartners";
import { ContactSection } from "@/features/home/ContactSection";
import { SiteFooter } from "@/features/home/SiteFooter";
import { OpeningCountdown } from "@/features/home/OpeningCountdown";
import { LocaleProvider } from "@/features/home/i18n";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const data = await getHomeData();
  const sportOptions = data.sports.map((s) => ({ id: s.id, name: s.name, nameEn: s.nameEn }));
  return (
    <LocaleProvider>
      <div className="public-shell min-h-screen bg-background text-foreground">
        <SkipLink />
        <SiteHeader />
        <main id="main-content" tabIndex={-1}>
          <div className="games-home">
            <Hero />
            <Hub stats={data.stats} />
            <ScheduleSection day={data.day} rows={data.schedule} sports={sportOptions} universities={data.universities} />
            <BroadcastSection rows={data.broadcasts} />
            <MedalsSection universities={data.universities} medals={data.medals} sports={sportOptions} />
            <SportsSection sports={data.sports} />
            <VenuesSection venues={data.venues} />
            <TimelineSection today={todayInBangkok()} />
            <NewsSection />
            <MediaSection />
            <UniversitiesPartners universities={data.universities} />
            <ContactSection />
          </div>
        </main>
        <SiteFooter />
        <OpeningCountdown />
      </div>
    </LocaleProvider>
  );
}
