/**
 * Static content of the public home page (texts, images and colours from the original site design).
 * Live data (fixtures, medals, sports, venues, universities) comes from the database instead.
 * shortcut: news / gallery / timeline / contact are hard-coded; move them to the database when staff need to edit them.
 */
import type { Bi } from "./i18n";

/** Show the "ข้อมูลสมมติ" (demo data) banner and badges. Set to false once the content is real. */
export const DEMO_NOTICE = true;

export const EVENT = {
  brand: "Rajabhat Games 47",
  brandSub: "RMU 2027",
  title: { th: "กีฬานักศึกษามหาวิทยาลัยราชภัฏ กลุ่มภาคตะวันออกเฉียงเหนือ", en: "47th Northeastern Rajabhat University" },
  edition: { th: "ครั้งที่ 47", en: "Student Games" },
  dates: { th: "18–27 มกราคม 2570", en: "18–27 January 2027" },
  host: { th: "มหาวิทยาลัยราชภัฏมหาสารคาม", en: "Rajabhat Maha Sarakham University" },
  /** Opening ceremony, used by the countdown. */
  openingAt: "2027-01-18T17:00:00+07:00",
  openingLabel: { th: "18 มกราคม 2570 · 17:00 น.", en: "18 Jan 2027 · 17:00 ICT" },
  openingVenue: { th: "สนามกีฬากลาง มรภ.มหาสารคาม", en: "RMU Central Stadium" },
};

/** Identity of each university (English code, colours, website), keyed by the Thai name in the database. */
export const UNIVERSITY_IDENTITY: Record<string, { code: string; primary: string; secondary: string; url: string; shortEn: string; provinceEn: string }> = {
  มหาวิทยาลัยราชภัฏมหาสารคาม: { code: "RMU", primary: "#FF0000", secondary: "#00A651", url: "https://www.rmu.ac.th", shortEn: "Mahasarakham", provinceEn: "Maha Sarakham" },
  มหาวิทยาลัยราชภัฏบุรีรัมย์: { code: "BRU", primary: "#6B0080", secondary: "#FFD700", url: "https://www.bru.ac.th", shortEn: "Buriram", provinceEn: "Buriram" },
  มหาวิทยาลัยราชภัฏศรีสะเกษ: { code: "SSKRU", primary: "#FFC107", secondary: "#F59E0B", url: "https://www.sskru.ac.th", shortEn: "Sisaket", provinceEn: "Sisaket" },
  มหาวิทยาลัยราชภัฏสกลนคร: { code: "SNRU", primary: "#EC4899", secondary: "#22C55E", url: "https://www.snru.ac.th", shortEn: "Sakon Nakhon", provinceEn: "Sakon Nakhon" },
  มหาวิทยาลัยราชภัฏอุดรธานี: { code: "UDRU", primary: "#2563EB", secondary: "#60A5FA", url: "https://www.udru.ac.th", shortEn: "Udon Thani", provinceEn: "Udon Thani" },
  มหาวิทยาลัยราชภัฏอุบลราชธานี: { code: "UBRU", primary: "#16A34A", secondary: "#A3A3A3", url: "https://www.ubru.ac.th", shortEn: "Ubon Ratchathani", provinceEn: "Ubon Ratchathani" },
  มหาวิทยาลัยราชภัฏสุรินทร์: { code: "SRRU", primary: "#0F766E", secondary: "#14B8A6", url: "https://www.srru.ac.th", shortEn: "Surin", provinceEn: "Surin" },
  มหาวิทยาลัยราชภัฏนครราชสีมา: { code: "NRRU", primary: "#15803D", secondary: "#FACC15", url: "https://www.nrru.ac.th", shortEn: "Nakhon Ratchasima", provinceEn: "Nakhon Ratchasima" },
  มหาวิทยาลัยราชภัฏชัยภูมิ: { code: "CPRU", primary: "#334155", secondary: "#93C5FD", url: "https://www.cpru.ac.th", shortEn: "Chaiyaphum", provinceEn: "Chaiyaphum" },
  มหาวิทยาลัยราชภัฏเลย: { code: "LRU", primary: "#059669", secondary: "#0EA5E9", url: "https://www.lru.ac.th", shortEn: "Loei", provinceEn: "Loei" },
  มหาวิทยาลัยราชภัฏร้อยเอ็ด: { code: "RERU", primary: "#B45309", secondary: "#F59E0B", url: "https://www.reru.ac.th", shortEn: "Roi Et", provinceEn: "Roi Et" },
};

