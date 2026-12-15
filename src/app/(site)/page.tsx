import { getHomeData } from "@/services/home.service";
import { getHomeShowMock } from "@/lib/settings";
import { SiteHeader, SkipLink } from "@/features/home/SiteHeader";
import { Hero } from "@/features/home/Hero";
import { Hub } from "@/features/home/Hub";
import { ScheduleSection } from "@/features/home/ScheduleSection";
import { BroadcastSection } from "@/features/home/BroadcastSection";
import { MedalsSection } from "@/features/home/MedalsSection";
import { SportsSection } from "@/features/home/SportsSection";
import { VenuesSection } from "@/features/home/VenuesSection";
import { NewsSection } from "@/features/home/NewsSection";
import { MediaSection } from "@/features/home/MediaSection";
import { UniversitiesPartners } from "@/features/home/UniversitiesPartners";
import { ContactSection } from "@/features/home/ContactSection";
import { SiteFooter } from "@/features/home/SiteFooter";
import { OpeningCountdown } from "@/features/home/OpeningCountdown";
import { LocaleProvider } from "@/features/home/i18n";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const mock = await getHomeShowMock();
  const data = await getHomeData(mock);
  const sportOptions = data.sports.map((s) => ({ id: s.id, name: s.name, nameEn: s.nameEn }));
  return (
    <LocaleProvider mock={mock}>
      <div className="public-shell min-h-screen bg-background text-foreground">
        <SkipLink />
        <SiteHeader />
        <main id="main-content" tabIndex={-1}>
          <div className="games-home">
            <Hero />
            <Hub stats={data.stats} hasNews={data.news.length > 0} />
            <ScheduleSection day={data.day} rows={data.schedule} sports={sportOptions} universities={data.universities} />
            <BroadcastSection rows={data.broadcasts} />
            <MedalsSection universities={data.universities} medals={data.medals} sports={sportOptions} />
            <SportsSection sports={data.sports} />
            <VenuesSection venues={data.venues} />
            <NewsSection news={data.news} />
            {/* Gallery, contact details and the opening countdown are sample content: shown only with mock data. */}
            {mock && <MediaSection />}
            <UniversitiesPartners universities={data.universities} />
            {mock && <ContactSection />}
          </div>
        </main>
        <SiteFooter />
        {mock && <OpeningCountdown />}
      </div>
    </LocaleProvider>
  );
}
