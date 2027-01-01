import Link from 'next/link';

// Secondary, clearly-differentiated link for visitors who want to build
// their own Comp Card — distinct from the owner's "Comp Card" link in Hero,
// which points to the read-only /comp-card sheet instead.
export default function CompCardCreateCta() {
  return (
    <section
      aria-label="Create your own Comp Card"
      className="print:hidden border-t border-line py-10"
    >
      <div className="flex flex-col gap-3 border border-line rounded-theme bg-surface px-6 py-5 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-muted">
          นักแสดงคนอื่นสามารถสร้าง Comp Card ของตัวเองได้ฟรี — ไม่มีการอัปโหลดหรือจัดเก็บข้อมูล
        </p>
        <Link
          href="/comp-card/create"
          className="shrink-0 rounded-theme border border-line px-5 py-2.5 text-sm text-ink transition-colors hover:bg-bg"
        >
          สร้าง Comp Card ของคุณ
        </Link>
      </div>
    </section>
  );
}
