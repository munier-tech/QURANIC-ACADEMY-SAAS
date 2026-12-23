const fmt = (n) => {
  const v = Number(n);
  if (!Number.isFinite(v)) return '0.00';
  return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
};

const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

const LABELS = {
  so: {
    school: 'Quranic Academy', report: 'Warbixinta Lacagaha Ardayga', student: 'Ardayga', parent: 'Waalid',
    phone: 'Tel', month: 'Bisha', class: 'Fasalka', due: 'Lagu lahaa', paid: 'Lacag la bixiyay',
    waived: 'Ka dhaaf', debt: 'Dayn', currency: 'Lacagta', generated: 'La soo saaray', status: 'Xaalad',
    paidStatus: 'Bixiyay', partialStatus: 'Qayb bixin', unpaidStatus: 'Aan bixin', waivedStatus: 'Ka dhaaf',
    summary: 'Soo koob', totalDue: 'Lacag laga rabo', totalPaid: 'Lacag la bixiyey', totalOutstanding: 'Aan bixin',
  },
  en: {
    school: 'Quranic Academy', report: 'Student Fee Report', student: 'Student', parent: 'Parent',
    phone: 'Phone', month: 'Month', class: 'Class', due: 'Due', paid: 'Paid',
    waived: 'Waived', debt: 'Debt', currency: 'Currency', generated: 'Generated', status: 'Status',
    paidStatus: 'Paid', partialStatus: 'Partial', unpaidStatus: 'Unpaid', waivedStatus: 'Waived',
    summary: 'Summary', totalDue: 'Total Due', totalPaid: 'Total Paid', totalOutstanding: 'Outstanding',
  },
  ar: {
    school: 'Quranic Academy', report: 'تقرير رسوم الطالب', student: 'الطالب', parent: 'الولي',
    phone: 'الهاتف', month: 'الشهر', class: 'الفصل', due: 'المستحق', paid: 'المدفوع',
    waived: 'معفى', debt: 'الدين', currency: 'العملة', generated: 'تاريخ الإنشاء', status: 'الحالة',
    paidStatus: 'مدفوع', partialStatus: 'جزئي', unpaidStatus: 'غير مدفوع', waivedStatus: 'معفى',
    summary: 'الملخص', totalDue: 'إجمالي المستحق', totalPaid: 'إجمالي المدفوع', totalOutstanding: 'المتبقي',
  },
};

const statusLabel = (status, L) => (
  status === 'bixiyey' ? L.paidStatus :
  status === 'qayb_bixin' ? L.partialStatus :
  status === 'ka_dhaaf' ? L.waivedStatus : L.unpaidStatus
);

const buildStudentHtml = (row, language) => {
  const L = LABELS[language] || LABELS.so;
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const rows = [
    [L.student, row.fullname],
    [L.parent, row.guardianName || '—'],
    [L.phone, row.guardianPhone || '—'],
    [L.month, row.billingMonth],
    [L.class, row.className],
    [L.due, `${fmt(row.originalFee)} USD`],
    [L.paid, `${fmt(row.paidAmount)} USD`],
    [L.waived, `${fmt(row.waivedAmount || 0)} USD`],
    [L.debt, `${fmt(row.debt)} USD`],
    [L.status, statusLabel(row.status, L)],
    [L.generated, new Date().toLocaleString()],
  ];
  return `<div dir="${dir}" style="font-family:Arial,sans-serif;padding:16px;color:#0f172a;">
    <h2 style="margin:0 0 4px;">${esc(L.school)}</h2>
    <h3 style="margin:0 0 12px;color:#7c3aed;">${esc(L.report)}</h3>
    <table style="border-collapse:collapse;width:100%;font-size:13px;">
      ${rows.map(([k, v]) => `<tr>
        <td style="border:1px solid #e2e8f0;padding:6px 8px;font-weight:bold;background:#f8fafc;width:40%;">${esc(k)}</td>
        <td style="border:1px solid #e2e8f0;padding:6px 8px;">${esc(v)}</td>
      </tr>`).join('')}
    </table>
  </div>`;
};

