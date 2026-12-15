/**
 * MOCK home page content for the demo: sample news, sample venues with map pins, and live-stream links
 * on mock fixtures. Everything is flagged isMock, so the admin dashboard switch hides it from the home page.
 * Idempotent: sample news/venues are replaced on each run; stream links/dates are only added where missing.
 * Run: npm run db:mock-home
 */
import "dotenv/config";
import { prisma } from "@/lib/prisma";

type Bi = { th: string; en: string };
type SampleNews = { category: "press" | "highlight" | "announcement"; date: Bi; readMinutes: number; image: string; title: Bi; lead: Bi; body: Bi[] };

const SAMPLE_NEWS: SampleNews[] = [
  {
    category: "press", date: { th: "12 มกราคม 2570", en: "12 January 2027" }, readMinutes: 4, image: "/assets/games/venues/venue-rmu-main-stadium.jpg",
    title: { th: "มรภ.มหาสารคาม พร้อมเต็มร้อย! เปิดโฉมสนามกีฬากลางและระบบรายงานผลสดดิจิทัลรับทัพนักกีฬา 11 สถาบัน", en: "RMU Ready at 100%: Refurbished Central Stadium & Real-Time Digital Hub Welcome 11 Rajabhat Delegations" },
    lead: { th: "มหาวิทยาลัยราชภัฏมหาสารคามตรวจรับความพร้อม 15 สนามแข่งขัน ลู่วิ่งมาตรฐานใหม่ และศูนย์รายงานคะแนนสดเรียลไทม์ รองรับนักกีฬากว่า 4,500 คน", en: "Rajabhat Maha Sarakham University certifies all 15 competition venues, refurbished 8-lane track, and courtside live scoring hub ahead of welcoming 4,500+ student athletes." },
    body: [
      { th: "คณะกรรมการอำนวยการจัดการแข่งขันกีฬานักศึกษามหาวิทยาลัยราชภัฏ กลุ่มภาคตะวันออกเฉียงเหนือ ครั้งที่ 47 ประจำปี 2570 ณ มหาวิทยาลัยราชภัฏมหาสารคาม ประกาศความพร้อมสมบูรณ์แบบทั้งด้านสนามแข่งขัน ที่พักนักกีฬา ระบบขนส่งพลังงานสะอาดภายในวิทยาเขต และแพลตฟอร์มรายงานผลการแข่งขันแบบเรียลไทม์", en: "The Organizing Committee of the 47th Rajabhat University Northeastern Region Student Games 2027 at Rajabhat Maha Sarakham University has confirmed full operational readiness across all 15 competition facilities, athlete residences, electric campus shuttles, and the official real-time scoreboard platform." },
      { th: 'ภายใต้แนวคิด "Isan Spirit, Beyond Boundaries" การแข่งขันในปีนี้ยกระดับมาตรฐานสนามกีฬากลาง โรงยิมเนเซียม สระว่ายน้ำ 50 เมตร และสนามแข่งขันอีสปอร์ต เพื่อให้นักศึกษาทั้ง 11 มหาวิทยาลัยราชภัฏภาคอีสานได้แสดงศักยภาพอย่างเต็มที่', en: 'Guided by the theme "Isan Spirit, Beyond Boundaries", this edition upgrades the Central Stadium, Indoor Arena, 50m Aquatics Center, and dedicated Esports Auditorium so student athletes from all 11 Northeastern Rajabhat Universities can compete at peak standards.' },
    ],
  },
  {
    category: "highlight", date: { th: "21 มกราคม 2570", en: "21 January 2027" }, readMinutes: 3, image: "/assets/games/venues/sport-sepak-takraw-action.jpg",
    title: { th: "เจ้าภาพ มรภ.มหาสารคาม เฉือน มรภ.บุรีรัมย์ สุดมันส์ ทะยานนำตารางเหรียญรวมเซปักตะกร้อ", en: "Hosts RMU Edge Buriram in Thrilling Sepak Takraw Duel to Lead Medal Standings" },
    lead: { th: "เกมรอบชิงชนะเลิศเซปักตะกร้อทีมเดี่ยวชายดุเดือดถึงเซตตัดสิน ท่ามกลางเสียงเชียร์เต็มความจุโรงยิมเนเซียมกลาง มรภ.มหาสารคาม", en: "An electric three-set showdown packed the RMU Indoor Arena as the host regu squad delivered decisive overhead spikes in the final frame." },
    body: [{ th: "การแข่งขันเซปักตะกร้อทีมเดี่ยวชายคู่เอกระหว่าง มรภ.มหาสารคาม และ มรภ.บุรีรัมย์ เต็มไปด้วยความเข้มข้นและน้ำใจนักกีฬา แฟนกีฬาชาวมหาสารคามและกองเชียร์ทีมเยือนร่วมส่งเสียงเชียร์อย่างคึกคักตลอดทั้งสามเซต", en: "The men's regu Sepak Takraw marquee fixture between RMU and BRU showcased exceptional athleticism and sportsmanship in front of a capacity crowd of home and visiting students." }],
  },
  {
    category: "announcement", date: { th: "19 มกราคม 2570", en: "19 January 2027" }, readMinutes: 2, image: "/assets/games/venues/venue-rmu-indoor-gymnasium.jpg",
    title: { th: "ประกาศคณะกรรมการเทคนิค: แนวทางบริการรถรับ-ส่งนักกีฬาและจุดจอดรถสำหรับผู้เข้าชมรอบวิทยาเขต", en: "Committee Bulletin: Official Athlete Shuttle Timetable & Spectator Parking Zones" },
    lead: { th: "เปิดให้บริการรถรางไฟฟ้าสายสีเขียวและสายสีทอง เชื่อมต่อ 6 โซนสนามแข่งขันหลัก ทุก 10 นาที ตั้งแต่เวลา 07:00 – 20:30 น. ฟรีตลอดการแข่งขัน", en: "Complimentary Emerald and Gold electric campus shuttles connect all 6 primary venue zones every 10 minutes from 07:00 to 20:30 daily." },
    body: [{ th: "เพื่อความสะดวกและความปลอดภัยของนักกีฬา ผู้ฝึกสอน และประชาชนชาวจังหวัดมหาสารคาม คณะกรรมการฝ่ายยานพาหนะได้จัดเส้นทางเดินรถรางไฟฟ้าเชื่อมระหว่างสนามกีฬากลาง โรงยิมเนเซียม สระว่ายน้ำ และหอประชุม 80 พรรษา โดยสามารถตรวจสอบจุดขึ้นรถได้จากแผนที่สนามแข่งขันบนเว็บไซต์นี้", en: "To ensure effortless transit for athletes, coaches, and spectators, the Transport Subcommittee operates continuous electric shuttles linking the Central Stadium, Indoor Arena, Aquatics Center, and 80th Anniversary Auditorium." }],
  },
  {
    category: "highlight", date: { th: "20 มกราคม 2570", en: "20 January 2027" }, readMinutes: 3, image: "/assets/games/venues/venue-rmu-esports-arena.jpg",
    title: { th: "ศึกอีสปอร์ต RoV & Valorant รอบน็อกเอาต์เดือด หอประชุม 80 พรรษาคึกคักทะลุ 1,500 ที่นั่ง", en: "Collegiate Esports Knockout Rounds Pack 80th Anniversary Auditorium with 1,500+ Fans" },
    lead: { th: "นักกีฬาอีสปอร์ตจาก 11 ราชภัฏอีสานประชันฝีมือบนเวทีถ่ายทอดสดระดับมืออาชีพ พร้อมจอวิเคราะห์สถิติเกมแบบเรียลไทม์", en: "Student esports rosters from across Northeastern Thailand clashed on RMU's tournament stage with real-time draft analytics and live broadcast feeds." },
    body: [{ th: "กีฬาอีสปอร์ตกลายเป็นหนึ่งในไฮไลท์สำคัญของการแข่งขันครั้งที่ 47 ด้วยมาตรฐานการจัดเวทีแสงสีเสียงและระบบเครือข่ายไฟเบอร์ออปติกความหน่วงต่ำ ณ หอประชุมเฉลิมพระเกียรติ 80 พรรษา", en: "Esports has emerged as a flagship crowd favorite of the 47th Games, powered by dedicated low-latency fiber infrastructure and broadcast-grade production inside the 80th Anniversary Auditorium." }],
  },
  {
    category: "announcement", date: { th: "18 มกราคม 2570", en: "18 January 2027" }, readMinutes: 2, image: "/assets/games/mascots/mascot-pair-transparent.png",
    title: { th: 'เปิดตัวมาสคอตประจำการแข่งขัน "อ้ายจาน" และ "น้องทองกวาว" สัญลักษณ์แห่งมิตรภาพและอัตลักษณ์ชาวมหาสารคาม', en: 'Meet Official Mascots "Ai Jan" & "Nong Thongkwao": Celebrating Isan Warmth & Friendship' },
    lead: { th: "คู่มาสคอตแสนอบอุ่นในชุดผ้าขาวม้าพื้นถิ่นอีสานและดอกทองกวาว พร้อมรอยยิ้มและการไหว้ต้อนรับทัพนักศึกษาทั้ง 11 มหาวิทยาลัยราชภัฏภาคอีสาน", en: "Dressed in traditional Isan pha khao ma textiles and vibrant Thongkwao blossoms, the pair warmly greets delegations from all 11 Northeastern Rajabhat Universities." },
    body: [
      { th: '"อ้ายจาน" และ "น้องทองกวาว" มาสคอตอย่างเป็นทางการของการแข่งขันกีฬานักศึกษามหาวิทยาลัยราชภัฏ กลุ่มภาคตะวันออกเฉียงเหนือ ครั้งที่ 47 ถ่ายทอดอัตลักษณ์ของชาวมหาสารคามผ่าน 2 บทบาทสำคัญที่ผสานกันอย่างลงตัว', en: '"Ai Jan" and "Nong Thongkwao" serve as the official mascots of the 47th Northeastern Rajabhat Games, pairing Maha Sarakham cultural heritage with two complementary ambassador roles.' },
      { th: "อ้ายจาน เป็นตัวแทนของพลัง ความมุ่งมั่น จิตวิญญาณนักกีฬา และความเป็นผู้นำในสนามแข่งขัน ส่วนน้องทองกวาว เป็นตัวแทนของมิตรภาพ การบริการ การต้อนรับ และความอบอุ่นแบบเจ้าภาพ มรภ.มหาสารคาม", en: "Ai Jan embodies athletic energy, determination, sportsmanship, and leadership on the field, while Nong Thongkwao represents friendship, hospitality, warm welcome, and visitor care across RMU." },
    ],
  },
];

