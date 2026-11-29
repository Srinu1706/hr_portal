import PDFDocument from 'pdfkit';

const money = (n) => Number(n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const label = (s) => String(s || '').replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const dateLabel = (value) => {
  const date = String(value || '').slice(0, 10);
  const match = date.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : date;
};

/**
 * Employee expense statement — generated from live database records.
 */
export function generateExpenseStatementPdf({
  employee,
  claims = [],
  reimbursements = [],
  from,
  to,
  statementFooter = 'Kodewar Technologies | People, beautifully managed',
}) {
  return new Promise((resolve, reject) => {
    try {
      const doc = new PDFDocument({ margin: 40, size: 'A4', bufferPages: true });
      const buffers = [];
      doc.info.Title = `Expense Statement - ${employee.first_name} ${employee.last_name}`;
      doc.on('data', buffers.push.bind(buffers));
      doc.on('end', () => resolve(Buffer.concat(buffers)));

      const left = 40;
      const pageWidth = doc.page.width - left * 2;
      const right = left + pageWidth;
      const contentBottom = doc.page.height - 88;

      const drawPageHeader = (continued = false) => {
        doc.fillColor('#0f172a').fontSize(18).font('Helvetica-Bold')
          .text('Kodewar Technologies', left, 34, { width: 270, lineBreak: false });
        doc.fillColor('#64748b').fontSize(8.5).font('Helvetica')
          .text('People, beautifully managed', left, 59, { width: 250, lineBreak: false });

        const cardX = right - 196;
        doc.roundedRect(cardX, 30, 196, 66, 9).fill('#f1f5f9');
        doc.fillColor('#334155').fontSize(9).font('Helvetica-Bold')
          .text(continued ? 'EXPENSE STATEMENT - CONTINUED' : 'EXPENSE STATEMENT', cardX + 12, 39, {
            width: 172,
            lineBreak: false,
            ellipsis: true,
          });
        doc.fillColor('#64748b').fontSize(8).font('Helvetica')
          .text(`Generated: ${new Date().toLocaleDateString('en-GB')}`, cardX + 12, 56, {
            width: 172,
            lineBreak: false,
          });
        const period = `${from ? dateLabel(from) : 'Any date'} to ${to ? dateLabel(to) : 'Any date'}`;
        doc.text(`Period: ${period}`, cardX + 12, 72, {
          width: 172,
          lineBreak: false,
          ellipsis: true,
        });

        doc.moveTo(left, 108).lineTo(right, 108).strokeColor('#e2e8f0').lineWidth(1).stroke();
        return 121;
      };

      const drawEmployeeCard = (y) => {
        doc.roundedRect(left, y, pageWidth, 74, 9).fillAndStroke('#f8fafc', '#e2e8f0');
        doc.fillColor('#0f172a').fontSize(14).font('Helvetica-Bold')
          .text(`${employee.first_name} ${employee.last_name}`, left + 14, y + 12, {
            width: 238,
            lineBreak: false,
            ellipsis: true,
          });
        doc.fillColor('#64748b').fontSize(8.5).font('Helvetica')
          .text(`Employee code: ${employee.employee_code || '-'}`, left + 14, y + 36, {
            width: 238,
            lineBreak: false,
            ellipsis: true,
          });
        if (employee.department_name) {
          doc.text(`Department: ${employee.department_name}`, left + 14, y + 52, {
            width: 238,
            lineBreak: false,
            ellipsis: true,
          });
        }

        const detailsX = left + 274;
        const detailsWidth = pageWidth - 288;
        const details = [
          employee.designation ? `Designation: ${employee.designation}` : null,
          employee.email ? `Email: ${employee.email}` : null,
        ].filter(Boolean);
        doc.fillColor('#475569').fontSize(8.5).font('Helvetica');
        details.forEach((detail, index) => {
          doc.text(detail, detailsX, y + 22 + index * 17, {
            width: detailsWidth,
            lineBreak: false,
            ellipsis: true,
          });
        });
      };

      const approvedTotal = claims
        .filter((c) => ['approved', 'reimbursement_pending', 'partially_reimbursed', 'reimbursed'].includes(c.approval_status))
        .reduce((sum, c) => sum + Number(c.approved_amount || 0), 0);
      const paidTotal = reimbursements
        .filter((r) => r.payment_status === 'paid')
        .reduce((sum, r) => sum + Number(r.amount || 0), 0);

      let y = drawPageHeader();
      drawEmployeeCard(y);
      y += 88;

      const cardGap = 10;
      const cardWidth = (pageWidth - cardGap * 2) / 3;
      const summaryCards = [
        { title: 'CLAIMS', value: String(claims.length) },
        { title: 'APPROVED AMOUNT', value: `INR ${money(approvedTotal)}` },
        { title: 'REIMBURSED', value: `INR ${money(paidTotal)}` },
      ];
      summaryCards.forEach((card, index) => {
        const x = left + index * (cardWidth + cardGap);
        doc.roundedRect(x, y, cardWidth, 64, 8).fillAndStroke('#ffffff', '#e2e8f0');
        doc.fillColor('#64748b').fontSize(8).font('Helvetica-Bold')
          .text(card.title, x + 12, y + 11, { width: cardWidth - 24, lineBreak: false });
        doc.fillColor('#0f172a').fontSize(12).font('Helvetica-Bold')
          .text(card.value, x + 12, y + 31, {
            width: cardWidth - 24,
            lineBreak: false,
            ellipsis: true,
          });
      });
      y += 82;

      const columns = [
        { title: 'Date', width: 58 },
        { title: 'Claim', width: 90 },
        { title: 'Title', width: 105 },
        { title: 'Category', width: 75 },
        { title: 'Amount', width: 64, align: 'right' },
        { title: 'Approval', width: 68 },
        { title: 'Payment', width: 55 },
      ];
      let x = left;
      columns.forEach((column) => {
        column.x = x;
        x += column.width;
      });

      const drawSectionTitle = (title, description) => {
        doc.fillColor('#0f172a').fontSize(11).font('Helvetica-Bold').text(title, left, y);
        doc.fillColor('#64748b').fontSize(8).font('Helvetica').text(description, left, y + 16);
        y += 38;
      };

      const drawClaimsHeader = () => {
        doc.roundedRect(left, y, pageWidth, 24, 5).fill('#f1f5f9');
        doc.fillColor('#64748b').fontSize(7).font('Helvetica-Bold');
        for (const column of columns) {
          doc.text(column.title.toUpperCase(), column.x + 5, y + 8, {
            width: column.width - 10,
            lineBreak: false,
            ellipsis: true,
            align: column.align || 'left',
          });
        }
        y += 24;
      };

      const startContinuationPage = () => {
        doc.addPage();
        y = drawPageHeader(true) + 10;
      };

      drawSectionTitle('Expense claims', 'Claims in the selected reporting period');
      drawClaimsHeader();

      const claimRowHeight = 26;
      claims.forEach((claim, index) => {
        if (y + claimRowHeight > contentBottom) {
          startContinuationPage();
          drawClaimsHeader();
        }
        if (index % 2 === 0) doc.rect(left, y, pageWidth, claimRowHeight).fill('#fafbfc');
        const cells = [
          dateLabel(claim.expense_date),
          claim.expense_code || '-',
          claim.title || '-',
          claim.category_name || '-',
          `${money(claim.amount)} ${claim.currency || ''}`.trim(),
          label(claim.approval_status) || '-',
          label(claim.reimbursement_status) || '-',
        ];
        doc.fillColor('#334155').fontSize(7.5).font('Helvetica');
        columns.forEach((column, cellIndex) => {
          doc.text(String(cells[cellIndex]), column.x + 5, y + 9, {
            width: column.width - 10,
            height: 10,
            lineBreak: false,
            ellipsis: true,
            align: column.align || 'left',
          });
        });
        doc.moveTo(left, y + claimRowHeight).lineTo(right, y + claimRowHeight).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
        y += claimRowHeight;
      });

      if (!claims.length) {
        doc.fillColor('#64748b').fontSize(8.5).font('Helvetica')
          .text('No expense claims found for this period.', left + 4, y + 9, { width: pageWidth - 8 });
        y += claimRowHeight;
      }

      y += 22;
      if (y + 84 > contentBottom) startContinuationPage();
      drawSectionTitle('Reimbursement history', 'Payments recorded against expense claims');

      const reimbursementColumns = [
        { title: 'Date', x: left, width: 66 },
        { title: 'Claim', x: left + 70, width: 115 },
        { title: 'Method', x: left + 190, width: 85 },
        { title: 'Reference', x: left + 280, width: 105 },
        { title: 'Amount', x: left + 390, width: 60, align: 'right' },
        { title: 'Status', x: left + 455, width: 60 },
      ];
      const drawReimbursementHeader = () => {
        doc.roundedRect(left, y, pageWidth, 24, 5).fill('#f1f5f9');
        doc.fillColor('#64748b').fontSize(7).font('Helvetica-Bold');
        for (const column of reimbursementColumns) {
          doc.text(column.title.toUpperCase(), column.x + 4, y + 8, {
            width: column.width - 8,
            lineBreak: false,
            ellipsis: true,
            align: column.align || 'left',
          });
        }
        y += 24;
      };
      drawReimbursementHeader();

      const reimbursementRowHeight = 26;
      reimbursements.forEach((reimbursement, index) => {
        if (y + reimbursementRowHeight > contentBottom) {
          startContinuationPage();
          drawReimbursementHeader();
        }
        if (index % 2 === 0) doc.rect(left, y, pageWidth, reimbursementRowHeight).fill('#fafbfc');
        const cells = [
          dateLabel(reimbursement.payment_date) || '-',
          reimbursement.expense_code || '-',
          label(reimbursement.payment_method) || '-',
          reimbursement.transaction_reference || '-',
          money(reimbursement.amount),
          label(reimbursement.payment_status) || '-',
        ];
        doc.fillColor('#334155').fontSize(7.5).font('Helvetica');
        reimbursementColumns.forEach((column, cellIndex) => {
          doc.text(String(cells[cellIndex]), column.x + 4, y + 9, {
            width: column.width - 8,
            height: 10,
            lineBreak: false,
            ellipsis: true,
            align: column.align || 'left',
          });
        });
        doc.moveTo(left, y + reimbursementRowHeight).lineTo(right, y + reimbursementRowHeight).strokeColor('#e2e8f0').lineWidth(0.5).stroke();
        y += reimbursementRowHeight;
      });

      if (!reimbursements.length) {
        doc.fillColor('#64748b').fontSize(8.5).font('Helvetica')
          .text('No reimbursement records.', left + 4, y + 9, { width: pageWidth - 8 });
      }

      const footer = String(statementFooter || '').trim();
      const pageRange = doc.bufferedPageRange();
      for (let pageIndex = pageRange.start; pageIndex < pageRange.start + pageRange.count; pageIndex += 1) {
        doc.switchToPage(pageIndex);
        const footerY = doc.page.height - 56;
        doc.moveTo(left, footerY - 8).lineTo(right, footerY - 8).strokeColor('#e2e8f0').lineWidth(0.75).stroke();
        doc.fillColor('#94a3b8').fontSize(7.5).font('Helvetica')
          .text(`${footer || 'Kodewar Technologies'} | System generated statement`, left, footerY, {
            width: pageWidth - 60,
            lineBreak: false,
            ellipsis: true,
          });
        doc.text(`Page ${pageIndex - pageRange.start + 1} of ${pageRange.count}`, right - 55, footerY, {
          width: 55,
          align: 'right',
          lineBreak: false,
        });
      }

      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}