const buildReportHtml = (rows, summary, language) => {
  const L = LABELS[language] || LABELS.so;
  const dir = language === 'ar' ? 'rtl' : 'ltr';
  const head = [L.status, L.student, L.parent, L.phone, L.month, L.class, L.due, L.paid, L.debt];
  const body = rows.map((r) => `<tr>
    <td style="border:1px solid #e2e8f0;padding:4px 6px;">${esc(statusLabel(r.status, L))}</td>
    <td style="border:1px solid #e2e8f0;padding:4px 6px;">${esc(r.fullname)}</td>
    <td style="border:1px solid #e2e8f0;padding:4px 6px;">${esc(r.guardianName || '—')}</td>
    <td style="border:1px solid #e2e8f0;padding:4px 6px;">${esc(r.guardianPhone || '—')}</td>
    <td style="border:1px solid #e2e8f0;padding:4px 6px;">${esc(r.billingMonth)}</td>
    <td style="border:1px solid #e2e8f0;padding:4px 6px;">${esc(r.className)}</td>
    <td style="border:1px solid #e2e8f0;padding:4px 6px;text-align:right;">${fmt(r.originalFee)}</td>
    <td style="border:1px solid #e2e8f0;padding:4px 6px;text-align:right;">${fmt(r.paidAmount)}</td>
    <td style="border:1px solid #e2e8f0;padding:4px 6px;text-align:right;">${fmt(r.debt)}</td>
  </tr>`).join('');
  const cards = summary ? `<div style="display:flex;gap:10px;flex-wrap:wrap;margin:10px 0;">
    ${[[L.totalDue, summary.totalExpected], [L.totalPaid, summary.totalPaid], [L.totalOutstanding, summary.totalOutstanding]]
      .map(([k, v]) => `<div style="border:1px solid #e2e8f0;border-radius:8px;padding:8px 12px;min-width:120px;">
        <div style="font-size:11px;color:#64748b;">${esc(k)}</div>
        <div style="font-size:16px;font-weight:bold;">${fmt(v)} USD</div>
      </div>`).join('')}
  </div>` : '';
  return `<div dir="${dir}" style="font-family:Arial,sans-serif;padding:16px;color:#0f172a;">
    <h2 style="margin:0 0 4px;">${esc(L.school)}</h2>
    <h3 style="margin:0 0 8px;color:#7c3aed;">${esc(L.report)} — ${rows.length}</h3>
    ${cards}
    <table style="border-collapse:collapse;width:100%;font-size:11px;">
      <thead><tr>${head.map((h) => `<th style="border:1px solid #e2e8f0;padding:4px 6px;background:#f1f5f9;">${esc(h)}</th>`).join('')}</tr></thead>
      <tbody>${body}</tbody>
    </table>
    <p style="margin-top:10px;font-size:11px;color:#64748b;">${esc(L.generated)}: ${esc(new Date().toLocaleString())}</p>
  </div>`;
};

const captureElementToPdf = async (element, filename) => {
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([import('html2canvas'), import('jspdf')]);
  const canvas = await html2canvas(element, { scale: 1.5, useCORS: true, backgroundColor: '#ffffff', logging: false });
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4', compress: true });
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const imgW = pageW;
  const imgH = (canvas.height * imgW) / canvas.width;
  let heightLeft = imgH;
  let position = 0;
  pdf.addImage(imgData, 'PNG', 0, position, imgW, imgH);
  heightLeft -= pageH;
  while (heightLeft > 0) {
    position -= pageH;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, position, imgW, imgH);
    heightLeft -= pageH;
  }
  pdf.save(filename);
};

const mount = (html) => {
  const holder = document.createElement('div');
  holder.style.cssText = 'position:fixed;left:-10000px;top:0;width:1100px;background:#fff;z-index:-1;';
  holder.innerHTML = html;
  document.body.appendChild(holder);
  return holder;
};

export const exportStudentFeePdf = async (row, language = 'so') => {
  const holder = mount(buildStudentHtml(row, language));
  try {
    const name = `fee-${(row.studentCode || row.fullname || 'student').replace(/\s+/g, '_')}-${row.billingMonth || ''}.pdf`;
    await captureElementToPdf(holder, name);
  } finally {
    holder.remove();
  }
};

export const exportStudentFeesReportPdf = async (rows, summary, language = 'so') => {
  const holder = mount(buildReportHtml(rows, summary, language));
  try {
    await captureElementToPdf(holder, `student-fees-report-${new Date().toISOString().split('T')[0]}.pdf`);
  } finally {
    holder.remove();
  }
};