const VENUES = [
  { name: "อาคารพลศึกษา มรม.", description: "โรงยิมในร่ม 3 คอร์ต สำหรับแบดมินตัน เทเบิลเทนนิส และวอลเลย์บอล", lat: 16.19842, lng: 103.28617, sports: ["SP003", "SP005", "SP009"] },
  { name: "สนามเทนนิส มรม.", description: "คอร์ตฮาร์ด 4 คอร์ต พร้อมไฟส่องสว่าง", lat: 16.19705, lng: 103.28755, sports: ["SP008"] },
  { name: "สนามเซปักตะกร้อ มรม.", description: "อาคารตะกร้อในร่ม 2 สนาม", lat: 16.19911, lng: 103.28802, sports: ["SP006"] },
  { name: "สนามฟุตซอล มรม.", description: "สนามฟุตซอลในร่มมาตรฐาน ใช้แข่งฟุตซอลและแชร์บอล", lat: 16.19648, lng: 103.28531, sports: ["SP007", "SP018"] },
  { name: "ลานเปตอง มรม.", description: "ลานเปตอง 8 ลาน ข้างอาคารเรียนรวม", lat: 16.19583, lng: 103.28694, sports: ["SP010"] },
  { name: "หอประชุมเฉลิมพระเกียรติ 80 พรรษา", description: "เวทีอีสปอร์ต หมากกระดาน และการประกวดบนเวที", lat: 16.19779, lng: 103.28911, sports: ["SP011", "SP012", "SP013", "SP019"] },
];

