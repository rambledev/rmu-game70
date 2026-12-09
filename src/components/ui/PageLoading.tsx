/** Skeleton shown by loading.tsx while server components stream. */
export function PageLoading() {
  return (
    <div className="stack" aria-busy="true" aria-label="กำลังโหลดข้อมูล">
      <div className="skeleton" style={{ height: 16, width: 180 }} />
      <div className="skeleton" style={{ height: 30, width: 320 }} />
      <div className="grid grid-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="skeleton" style={{ height: 92, borderRadius: 16 }} />
        ))}
      </div>
      <div className="skeleton" style={{ height: 320, borderRadius: 16 }} />
      <span className="sr-only">กำลังโหลดข้อมูล...</span>
    </div>
  );
}
