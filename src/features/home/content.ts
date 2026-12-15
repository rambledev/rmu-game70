/**
 * Static content of the public home page (texts, images and colours from the original site design).
 * Live data (fixtures, medals, sports, venues, universities) comes from the database instead.
 * shortcut: gallery / contact are hard-coded; move them to the database when staff need to edit them.
 */
import type { Bi } from "./i18n";


export const EVENT = {
  brand: "ตักสิลาเกมส์",
  brandSub: "TAKASILA GAMES 2027",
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


/** Labels for the News.category enum (news itself lives in the database, managed in /backend/admin/news). */
export type NewsCategory = "PRESS" | "HIGHLIGHT" | "ANNOUNCEMENT";
export const NEWS_CATEGORY: Record<NewsCategory, Bi> = {
  PRESS: { th: "ข่าวประชาสัมพันธ์", en: "Press Release" },
  HIGHLIGHT: { th: "ไฮไลท์การแข่งขัน", en: "Match Highlight" },
  ANNOUNCEMENT: { th: "ประกาศคณะกรรมการ", en: "Committee Notice" },
};
/** Stock pictures for news without an uploaded image (picked per news item). */
export const NEWS_FALLBACK_IMAGES = [
  "/assets/games/venues/venue-rmu-main-stadium.jpg",
  "/assets/games/venues/sport-sepak-takraw-action.jpg",
  "/assets/games/venues/venue-rmu-indoor-gymnasium.jpg",
  "/assets/games/venues/venue-rmu-esports-arena.jpg",
  "/assets/games/venues/venue-rmu-aquatics-center.jpg",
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
