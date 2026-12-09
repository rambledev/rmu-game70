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

