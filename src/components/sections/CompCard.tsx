'use client';

import { useState } from 'react';
import Link from 'next/link';
import { siteConfig } from '@/config/site.config';
import { resolveCompCardRenderData } from '@/lib/comp-card/resolve';
import CompCardSheet from '@/components/comp-card/CompCardSheet';
import { downloadCompCardPng } from '@/lib/comp-card/renderer';

const renderData = resolveCompCardRenderData(siteConfig);

export default function CompCard() {
  const [exporting, setExporting] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const handleDownloadPng = async () => {
    setExporting(true);
    setExportNotice(null);
    try {
      await downloadCompCardPng(renderData, {
        onFallback: () => setExportNotice('ลดความละเอียดลงเหลือ 200 DPI เนื่องจากหน่วยความจำไม่พอ'),
      });
    } catch {
      setExportNotice('ไม่สามารถสร้างภาพ PNG ได้ ลองอีกครั้ง');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="min-h-screen bg-surface py-10 print:bg-transparent print:py-0">
      <div className="no-print mx-auto mb-2 flex w-full max-w-[210mm] flex-wrap items-center justify-between gap-3 px-2">
        <Link href="/" className="text-sm text-muted transition-colors hover:text-ink">
          ← Back to portfolio
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadPng}
            disabled={exporting}
            className="rounded-theme border border-line bg-bg px-4 py-2 text-sm text-ink transition-colors hover:border-accent disabled:opacity-40 disabled:hover:border-line"
          >
            {exporting ? 'กำลังสร้างภาพ...' : 'ดาวน์โหลดรูปภาพ (PNG)'}
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="rounded-theme bg-accent px-4 py-2 text-sm font-medium text-bg transition-opacity hover:opacity-80"
          >
            Print / Save as PDF
          </button>
        </div>
      </div>

      {exportNotice && (
        <p className="no-print mx-auto mb-4 max-w-[210mm] px-2 text-center text-xs text-muted">{exportNotice}</p>
      )}

      <div className="overflow-x-auto px-4 print:overflow-visible print:px-0">
        <CompCardSheet data={renderData} className="mx-auto border border-line bg-bg" />
      </div>
    </div>
  );
}