export type SportGroup = "team" | "racket" | "individual" | "combat" | "digital" | "other";
export const SPORT_GROUPS: { value: SportGroup; label: Bi }[] = [
  { value: "team", label: { th: "กีฬาทีม", en: "Team sports" } },
  { value: "racket", label: { th: "แร็กเก็ต", en: "Racket sports" } },
  { value: "individual", label: { th: "บุคคล", en: "Individual sports" } },
  { value: "combat", label: { th: "ศิลปะการต่อสู้", en: "Combat sports" } },
  { value: "digital", label: { th: "อีสปอร์ต", en: "Esports" } },
  { value: "other", label: { th: "การประกวดและอื่น ๆ", en: "Contests & others" } },
];

/** Thumbnail + group by sport name (first matching keyword wins). */
const SPORT_META: [RegExp, { thumb: string | null; group: SportGroup; cover?: boolean }][] = [
  [/ฟุตซอล/, { thumb: "futsal", group: "team" }],
  [/ชายหาด/, { thumb: null, group: "team" }],
  [/ฟุตบอล|แชร์บอล/, { thumb: "football", group: "team" }],
  [/บาสเกตบอล/, { thumb: "basketball", group: "team" }],
  [/วอลเลย์บอล/, { thumb: "volleyball", group: "team" }],
  [/ตะกร้อ/, { thumb: "sepak-takraw", group: "team" }],
  [/แบดมินตัน/, { thumb: "badminton", group: "racket" }],
  [/เทเบิล/, { thumb: "table-tennis", group: "racket" }],
  [/เทนนิส/, { thumb: "tennis", group: "racket" }],
  [/กรีฑา/, { thumb: "athletics", group: "individual" }],
  [/ว่ายน้ำ/, { thumb: "swimming", group: "individual" }],
  [/เปตอง/, { thumb: "petanque", group: "individual" }],
  [/กอล์ฟ|สนุกเกอร์|หมาก/, { thumb: null, group: "individual" }],
  [/เทควันโด/, { thumb: "taekwondo", group: "combat" }],
  [/มวย/, { thumb: "muay-thai", group: "combat" }],
  [/คาราเต้/, { thumb: "karate", group: "combat" }],
  [/ยูโด/, { thumb: "judo", group: "combat" }],
  [/e-?sports|อีสปอร์ต/i, { thumb: "esports", group: "digital", cover: true }],
];

export function sportMeta(name: string): { thumb: string | null; group: SportGroup; cover: boolean } {
  const hit = SPORT_META.find(([re]) => re.test(name))?.[1];
  return { thumb: hit?.thumb ? `/assets/games/sport-thumbnails/${hit.thumb}.webp` : null, group: hit?.group ?? "other", cover: Boolean(hit?.cover) };
}

/** Stock venue photo by venue name (used when the venue has no uploaded image). */
export function venuePhoto(name: string): string {
  if (/สระ|ว่าย|ทางน้ำ/.test(name)) return "/assets/games/venues/venue-rmu-aquatics-center.jpg";
  if (/e-?sports|หอประชุม|สนุกเกอร์|snooker/i.test(name)) return "/assets/games/venues/venue-rmu-esports-arena.jpg";
  if (/ยิม|อาคาร|ในร่ม/.test(name)) return "/assets/games/venues/venue-rmu-indoor-gymnasium.jpg";
  return "/assets/games/venues/venue-rmu-main-stadium.jpg";
}

