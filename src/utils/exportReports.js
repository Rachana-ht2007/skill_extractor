import {
  Document,
  HeadingLevel,
  Packer,
  Paragraph,
  Table,
  TableCell,
  TableRow,
  TextRun,
  WidthType,
} from 'docx'
import { saveAs } from 'file-saver'
import { jsPDF } from 'jspdf'
import autoTable from 'jspdf-autotable'

function sanitizeFilename(name) {
  return (name || 'skill-extraction-report')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60) || 'skill-extraction-report'
}

function makeDocxTable(headers, rows) {
  const headerRow = new TableRow({
    children: headers.map(
      (header) =>
        new TableCell({
          children: [
            new Paragraph({
              children: [new TextRun({ text: header, bold: true, size: 20 })],
            }),
          ],
        }),
    ),
  })

  const bodyRows = rows.map(
    (row) =>
      new TableRow({
        children: row.map(
          (cell) =>
            new TableCell({
              children: [
                new Paragraph({
                  children: [new TextRun({ text: String(cell || '—'), size: 19 })],
                }),
              ],
            }),
        ),
      }),
  )

  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    rows: [headerRow, ...bodyRows],
  })
}

export async function exportToDocx(mode, result) {
  if (!result) return

  const children = []

  if (mode === 'compare') {
    children.push(
      new Paragraph({
        text: `2-JD Skill Comparison: ${result.jd_a_title} vs ${result.jd_b_title}`,
        heading: HeadingLevel.HEADING_1,
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Skill Overlap: ', bold: true }),
          new TextRun(`${Math.round(result.overlap_percentage ?? 0)}%`),
        ],
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Comparison Verdict: ', bold: true }),
          new TextRun(result.comparison_verdict || ''),
        ],
      }),
      new Paragraph({ text: '' }),
      new Paragraph({ text: 'Common Skills', heading: HeadingLevel.HEADING_2 }),
      makeDocxTable(
        ['Skill', 'Category', 'JD A Evidence', 'JD B Evidence'],
        (result.common_skills || []).map((item) => [
          item.name,
          item.category,
          item.jd_a_evidence,
          item.jd_b_evidence,
        ]),
      ),
      new Paragraph({ text: '' }),
      new Paragraph({
        text: `Unique to ${result.jd_a_title || 'JD A'}`,
        heading: HeadingLevel.HEADING_2,
      }),
      makeDocxTable(
        ['Skill', 'Category', 'Evidence Quote'],
        (result.unique_to_jd_a || []).map((item) => [
          item.name,
          item.category,
          item.evidence_quote,
        ]),
      ),
      new Paragraph({ text: '' }),
      new Paragraph({
        text: `Unique to ${result.jd_b_title || 'JD B'}`,
        heading: HeadingLevel.HEADING_2,
      }),
      makeDocxTable(
        ['Skill', 'Category', 'Evidence Quote'],
        (result.unique_to_jd_b || []).map((item) => [
          item.name,
          item.category,
          item.evidence_quote,
        ]),
      ),
    )
  } else {
    children.push(
      new Paragraph({
        text: result.job_title || 'Skill Extraction Report',
        heading: HeadingLevel.HEADING_1,
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Company / Domain: ', bold: true }),
          new TextRun(result.company_or_domain || 'Not specified'),
        ],
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Experience Level: ', bold: true }),
          new TextRun(result.experience_level || 'Not specified'),
        ],
      }),
      new Paragraph({
        children: [
          new TextRun({ text: 'Role Summary: ', bold: true }),
          new TextRun(result.role_summary || ''),
        ],
      }),
      new Paragraph({ text: '' }),
      new Paragraph({ text: 'Non-Negotiable Skills', heading: HeadingLevel.HEADING_2 }),
      makeDocxTable(
        ['Skill', 'Category', 'Evidence Quote'],
        (result.non_negotiables || []).map((item) => [
          item.name,
          item.category,
          item.evidence_quote,
        ]),
      ),
      new Paragraph({ text: '' }),
      new Paragraph({ text: 'Negotiable / Preferred Skills', heading: HeadingLevel.HEADING_2 }),
      makeDocxTable(
        ['Skill', 'Category', 'Evidence Quote'],
        (result.negotiables || []).map((item) => [
          item.name,
          item.category,
          item.evidence_quote,
        ]),
      ),
      new Paragraph({ text: '' }),
      new Paragraph({ text: 'Soft Skills', heading: HeadingLevel.HEADING_2 }),
      makeDocxTable(
        ['Skill', 'Category', 'Evidence Quote'],
        (result.soft_skills || []).map((item) => [
          item.name,
          item.category,
          item.evidence_quote,
        ]),
      ),
    )
  }

  const doc = new Document({
    sections: [{ children }],
  })
  const blob = await Packer.toBlob(doc)
  const fileBase =
    mode === 'compare'
      ? `${result.jd_a_title || 'jd-a'}-vs-${result.jd_b_title || 'jd-b'}`
      : result.job_title || 'skill-extraction'
  saveAs(blob, `${sanitizeFilename(fileBase)}.docx`)
}

