/** Live-stream links: https only; the platform picks the icon colour and label on /live. */
export type StreamPlatform = { key: "youtube" | "facebook" | "tiktok" | "twitch" | "other"; label: string; color: string };

const PLATFORMS: { re: RegExp; p: StreamPlatform }[] = [
  { re: /(^|\.)(youtube\.com|youtu\.be)$/, p: { key: "youtube", label: "YouTube", color: "#ff0000" } },
  { re: /(^|\.)(facebook\.com|fb\.watch|fb\.com)$/, p: { key: "facebook", label: "Facebook", color: "#1877f2" } },
  { re: /(^|\.)tiktok\.com$/, p: { key: "tiktok", label: "TikTok", color: "#111111" } },
  { re: /(^|\.)twitch\.tv$/, p: { key: "twitch", label: "Twitch", color: "#9146ff" } },
];

export function isStreamUrl(raw: string): boolean {
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}

export function streamPlatform(raw: string): StreamPlatform {
  try {
    const host = new URL(raw).hostname.toLowerCase();
    return PLATFORMS.find((x) => x.re.test(host))?.p ?? { key: "other", label: "ถ่ายทอดสด", color: "#0f766e" };
  } catch {
    return { key: "other", label: "ถ่ายทอดสด", color: "#0f766e" };
  }
}