export const TIMELINE: { from: string; to: string; label: Bi; title: Bi; detail: Bi; place: Bi }[] = [
  {
    from: "2026-10-01", to: "2026-11-15",
    label: { th: "1 ต.ค. – 15 พ.ย. 2569", en: "1 Oct – 15 Nov 2026" },
    title: { th: "เปิดรับสมัครและส่งรายชื่อนักกีฬา", en: "Athlete & Team Registration Opens" },
    detail: { th: "มหาวิทยาลัยราชภัฏทั้ง 11 แห่ง ส่งรายชื่อนักกีฬา ผู้ฝึกสอน และเจ้าหน้าที่ทีมผ่านระบบลงทะเบียนกลางดิจิทัลพร้อมยืนยันสถานภาพนักศึกษา", en: "All 11 Northeastern Rajabhat Universities submit verified athlete rosters, coaches, and delegation officials through the central registration portal." },
    place: { th: "ระบบลงทะเบียนออนไลน์ RMU", en: "RMU Digital Portal" },
  },
  {
    from: "2026-11-16", to: "2026-11-30",
    label: { th: "16 – 30 พ.ย. 2569", en: "16 – 30 Nov 2026" },
    title: { th: "ปิดรับสมัครและตรวจสอบคุณสมบัติ", en: "Registration Closes & Eligibility Audit" },
    detail: { th: "คณะอนุกรรมการฝ่ายทะเบียนตรวจสอบคุณสมบัติและออกบัตรประจำตัวนักกีฬาดิจิทัล (Smart Accreditation Pass) สำหรับเข้าสนามแข่งขันทุกแห่ง", en: "Eligibility committee audits credentials and issues digital Smart Accreditation Passes required for venue access across Maha Sarakham." },
    place: { th: "กองอำนวยการ มรภ.มหาสารคาม", en: "RMU Accreditation Center" },
  },
  {
    from: "2026-12-18", to: "2026-12-20",
    label: { th: "18 – 20 ธ.ค. 2569", en: "18 – 20 Dec 2026" },
    title: { th: "ประชุมผู้จัดการทีมและจับสลากแบ่งสาย", en: "Team Manager Meeting & Official Draw" },
    detail: { th: "ประชุมชี้แจงกติกาการแข่งขัน 18 ชนิดกีฬา จับสลากแบ่งสายอย่างเป็นทางการ พร้อมถ่ายทอดสดประกาศสายการแข่งขันสู่สาธารณะ", en: "Technical briefing across all 18 sports, official tournament draw ceremony, and live publication of group brackets." },
    place: { th: "หอประชุมเฉลิมพระเกียรติ 80 พรรษา", en: "80th Anniversary Auditorium" },
  },
  {
    from: "2027-01-18", to: "2027-01-18",
    label: { th: "18 ม.ค. 2570", en: "18 Jan 2027" },
    title: { th: "พิธีเปิดการแข่งขันอย่างเป็นทางการ", en: "Official Opening Ceremony" },
    detail: { th: 'ขบวนพาเหรดนักศึกษาทั้ง 11 สถาบัน การแสดงศิลปวัฒนธรรมร่วมสมัย "Isan Spirit, Beyond Boundaries" และพิธีจุดคบเพลิงการแข่งขันครั้งที่ 47', en: 'Parade of 11 Rajabhat delegations, contemporary Isan cultural showcase "Isan Spirit, Beyond Boundaries", and lighting of the 47th Games cauldron.' },
    place: { th: "สนามกีฬากลาง มรภ.มหาสารคาม", en: "RMU Central Stadium" },
  },
  {
    from: "2027-01-18", to: "2027-01-26",
    label: { th: "18 – 26 ม.ค. 2570", en: "18 – 26 Jan 2027" },
    title: { th: "ช่วงการแข่งขันกีฬาทุกประเภท", en: "Main Competition Period" },
    detail: { th: "ชิงชัยกว่า 250 รายการแข่งขัน จาก 18 ชนิดกีฬา ครอบคลุม 15 สนามมาตรฐาน พร้อมรายงานผลคะแนนสดและตารางเหรียญแบบเรียลไทม์", en: "Over 250 medal events across 18 sports and 15 certified venues with live courtside scoring and real-time medal analytics." },
    place: { th: "15 สนามแข่งขัน จ.มหาสารคาม", en: "15 Venues across Maha Sarakham" },
  },
  {
    from: "2027-01-24", to: "2027-01-24",
    label: { th: "24 ม.ค. 2570", en: "24 Jan 2027" },
    title: { th: "งานเลี้ยงต้อนรับและสานสัมพันธ์อีสาน", en: "Isan Cultural & Friendship Night" },
    detail: { th: "ค่ำคืนแห่งมิตรภาพเหนือชัยชนะ แลกเปลี่ยนศิลปวัฒนธรรมพื้นถิ่นอีสาน ดนตรีแคนร่วมสมัย และอาหารท้องถิ่นมหาสารคามสำหรับคณะผู้บริหารและนักกีฬา", en: "An evening celebrating Friendship Beyond Victory with contemporary Khaen music, Isan arts, and regional cuisine for athletes and university leaders." },
    place: { th: "ลานวัฒนธรรม มรภ.มหาสารคาม", en: "RMU Cultural Plaza" },
  },
  {
    from: "2027-01-27", to: "2027-01-27",
    label: { th: "27 ม.ค. 2570", en: "27 Jan 2027" },
    title: { th: "พิธีปิดการแข่งขันและส่งมอบธงเจ้าภาพครั้งที่ 48", en: "Closing Ceremony & 48th Host Flag Handover" },
    detail: { th: "มอบถ้วยรางวัลคะแนนรวมและรางวัลมารยาทยอดเยี่ยม พิธีดับไฟในกระถางคบเพลิง และส่งมอบธงการแข่งขันสู่เจ้าภาพครั้งที่ 48", en: "Overall championship trophy ceremony, Fair Play honors, extinguishing of the flame, and official flag handover to the 48th Games host." },
    place: { th: "สนามกีฬากลาง มรภ.มหาสารคาม", en: "RMU Central Stadium" },
  },
];