export function exportToPdf(mode, result) {
  if (!result) return

  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' })
  const marginX = 40
  let cursorY = 48

  const addSectionTable = (title, head, body, accentRgb) => {
    if (cursorY > 710) {
      doc.addPage()
      cursorY = 48
    }
    doc.setFontSize(13)
    doc.setTextColor(...accentRgb)
    doc.text(title, marginX, cursorY)
    cursorY += 10

    autoTable(doc, {
      startY: cursorY,
      head: [head],
      body: body.length > 0 ? body : [['None identified', '—', '—']],
      margin: { left: marginX, right: marginX },
      styles: { fontSize: 9, cellPadding: 6, textColor: [15, 23, 42] },
      headStyles: { fillColor: accentRgb, textColor: [255, 255, 255] },
      alternateRowStyles: { fillColor: [244, 247, 249] },
    })
    cursorY = (doc.lastAutoTable?.finalY || cursorY) + 22
  }

  doc.setFontSize(18)
  doc.setTextColor(79, 107, 237)

  if (mode === 'compare') {
    doc.text('2-JD Skill Comparison Report', marginX, cursorY)
    cursorY += 22
    doc.setFontSize(11)
    doc.setTextColor(15, 23, 42)
    doc.text(
      `JD A: ${result.jd_a_title || 'Role A'}   |   JD B: ${result.jd_b_title || 'Role B'}`,
      marginX,
      cursorY,
    )
    cursorY += 16
    doc.text(`Overlap Score: ${Math.round(result.overlap_percentage ?? 0)}%`, marginX, cursorY)
    cursorY += 18
    const verdictLines = doc.splitTextToSize(
      `Verdict: ${result.comparison_verdict || ''}`,
      515,
    )
    doc.setFontSize(10)
    doc.setTextColor(71, 85, 105)
    doc.text(verdictLines, marginX, cursorY)
    cursorY += verdictLines.length * 13 + 18

    addSectionTable(
      'Common Skills',
      ['Skill', 'Category', 'JD A Evidence', 'JD B Evidence'],
      (result.common_skills || []).map((s) => [
        s.name,
        s.category,
        s.jd_a_evidence,
        s.jd_b_evidence,
      ]),
      [5, 150, 105],
    )
    addSectionTable(
      `Unique to ${result.jd_a_title || 'JD A'}`,
      ['Skill', 'Category', 'Evidence Quote'],
      (result.unique_to_jd_a || []).map((s) => [s.name, s.category, s.evidence_quote]),
      [79, 107, 237],
    )
    addSectionTable(
      `Unique to ${result.jd_b_title || 'JD B'}`,
      ['Skill', 'Category', 'Evidence Quote'],
      (result.unique_to_jd_b || []).map((s) => [s.name, s.category, s.evidence_quote]),
      [2, 132, 199],
    )

    doc.save(
      `${sanitizeFilename(`${result.jd_a_title}-vs-${result.jd_b_title}`)}.pdf`,
    )
  } else {
    doc.text(result.job_title || 'Skill Extraction Report', marginX, cursorY)
    cursorY += 20
    doc.setFontSize(10.5)
    doc.setTextColor(15, 23, 42)
    doc.text(
      `Domain: ${result.company_or_domain || 'N/A'}   |   Experience: ${result.experience_level || 'N/A'}`,
      marginX,
      cursorY,
    )
    cursorY += 16
    const summaryLines = doc.splitTextToSize(result.role_summary || '', 515)
    doc.setTextColor(71, 85, 105)
    doc.text(summaryLines, marginX, cursorY)
    cursorY += summaryLines.length * 13 + 18

    addSectionTable(
      'Non-Negotiable Skills',
      ['Skill', 'Category', 'Evidence Quote'],
      (result.non_negotiables || []).map((s) => [s.name, s.category, s.evidence_quote]),
      [217, 119, 6],
    )
    addSectionTable(
      'Negotiable / Preferred Skills',
      ['Skill', 'Category', 'Evidence Quote'],
      (result.negotiables || []).map((s) => [s.name, s.category, s.evidence_quote]),
      [2, 132, 199],
    )
    addSectionTable(
      'Soft Skills',
      ['Skill', 'Category', 'Evidence Quote'],
      (result.soft_skills || []).map((s) => [s.name, s.category, s.evidence_quote]),
      [5, 150, 105],
    )

    doc.save(`${sanitizeFilename(result.job_title)}.pdf`)
  }
}
