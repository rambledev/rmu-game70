"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Download, ImagePlus, Wand2 } from "lucide-react";
import { useToast } from "@/components/ui/Toast";
import type { ActionResult } from "@/lib/action-result";
import { GRAPHIC_SIZE_LABEL, GRAPHIC_SIZES, scoreKey, type GraphicSize, type ResultSnapshot } from "@/lib/competition/result-snapshot";
import { drawResultGraphic, loadImage } from "./drawResultGraphic";

interface Props {
  snapshot: ResultSnapshot;
  headline: string | null;
  photoUrl: string | null;
  saved: Partial<Record<GraphicSize, string>>;
  canGenerate: boolean;
  save: (formData: FormData) => Promise<ActionResult>;
}

const dims = (s: GraphicSize) => s.split("x").map(Number) as [number, number];

/** Live preview of the poster (exactly what will be saved) + "generate all sizes". */
export function ResultGraphicStudio({ snapshot, headline, photoUrl, saved, canGenerate, save }: Props) {
  const router = useRouter();
  const toast = useToast();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<GraphicSize>("1080x1350");
  const [assets, setAssets] = useState<{ photo: HTMLImageElement | null; logo: HTMLImageElement | null; font: string } | null>(null);
  const [busy, startBusy] = useTransition();
  const complete = GRAPHIC_SIZES.every((s) => saved[s]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const family = getComputedStyle(document.body).fontFamily;
      await Promise.all([document.fonts.load(`800 40px ${family}`), document.fonts.load(`500 40px ${family}`), document.fonts.load(`italic 900 40px ${family}`)]).catch(() => undefined);
      const [photo, logo] = await Promise.all([photoUrl ? loadImage(photoUrl) : Promise.resolve(null), loadImage("/images/logo-512.png")]);
      if (alive) setAssets({ photo, logo, font: family });
    })();
    return () => {
      alive = false;
    };
  }, [photoUrl]);

  useEffect(() => {
    if (!assets || !canvasRef.current) return;
    const [w, h] = dims(size);
    drawResultGraphic(canvasRef.current, w, h, { snapshot, headline, photo: assets.photo, logo: assets.logo, fontFamily: assets.font });
  }, [assets, size, snapshot, headline]);

  const generateAll = () =>
    startBusy(async () => {
      if (!assets) return;
      for (const s of GRAPHIC_SIZES) {
        const [w, h] = dims(s);
        const c = document.createElement("canvas");
        drawResultGraphic(c, w, h, { snapshot, headline, photo: assets.photo, logo: assets.logo, fontFamily: assets.font });
        const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/jpeg", 0.9));
        if (!blob) {
          toast.show("กรุณาลองใหม่อีกครั้ง", "error");
          return;
        }
        const fd = new FormData();
        fd.set("size", s);
        fd.set("scoreKey", scoreKey(snapshot));
        fd.set("file", new File([blob], `match-result-${s}.jpg`, { type: "image/jpeg" }));
        const res = await save(fd);
        if (process.env.NODE_ENV === "development") {
          console.group("[DEV] saveGraphicAction");
          console.log("Size:", s, "Bytes:", blob.size);
          console.log("Response:", res);
          console.groupEnd();
        }
        if (!res.ok) {
          toast.show(res.message, "error");
          router.refresh();
          return;
        }
      }
      toast.show("สร้างภาพ Match Result ครบทุกขนาดแล้ว", "success");
      router.refresh();
    });

  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="row-between">
        <div className="chip-list" role="tablist" aria-label="ขนาดภาพ">
          {GRAPHIC_SIZES.map((s) => (
            <button key={s} type="button" role="tab" aria-selected={size === s} className={`btn btn-sm ${size === s ? "btn-primary" : ""}`} onClick={() => setSize(s)}>
              {GRAPHIC_SIZE_LABEL[s]} <span className="mono small">{s.replace("x", "×")}</span>
            </button>
          ))}
        </div>
        {canGenerate && (
          <button type="button" className="btn btn-success" onClick={generateAll} disabled={busy || !assets}>
            <Wand2 size={16} /> {busy ? "กำลังสร้างภาพ..." : complete ? "สร้างภาพใหม่ทุกขนาด" : "สร้างภาพทุกขนาด"}
          </button>
        )}
      </div>
      <div style={{ background: "var(--c-surface-2)", borderRadius: 12, padding: 12, display: "grid", placeItems: "center" }}>
        {!assets && <span className="small muted">กำลังเตรียมตัวอย่างภาพ...</span>}
        <canvas ref={canvasRef} style={{ width: "100%", maxWidth: size === "1920x1080" ? 760 : 460, height: "auto", borderRadius: 8, boxShadow: "var(--shadow-lg)", display: assets ? "block" : "none" }} aria-label={`ตัวอย่างภาพ Match Result ขนาด ${size}`} />
      </div>
      <div className="row" style={{ gap: 8, flexWrap: "wrap" }}>
        <span className="small muted">
          <ImagePlus size={14} /> ภาพที่บันทึกแล้ว:
        </span>
        {GRAPHIC_SIZES.map((s) =>
          saved[s] ? (
            <a key={s} href={`${saved[s]}?download=1`} className="btn btn-sm">
              <Download size={14} /> {s.replace("x", "×")}
            </a>
          ) : (
            <span key={s} className="badge">ยังไม่มี {s.replace("x", "×")}</span>
          ),
        )}
      </div>
      {!photoUrl && <p className="small muted">ยังไม่มีภาพหลัก — ระบบใช้ภาพเริ่มต้นตามอัตลักษณ์งาน</p>}
    </div>
  );
}
