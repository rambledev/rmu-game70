/** Person photo served through the authorised /api/files route, or an initial. */
export function PersonAvatar({ photoId, name, large = false }: { photoId: string | null; name: string; large?: boolean }) {
  const cls = `avatar ${large ? "avatar-lg" : ""}`;
  if (photoId) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={`/api/files/${photoId}`} alt={`รูปถ่าย ${name}`} className={cls} loading="lazy" />
    );
  }
  return (
    <span className={cls} aria-hidden="true">
      {name.slice(0, 1)}
    </span>
  );
}
