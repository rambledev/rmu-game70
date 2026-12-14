/**
 * Master data for TAKASILA GAMES 2027.
 * Initial sports & events; after seeding, the database (Admin panel) is the source of truth.
 */

export interface UniversitySeed {
  code: string;
  nameTh: string;
  nameEn: string;
  shortName: string;
  province: string;
  username: string;
}

export const UNIVERSITIES: UniversitySeed[] = [
  { code: "UNI001", nameTh: "มหาวิทยาลัยราชภัฏมหาสารคาม", nameEn: "Rajabhat Maha Sarakham University", shortName: "มรม.", province: "มหาสารคาม", username: "rmu" },
  { code: "UNI002", nameTh: "มหาวิทยาลัยราชภัฏชัยภูมิ", nameEn: "Chaiyaphum Rajabhat University", shortName: "มรช.", province: "ชัยภูมิ", username: "cpru" },
  { code: "UNI003", nameTh: "มหาวิทยาลัยราชภัฏนครราชสีมา", nameEn: "Nakhon Ratchasima Rajabhat University", shortName: "มรภ.นม.", province: "นครราชสีมา", username: "nrru" },
  { code: "UNI004", nameTh: "มหาวิทยาลัยราชภัฏบุรีรัมย์", nameEn: "Buriram Rajabhat University", shortName: "มรภ.บร.", province: "บุรีรัมย์", username: "bru" },
  { code: "UNI005", nameTh: "มหาวิทยาลัยราชภัฏสุรินทร์", nameEn: "Surindra Rajabhat University", shortName: "มรภ.สร.", province: "สุรินทร์", username: "srru" },
  { code: "UNI006", nameTh: "มหาวิทยาลัยราชภัฏศรีสะเกษ", nameEn: "Sisaket Rajabhat University", shortName: "มรภ.ศก.", province: "ศรีสะเกษ", username: "ssru" },
  { code: "UNI007", nameTh: "มหาวิทยาลัยราชภัฏอุบลราชธานี", nameEn: "Ubon Ratchathani Rajabhat University", shortName: "มรภ.อบ.", province: "อุบลราชธานี", username: "ubru" },
  { code: "UNI008", nameTh: "มหาวิทยาลัยราชภัฏร้อยเอ็ด", nameEn: "Roi Et Rajabhat University", shortName: "มรร.", province: "ร้อยเอ็ด", username: "rru" },
  { code: "UNI009", nameTh: "มหาวิทยาลัยราชภัฏเลย", nameEn: "Loei Rajabhat University", shortName: "มรล.", province: "เลย", username: "lru" },
  { code: "UNI010", nameTh: "มหาวิทยาลัยราชภัฏสกลนคร", nameEn: "Sakon Nakhon Rajabhat University", shortName: "มรสน.", province: "สกลนคร", username: "snru" },
  { code: "UNI011", nameTh: "มหาวิทยาลัยราชภัฏอุดรธานี", nameEn: "Udon Thani Rajabhat University", shortName: "มรภ.อด.", province: "อุดรธานี", username: "udru" },
];

type G = "MALE" | "FEMALE" | "MIXED" | "OPEN";
type F = "SINGLE" | "DOUBLE" | "TEAM";

export interface EventSeed {
  nameTh: string;
  gender: G;
  format: F;
  min: number;
  max: number;
  minAge?: number;
}

export interface SportSeed {
  code: string;
  nameTh: string;
  nameEn: string;
  maxEventsPerAthlete: number | null;
  maxOfficials: number;
  events: EventSeed[];
}

const single = (nameTh: string, gender: G): EventSeed => ({ nameTh, gender, format: "SINGLE", min: 1, max: 2 });
const double = (nameTh: string, gender: G, minAge?: number): EventSeed => ({ nameTh, gender, format: "DOUBLE", min: 2, max: 3, minAge });
const team = (nameTh: string, gender: G, min: number, max: number): EventSeed => ({ nameTh, gender, format: "TEAM", min, max });

