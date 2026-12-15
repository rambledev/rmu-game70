import "server-only";
import { prisma } from "@/lib/prisma";
import { createLogger } from "@/lib/logger";

const log = createLogger("Settings");

export interface AppSettings {
  announcement: string;
  maxUploadMb: number;
}

export const SETTING_KEYS = {
  announcement: "announcement",
  maxUploadMb: "max_upload_mb",
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  announcement: "",
  maxUploadMb: 2,
};

export async function getSettings(): Promise<AppSettings> {
  log.start("getSettings");
  const rows = await prisma.systemSetting.findMany({ where: { key: { in: Object.values(SETTING_KEYS) } } });
  const map = new Map(rows.map((r) => [r.key, r.value]));
  const settings: AppSettings = {
    announcement:
      typeof map.get(SETTING_KEYS.announcement) === "string" ? (map.get(SETTING_KEYS.announcement) as string) : "",
    maxUploadMb:
      typeof map.get(SETTING_KEYS.maxUploadMb) === "number"
        ? (map.get(SETTING_KEYS.maxUploadMb) as number)
        : DEFAULT_SETTINGS.maxUploadMb,
  };
  log.end("getSettings", settings);
  return settings;
}


const HOME_SHOW_MOCK = "home_show_mock";

/** Whether the public home page shows mock/sample data (default on until an admin switches it off). */
export async function getHomeShowMock(): Promise<boolean> {
  log.start("getHomeShowMock");
  const row = await prisma.systemSetting.findUnique({ where: { key: HOME_SHOW_MOCK } });
  const value = row?.value !== false;
  log.end("getHomeShowMock", { value });
  return value;
}

export async function setHomeShowMock(userId: string, value: boolean): Promise<void> {
  log.start("setHomeShowMock", { userId, value });
  await prisma.systemSetting.upsert({
    where: { key: HOME_SHOW_MOCK },
    update: { value, updatedById: userId },
    create: { key: HOME_SHOW_MOCK, value, updatedById: userId, description: "แสดงข้อมูลตัวอย่าง (mock) บนหน้าแรก" },
  });
  log.end("setHomeShowMock", { value });
}