export type NewsCategory = "press" | "highlight" | "announcement";
export const NEWS_CATEGORY: Record<NewsCategory, Bi> = {
  press: { th: "ข่าวประชาสัมพันธ์", en: "Press Release" },
  highlight: { th: "ไฮไลท์การแข่งขัน", en: "Match Highlight" },
  announcement: { th: "ประกาศคณะกรรมการ", en: "Committee Notice" },
};
export interface NewsItem { category: NewsCategory; date: Bi; readMinutes: number; title: Bi; image: string; lead: Bi; body: Bi[] }
export const NEWS: NewsItem[] = [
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

export type MediaKind = "atmosphere" | "highlight" | "video";
export const MEDIA_KIND_LABEL: Record<MediaKind, Bi> = {
  atmosphere: { th: "ภาพบรรยากาศ", en: "Photos" },
  highlight: { th: "ไฮไลท์การแข่งขัน", en: "Highlights" },
  video: { th: "วิดีโอ", en: "Videos" },
};
export interface MediaItem { kind: MediaKind; date: Bi; title: Bi; image: string; caption: Bi; credit: string; duration?: string; wide?: boolean }
export const MEDIA: MediaItem[] = [
  { kind: "atmosphere", date: { th: "21 ม.ค. 2570", en: "21 Jan 2027" }, wide: true, image: "/assets/games/venues/venue-rmu-main-stadium.jpg", title: { th: "มุมสูงสนามกีฬากลาง มรภ.มหาสารคาม ยามเย็น", en: "Golden Hour Aerial: RMU Central Stadium" }, caption: { th: "บรรยากาศการแข่งขันฟุตบอลและกรีฑารอบชิงชนะเลิศ ท่ามกลางผู้ชมเต็มอัฒจันทร์ฝั่งมีหลังคา", en: "Championship football and track finals unfolding under golden-hour skies at RMU Central Stadium." }, credit: "RMU Official Media Unit" },
  { kind: "highlight", date: { th: "21 ม.ค. 2570", en: "21 Jan 2027" }, image: "/assets/games/venues/sport-sepak-takraw-action.jpg", title: { th: "จังหวะฟาดลูกหวายกลางอากาศ รอบชิงเซปักตะกร้อ", en: "Mid-Air Acrobatic Spike — Sepak Takraw Final" }, caption: { th: "ช็อตเด็ดจากโรงยิมเนเซียมกลาง การขึ้นฟาดลูกทำแต้มสำคัญในเซตตัดสิน", en: "Decisive overhead spike frozen mid-flight during the thrilling third set in the RMU Indoor Arena." }, credit: "47th Games Photo Desk" },
  { kind: "video", date: { th: "20 ม.ค. 2570", en: "20 Jan 2027" }, duration: "02:45", image: "/assets/games/venues/venue-rmu-indoor-gymnasium.jpg", title: { th: "ไฮไลท์วิดีโอ: สนามในร่มและศึกวอลเลย์บอล-บาสเกตบอล", en: "Highlight Reel: Indoor Arena Volleyball & Basketball" }, caption: { th: "ประมวลภาพความเข้มข้นของกีฬาสายคอร์ตในอาคารพลศึกษาและนันทนาการ มรภ.มหาสารคาม", en: "Top rallies and fourth-quarter clutch plays from RMU Physical Education & Indoor Arena." }, credit: "RMU Broadcast Studio" },
  { kind: "atmosphere", date: { th: "20 ม.ค. 2570", en: "20 Jan 2027" }, image: "/assets/games/venues/venue-rmu-aquatics-center.jpg", title: { th: "ศูนย์กีฬาทางน้ำ 50 เมตร รอบคัดเลือกฟรีสไตล์", en: "50m Aquatics Center — Freestyle Heats" }, caption: { th: "นักกีฬาว่ายน้ำเตรียมออกตัวจากแท่นกระโดดในรอบชิงชนะเลิศช่วงเช้า ณ สระว่ายน้ำ มรภ.มหาสารคาม", en: "Swimmers lined across the 8-lane Olympic pool during morning qualification heats at RMU." }, credit: "RMU Official Media Unit" },
  { kind: "video", date: { th: "20 ม.ค. 2570", en: "20 Jan 2027" }, duration: "03:18", wide: true, image: "/assets/games/venues/venue-rmu-esports-arena.jpg", title: { th: "รีแคปเวทีอีสปอร์ตชิงแชมป์ราชภัฏอีสาน ครั้งที่ 47", en: "Recap Film: 47th Collegiate Esports Championship" }, caption: { th: "เบื้องหลังการแข่งขันและจังหวะทีมไฟต์ตัดสินแชมป์ ณ หอประชุมเฉลิมพระเกียรติ 80 พรรษา", en: "Behind the stage and decisive teamfights inside the 80th Anniversary Auditorium." }, credit: "RMU Esports Media" },
  { kind: "highlight", date: { th: "18 ม.ค. 2570", en: "18 Jan 2027" }, image: "/assets/games/mascots/mascot-pair-transparent.png", title: { th: 'มาสคอตทางการ "อ้ายจาน" และ "น้องทองกวาว" ครั้งที่ 47', en: 'Official Mascots Showcase: "Ai Jan" & "Nong Thongkwao"' }, caption: { th: 'ภาพทางการของมาสคอต "อ้ายจาน" และ "น้องทองกวาว" สำหรับสื่อมวลชนและนิสิตนักศึกษาใช้ประกอบการประชาสัมพันธ์การแข่งขัน', en: 'Official press portrait of mascots "Ai Jan" and "Nong Thongkwao" welcoming all 11 Northeastern Rajabhat Universities.' }, credit: "RMU Brand & Design Lab" },
];

export const GUIDE_ITEMS: Bi[] = [
  { th: "ระเบียบการแข่งขันกีฬานักศึกษามหาวิทยาลัยราชภัฏ ภาคอีสาน ครั้งที่ 47 (ฉบับสมบูรณ์)", en: "Official General Regulations — 47th Northeastern Rajabhat Games (Full Edition)" },
  { th: "คู่มือการลงทะเบียนนักกีฬาและตรวจสอบคุณสมบัติสถาบัน 11 แห่ง", en: "Athlete Registration & 11-University Eligibility Verification Guide" },
  { th: "กติกาเทคนิคเฉพาะ 18 ชนิดกีฬา และมาตรฐานการตัดสิน", en: "Technical Handbook Across 18 Sports & Officiating Standards" },
  { th: "แผนการแพทย์ฉุกเฉิน ความปลอดภัยสนาม และการเดินทางภายในวิทยาเขต", en: "Emergency Medical Protocol, Venue Safety & Campus Transit Map" },
];

export const CONTACT = {
  tagline: { th: 'ศูนย์ต้อนรับและบริการผู้เข้าชมโดย "น้องทองกวาว" · มิตรภาพ · บริการ · ต้อนรับ · ความอบอุ่น', en: 'Visitor Welcome & Hospitality Desk by "Nong Thongkwao" · Friendship · Hospitality · Welcome · Warmth' },
  office: { th: "กองอำนวยการจัดการแข่งขัน (RMU)", en: "Competition Headquarters (RMU)" },
  address: { th: "อาคารเฉลิมพระเกียรติ 72 พรรษา มหาวิทยาลัยราชภัฏมหาสารคาม 80 ถ.นครสวรรค์ อ.เมือง จ.มหาสารคาม 44000", en: "72nd Anniversary Building, Rajabhat Maha Sarakham University, 80 Nakhon Sawan Rd, Mueang, Maha Sarakham 44000" },
  phone: "043-722-118 (Ext. 4700)",
  emergency: "043-722-911 / 1669",
  email: "games47@rmu.ac.th",
  hours: { th: "ทุกวัน 07:30 – 20:30 น. (18–27 ม.ค. 2570)", en: "Daily 07:30 – 20:30 ICT (18–27 Jan 2027)" },
  mapUrl: "https://maps.google.com/?q=Rajabhat+Maha+Sarakham+University",
};