export const SPORTS: SportSeed[] = [
  { code: "SP001", nameTh: "ฟุตบอล", nameEn: "Football", maxEventsPerAthlete: 1, maxOfficials: 5, events: [team("ทีมชาย", "MALE", 16, 25)] },
  { code: "SP002", nameTh: "ฟุตบอล 7 คน", nameEn: "7-a-side Football", maxEventsPerAthlete: 1, maxOfficials: 4, events: [team("ทีมชาย", "MALE", 10, 14), team("ทีมหญิง", "FEMALE", 10, 14)] },
  { code: "SP003", nameTh: "วอลเลย์บอล", nameEn: "Volleyball", maxEventsPerAthlete: 1, maxOfficials: 4, events: [team("ทีมชาย", "MALE", 10, 14), team("ทีมหญิง", "FEMALE", 10, 14)] },
  { code: "SP004", nameTh: "บาสเกตบอล 3x3", nameEn: "3x3 Basketball", maxEventsPerAthlete: 1, maxOfficials: 2, events: [team("ทีมชาย", "MALE", 3, 4), team("ทีมหญิง", "FEMALE", 3, 4)] },
  {
    code: "SP005", nameTh: "แบดมินตัน", nameEn: "Badminton", maxEventsPerAthlete: 2, maxOfficials: 4,
    events: [
      double("หญิงคู่", "FEMALE"), double("ชายคู่", "MALE"), single("ชายเดี่ยว", "MALE"), single("หญิงเดี่ยว", "FEMALE"),
      double("คู่ผสม", "MIXED"), double("อาวุโสชายคู่", "MALE", 35), double("อาวุโสหญิงคู่", "FEMALE", 35),
    ],
  },
  { code: "SP006", nameTh: "เซปักตะกร้อ", nameEn: "Sepak Takraw", maxEventsPerAthlete: 1, maxOfficials: 4, events: [team("ทีมเดี่ยวชาย", "MALE", 3, 5), team("ทีมเดี่ยวหญิง", "FEMALE", 3, 5), team("ทีมชุดชาย", "MALE", 9, 15)] },
  { code: "SP007", nameTh: "ฟุตซอล", nameEn: "Futsal", maxEventsPerAthlete: 1, maxOfficials: 4, events: [team("ทีมชาย", "MALE", 8, 14), team("ทีมหญิง", "FEMALE", 8, 14)] },
  {
    code: "SP008", nameTh: "ลอนเทนนิส", nameEn: "Lawn Tennis", maxEventsPerAthlete: 2, maxOfficials: 3,
    events: [single("ชายเดี่ยว", "MALE"), single("หญิงเดี่ยว", "FEMALE"), double("ชายคู่", "MALE"), double("หญิงคู่", "FEMALE"), double("คู่ผสม", "MIXED")],
  },
  {
    code: "SP009", nameTh: "เทเบิลเทนนิส", nameEn: "Table Tennis", maxEventsPerAthlete: 2, maxOfficials: 3,
    events: [single("ชายเดี่ยว", "MALE"), single("หญิงเดี่ยว", "FEMALE"), double("ชายคู่", "MALE"), double("หญิงคู่", "FEMALE"), double("คู่ผสม", "MIXED")],
  },
  {
    code: "SP010", nameTh: "เปตอง", nameEn: "Petanque", maxEventsPerAthlete: 1, maxOfficials: 3,
    events: [double("คู่หญิง", "FEMALE"), double("คู่ชาย", "MALE"), team("ทีม 3 คนชาย", "MALE", 3, 4), team("ทีม 3 คนหญิง", "FEMALE", 3, 4)],
  },
  { code: "SP011", nameTh: "หมากรุกไทย", nameEn: "Thai Chess (Makruk)", maxEventsPerAthlete: 2, maxOfficials: 2, events: [single("บุคคลชาย", "MALE"), single("บุคคลหญิง", "FEMALE"), team("ทีมชาย", "MALE", 3, 4)] },
  { code: "SP012", nameTh: "หมากฮอส", nameEn: "Thai Checkers", maxEventsPerAthlete: 1, maxOfficials: 2, events: [single("บุคคลชาย", "MALE"), single("บุคคลหญิง", "FEMALE")] },
  {
    code: "SP013", nameTh: "E-sports", nameEn: "E-sports", maxEventsPerAthlete: 1, maxOfficials: 3,
    events: [team("ROV ทีมชาย", "MALE", 5, 7), team("ROV ทีมหญิง", "FEMALE", 5, 7), single("eFootball Mobile ชาย", "MALE"), team("ROV ทีมผสม", "MIXED", 5, 7)],
  },
  { code: "SP014", nameTh: "กอล์ฟ", nameEn: "Golf", maxEventsPerAthlete: 2, maxOfficials: 2, events: [single("บุคคลชาย", "MALE"), single("บุคคลหญิง", "FEMALE"), team("ทีมชาย", "MALE", 3, 4)] },
  { code: "SP015", nameTh: "สนุกเกอร์", nameEn: "Snooker", maxEventsPerAthlete: 2, maxOfficials: 2, events: [single("ชายเดี่ยว", "MALE"), double("ชายคู่", "MALE"), team("ทีมชาย", "MALE", 3, 4)] },
  { code: "SP016", nameTh: "แอโรบิกแดนซ์", nameEn: "Aerobic Dance", maxEventsPerAthlete: 1, maxOfficials: 3, events: [team("ทีมผสม", "MIXED", 6, 10)] },
  { code: "SP017", nameTh: "กีฬาพื้นบ้าน", nameEn: "Folk Sports", maxEventsPerAthlete: 2, maxOfficials: 3, events: [team("ชักเย่อทีมชาย", "MALE", 8, 10), team("ชักเย่อทีมหญิง", "FEMALE", 8, 10), team("วิ่งกระสอบทีมผสม", "MIXED", 4, 6)] },
  { code: "SP018", nameTh: "แชร์บอล", nameEn: "Share Ball", maxEventsPerAthlete: 1, maxOfficials: 3, events: [team("ทีมหญิง", "FEMALE", 10, 12), team("ทีมผสม", "MIXED", 10, 12)] },
  { code: "SP019", nameTh: "ประกวดร้องเพลงประกอบจินตลีลา", nameEn: "Song & Interpretive Dance Contest", maxEventsPerAthlete: 1, maxOfficials: 4, events: [team("ประเภททีม", "OPEN", 10, 20)] },
  { code: "SP020", nameTh: "ประกวดขบวนพาเหรด", nameEn: "Parade Contest", maxEventsPerAthlete: 1, maxOfficials: 6, events: [team("ประเภททีม", "OPEN", 20, 60)] },
  { code: "SP021", nameTh: "ประกวดกองเชียร์", nameEn: "Cheerleading Contest", maxEventsPerAthlete: 1, maxOfficials: 6, events: [team("ประเภททีม", "OPEN", 30, 100)] },
];