// Sample links (a search page and a live page), so the buttons open something harmless.
const STREAMS = ["https://www.youtube.com/results?search_query=%E0%B8%81%E0%B8%B5%E0%B8%AC%E0%B8%B2%E0%B8%A3%E0%B8%B2%E0%B8%8A%E0%B8%A0%E0%B8%B1%E0%B8%8F+%E0%B8%96%E0%B9%88%E0%B8%B2%E0%B8%A2%E0%B8%97%E0%B8%AD%E0%B8%94%E0%B8%AA%E0%B8%94", "https://www.facebook.com/watch/live/"];

// Sample news dated over the last few days, so real news an admin adds today lists first.
const DAYS_AGO = [5, 1, 3, 2, 4];

async function main() {
  console.log("[MockHome][main] START");

  // 1. sample news
  const removedNews = await prisma.news.deleteMany({ where: { isMock: true, imageKey: null } });
  await prisma.news.createMany({
    data: SAMPLE_NEWS.map((n, i) => ({
      category: n.category.toUpperCase() as "PRESS" | "HIGHLIGHT" | "ANNOUNCEMENT",
      titleTh: n.title.th, titleEn: n.title.en, leadTh: n.lead.th, leadEn: n.lead.en,
      bodyTh: n.body.map((p) => p.th).join("\n\n"), bodyEn: n.body.map((p) => p.en).join("\n\n"),
      publishedAt: new Date(Date.now() - DAYS_AGO[i] * 86_400_000), isMock: true,
    })),
  });
  console.log("[MockHome][main] news", { removed: removedNews.count, created: SAMPLE_NEWS.length });

  // 2. sample venues with map pins
  const sports = new Map((await prisma.sport.findMany({ select: { id: true, code: true } })).map((s) => [s.code, s.id]));
  const removedVenues = await prisma.venue.deleteMany({ where: { isMock: true } });
  for (const v of VENUES) {
    await prisma.venue.upsert({
      where: { name: v.name },
      update: {},
      create: {
        name: v.name, description: v.description, latitude: v.lat, longitude: v.lng, isMock: true,
        mapUrl: `https://www.google.com/maps?q=${v.lat},${v.lng}`,
        sports: { connect: v.sports.flatMap((c) => (sports.get(c) ? [{ id: sports.get(c)! }] : [])) },
      },
    });
  }
  console.log("[MockHome][main] venues", { removed: removedVenues.count, created: VENUES.length });

  // 3. stream links on mock fixtures: everything live, plus upcoming matches dated the day after the programme
  const mock = { isMock: true, confirmedAt: { not: null } };
  const live = await prisma.match.findMany({ where: { competition: mock, status: "LIVE", streamUrl: null }, select: { id: true } });
  const last = await prisma.match.findFirst({ where: { competition: mock, scheduledAt: { not: null } }, orderBy: { scheduledAt: "desc" }, select: { scheduledAt: true } });
  const upcoming = await prisma.match.findMany({ where: { competition: mock, status: "SCHEDULED", isBye: false, streamUrl: null }, orderBy: { matchNo: "asc" }, select: { id: true, scheduledAt: true } });
  const base = last?.scheduledAt ? new Date(last.scheduledAt.getTime() + 86_400_000) : new Date();
  base.setUTCHours(2, 0, 0, 0); // 09:00 Bangkok
  let n = 0;
  for (const m of [...live, ...upcoming]) {
    const at = "scheduledAt" in m && !m.scheduledAt ? new Date(base.getTime() + (n % 8) * 3_600_000) : undefined;
    await prisma.match.update({ where: { id: m.id }, data: { streamUrl: STREAMS[n % STREAMS.length], ...(at ? { scheduledAt: at } : {}) } });
    n++;
  }
  console.log("[MockHome][main] streams", { live: live.length, upcoming: upcoming.length });
  console.log("[MockHome][main] END");
}

main()
  .catch((error) => {
    console.error("[MockHome][main] ERROR", { error });
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
