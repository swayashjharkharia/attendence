import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

export function exportAttendanceCSV({ user, stats, historyDays = [] }) {
  const lines = [];
  lines.push(['MMMUT Attendance Report - Even Sem 2026-27'].join(','));
  lines.push([`Student: ${user.full_name}`, `Dept: ${user.department} Sec-${user.section}`, `Batches: ${user.lab_batch}/${user.tutorial_batch}`].join(','));
  lines.push([`Overall %: ${stats.overall.percentage}%`, `Present: ${stats.overall.present}`, `Absent: ${stats.overall.absent}`, `Cancelled: ${stats.overall.cancelled}`].join(','));
  lines.push('');
  lines.push(['Subject Code', 'Subject Name', 'Type', 'Present', 'Absent', 'Cancelled', 'Total Held', 'Percentage (%)'].join(','));

  for (const s of stats.subjects) {
    lines.push([
      `"${s.subject_code}"`,
      `"${s.subject_name}"`,
      `"${s.type}"`,
      s.present,
      s.absent,
      s.cancelled,
      s.totalHeld,
      `${s.percentage}%`,
    ].join(','));
  }

  if (historyDays.length > 0) {
    lines.push('');
    lines.push(['Date', 'Day', 'Subject Code', 'Subject Name', 'Period', 'Status', 'Day Note'].join(','));
    for (const day of historyDays) {
      for (const entry of day.entries) {
        lines.push([
          day.date,
          day.dayName,
          `"${entry.subject_code}"`,
          `"${entry.subject_name}"`,
          `"${entry.period_number}"`,
          entry.status,
          `"${(day.note || '').replace(/"/g, '""')}"`,
        ].join(','));
      }
    }
  }

  const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `MMMUT_Attendance_${user.department}_${user.section}_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function exportAttendancePDF({ user, stats }) {
  const doc = new jsPDF();

  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, 210, 36, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFontSize(18);
  doc.text('MMMUT Attendance Report', 14, 16);
  doc.setFontSize(10);
  doc.setTextColor(196, 181, 253);
  doc.text('M.M.M. University of Technology, Gorakhpur • B.Tech 1st Year, Even Sem 2026-27', 14, 24);
  doc.setTextColor(203, 213, 225);
  doc.text(`Generated on ${new Date().toLocaleDateString('en-IN')}`, 14, 30);

  doc.setTextColor(15, 23, 42);
  doc.setFontSize(11);
  doc.text(`Student: ${user.full_name}`, 14, 46);
  doc.text(`Branch & Section: ${user.department} - Sec ${user.section} (${user.lab_batch} / ${user.tutorial_batch})`, 14, 52);
  doc.text(`Email: ${user.email}  |  Mobile: ${user.mobile}`, 14, 58);

  doc.setFillColor(245, 243, 255);
  doc.roundedRect(14, 64, 182, 18, 3, 3, 'F');
  doc.setFontSize(11);
  doc.setTextColor(91, 33, 182);
  doc.text(
    `Overall: ${stats.overall.percentage}%   |   Present: ${stats.overall.present}   |   Absent: ${stats.overall.absent}   |   Cancelled: ${stats.overall.cancelled}`,
    20,
    75
  );

  autoTable(doc, {
    startY: 88,
    head: [['Code', 'Subject', 'Type', 'Present', 'Absent', 'Cancelled', 'Held', '%']],
    body: stats.subjects.map((s) => [
      s.subject_code,
      s.subject_name,
      s.type,
      s.present,
      s.absent,
      s.cancelled,
      s.totalHeld,
      `${s.percentage}%`,
    ]),
    styles: { fontSize: 9, cellPadding: 3 },
    headStyles: { fillColor: [109, 40, 217], textColor: 255 },
    alternateRowStyles: { fillColor: [248, 250, 252] },
  });

  doc.save(`MMMUT_Attendance_${user.department}_${user.section}.pdf`);
}
