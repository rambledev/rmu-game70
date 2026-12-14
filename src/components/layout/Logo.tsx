import Image from "next/image";

interface LogoMarkProps {
  size?: number;
  className?: string;
}

/** TAKASILA GAMES 2027 official emblem (public/2570.png, pre-resized to public/images/logo-512.png). */
export function LogoMark({ size = 44, className }: LogoMarkProps) {
  return (
    <Image
      src="/images/logo-512.png"
      alt="TAKASILA GAMES 2027 ตักศิลาเกมส์ ครั้งที่ 47"
      width={size}
      height={size}
      // Already sized for the web; skip the optimizer so it also works in the standalone build without sharp.
      unoptimized
      priority={size >= 56}
      className={className}
      style={{ borderRadius: "50%", background: "#fff", flexShrink: 0, objectFit: "contain" }}
    />
  );
}

export function LogoWordmark() {
  return (
    <span style={{ display: "inline-flex", flexDirection: "column", lineHeight: 1.1 }}>
      <span style={{ fontWeight: 800, letterSpacing: "0.06em", fontSize: "1.05rem", color: "var(--c-primary-900)" }}>
        TAKASILA GAMES
      </span>
      <span style={{ fontWeight: 700, letterSpacing: "0.32em", fontSize: "0.78rem", color: "var(--c-primary)" }}>2027</span>
    </span>
  );
}