export type CompetitionFormatSeed = "KNOCKOUT" | "ROUND_ROBIN" | "GROUP_KNOCKOUT" | "RANKING" | "MANUAL";

const HEAD_TO_HEAD: CompetitionFormatSeed[] = ["GROUP_KNOCKOUT", "KNOCKOUT", "ROUND_ROBIN", "MANUAL"];
const JUDGED: CompetitionFormatSeed[] = ["RANKING", "MANUAL"];

/** Formats each sport can be organised with (admin picks one per event; editable later in the admin UI). */
export const SPORT_COMPETITION_FORMATS: Record<string, CompetitionFormatSeed[]> = {
  SP001: HEAD_TO_HEAD, SP002: HEAD_TO_HEAD, SP003: HEAD_TO_HEAD, SP004: HEAD_TO_HEAD, SP005: HEAD_TO_HEAD, SP006: HEAD_TO_HEAD,
  SP007: HEAD_TO_HEAD, SP008: HEAD_TO_HEAD, SP009: HEAD_TO_HEAD, SP010: HEAD_TO_HEAD, SP011: HEAD_TO_HEAD, SP012: HEAD_TO_HEAD,
  SP013: HEAD_TO_HEAD, SP015: HEAD_TO_HEAD, SP018: HEAD_TO_HEAD,
  SP014: JUDGED, // golf: stroke play ranking
  SP016: JUDGED, SP019: JUDGED, SP020: JUDGED, SP021: JUDGED, // judged contests
  SP017: ["KNOCKOUT", "ROUND_ROBIN", "RANKING", "MANUAL"], // folk sports: tug-of-war (H2H) or sack race (ranking)
};

export type ScoringTypeSeed = "GOALS" | "SETS" | "POINTS" | "HALF_POINTS" | "RANK_LOW" | "RANK_HIGH";

/** How each sport's results are recorded (per event; admin can change it on the event form). Mirrored by the livescore migration backfill. */
export function scoringTypeFor(sportCode: string, eventName: string): ScoringTypeSeed {
  if (["SP001", "SP002", "SP007", "SP018"].includes(sportCode)) return "GOALS";
  if (["SP003", "SP005", "SP006", "SP008", "SP009", "SP013", "SP015"].includes(sportCode)) return "SETS";
  if (["SP011", "SP012"].includes(sportCode)) return "HALF_POINTS";
  if (sportCode === "SP014") return "RANK_LOW";
  if (["SP016", "SP019", "SP020", "SP021"].includes(sportCode)) return "RANK_HIGH";
  if (sportCode === "SP017") return eventName.includes("วิ่ง") ? "RANK_LOW" : "SETS"; // sack race is timed, tug-of-war is best of pulls
  return "POINTS";
}
