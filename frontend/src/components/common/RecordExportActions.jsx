import { useState } from "react";
import { FileDown, ImageDown } from "lucide-react";
import { toast } from "react-hot-toast";
const sanitizeFileName = (value) =>
  String(value || "record")
    .normalize("NFKD")
    .replace(/[^\w.-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 100) || "record";
const RecordExportActions = ({
  title,
  subtitle,
  fileName,
  fields,
  dataTable,
  compact = false,
  direction = 'ltr',
  screenshotLabel = 'Image',
  generatedLabel = 'La sameeyay',
  locale,
  showImage = true,
}) => {
  const [exporting, setExporting] = useState(false);
  const exportRecord = async (format) => {
    if (exporting) return;
    setExporting(true);
    let report;
    try {
      const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
        import("html2canvas"),
        import("jspdf"),
      ]);
      report = document.createElement("section");
      Object.assign(report.style, {
        position: "fixed",
        left: "-10000px",
        top: "0",
        width: "840px",
        padding: "36px",
        background: "#ffffff",
        color: "#172033",
        fontFamily: "Arial, sans-serif",
        boxSizing: "border-box",
      });
      report.dir = direction;
      const heading = document.createElement("h1");
      heading.textContent = title;
      Object.assign(heading.style, { fontSize: "24px", margin: "0 0 8px" });
      report.appendChild(heading);
      if (subtitle) {
        const subtitleElement = document.createElement("p");
        subtitleElement.textContent = subtitle;
        Object.assign(subtitleElement.style, {
          color: "#64748b",
          fontSize: "15px",
          margin: "0 0 20px",
        });
        report.appendChild(subtitleElement);
      }
      const detailsTable = document.createElement("table");
      Object.assign(detailsTable.style, {
        width: "100%",
        borderCollapse: "collapse",
        fontSize: "14px",
      });
      fields.forEach(({ label, value }) => {
        const row = detailsTable.insertRow();
        [label, value ?? "—"].forEach((text, index) => {
          const cell = row.insertCell();
          cell.textContent = String(text || "—");
          Object.assign(cell.style, {
            border: "1px solid #cbd5e1",
            padding: "8px 10px",
            verticalAlign: "top",
            fontWeight: index === 0 ? "700" : "400",
            background: index === 0 ? "#f8fafc" : "#ffffff",
          });
        });
      });
      report.appendChild(detailsTable);
      if (dataTable) {
        const studentTable = document.createElement("table");
        Object.assign(studentTable.style, {
          width: "100%",
          borderCollapse: "collapse",
          fontSize: "13px",
          marginTop: "18px",
        });
        const head = studentTable.createTHead().insertRow();
        dataTable.headers.forEach((label) => {
          const cell = document.createElement("th");
          cell.textContent = label;
          Object.assign(cell.style, {
            border: "1px solid #cbd5e1",
            padding: "7px 10px",
            textAlign: direction === "rtl" ? "right" : "left",
            background: "#eef2ff",
          });
          head.appendChild(cell);
        });
        const body = studentTable.createTBody();
        dataTable.rows.forEach((values) => {
          const row = body.insertRow();
          values.forEach((value) => {
            const cell = row.insertCell();
            cell.textContent = String(value || "—");
            Object.assign(cell.style, {
              border: "1px solid #cbd5e1",
              padding: "6px 10px",
              verticalAlign: "top",
            });
          });
        });
        report.appendChild(studentTable);
      }
      const timestamp = document.createElement("p");
      timestamp.textContent = `${generatedLabel}: ${new Date().toLocaleString(locale)}`;
      Object.assign(timestamp.style, {
        color: "#64748b",
        fontSize: "11px",
        margin: "18px 0 0",
      });
      report.appendChild(timestamp);
      document.body.appendChild(report);
      if (document.fonts?.ready) await document.fonts.ready;
      const canvas = await html2canvas(report, {
        backgroundColor: "#ffffff",
        scale: 2,
        logging: false,
      });
      const baseName = sanitizeFileName(fileName || title);
      if (format === "image") {
        const link = document.createElement("a");
        link.download = `${baseName}.png`;
        link.href = canvas.toDataURL("image/png");
        link.click();
      } else {
        const pdf = new jsPDF("p", "mm", "a4");
        const margin = 10;
        const pageWidth = pdf.internal.pageSize.getWidth() - margin * 2;
        const pageHeight = pdf.internal.pageSize.getHeight() - margin * 2;
        const scale = pageWidth / canvas.width;
        const width = pageWidth;
        const pageSourceHeight = pageHeight / scale;
        for (
          let sourceY = 0;
          sourceY < canvas.height;
          sourceY += pageSourceHeight
        ) {
          if (sourceY > 0) pdf.addPage();
          const sliceHeight = Math.min(
            pageSourceHeight,
            canvas.height - sourceY,
          );
          const pageCanvas = document.createElement("canvas");
          pageCanvas.width = canvas.width;
          pageCanvas.height = Math.ceil(sliceHeight);
          const context = pageCanvas.getContext("2d");
          if (!context) throw new Error("Could not prepare PDF page canvas.");
          context.drawImage(
            canvas,
            0,
            sourceY,
            canvas.width,
            sliceHeight,
            0,
            0,
            canvas.width,
            sliceHeight,
          );
          pdf.addImage(
            pageCanvas.toDataURL("image/png"),
            "PNG",
            margin + (pageWidth - width) / 2,
            margin,
            width,
            sliceHeight * scale,
          );
        }
        pdf.save(`${baseName}.pdf`);
      }
    } catch (error) {
      console.error(`Failed to export report as ${format}:`, error);
      toast.error("The report could not be exported. Please try again.");
    } finally {
      report?.remove();
      setExporting(false);
    }
  };
  const buttonClass = compact
    ? "inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border px-2.5 text-xs font-bold transition disabled:opacity-50"
    : "inline-flex min-h-10 items-center justify-center gap-2 rounded-xl border px-3.5 text-sm font-bold transition disabled:opacity-50";
  return (
    <span
      className="inline-flex items-center gap-1.5"
      role="group"
      aria-label={`Export: ${title}`}
    >
      <button
        type="button"
        onClick={() => exportRecord("pdf")}
        disabled={exporting}
        aria-label={`Download PDF: ${title}`}
        title="Download PDF"
        className={`${buttonClass} border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700`}
      >
        <FileDown size={compact ? 14 : 16} aria-hidden="true" />
        {compact ? "PDF" : "PDF"}
      </button>
      {showImage && (
        <button
          type="button"
          onClick={() => exportRecord("image")}
          disabled={exporting}
          title={screenshotLabel === 'Image' ? 'Download screenshot' : screenshotLabel}
          aria-label={`${screenshotLabel === 'Image' ? 'Download screenshot' : screenshotLabel}: ${title}`}
          className={`${buttonClass} border-slate-300 bg-white text-slate-700 hover:bg-slate-50`}
        >
          <ImageDown size={compact ? 14 : 16} aria-hidden="true" />
          {screenshotLabel}
        </button>
      )}
    </span>
  );
};
export default RecordExportActions;
