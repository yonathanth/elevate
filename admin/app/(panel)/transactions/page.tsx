'use client';

import { useRouter } from 'next/navigation';
import { useState, useEffect, useCallback, useRef } from 'react';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import {
  transactionsApi,
  Transaction,
  TransactionType,
  TransactionSource,
  TransactionStats,
  PaginatedResponse,
} from '@/lib/api';
import DataTable, { Pagination, type Column } from '@/components/admin/DataTable';
import StatsCard from '@/components/admin/StatsCard';
import { useAuth } from '@/contexts/AuthContext';
import FinanceFromTag from '@/components/admin/FinanceFromTag';
import Icon from '@/components/ui/Icon';
import Modal, { ActiveChip, Chip, ChipGroup, FiltersButton } from '@/components/ui/Modal';
import { GYM_TZ, gymDateKey, gymToday, gymTodayLocal } from '@/lib/dates';

function sanitizeText(s: string): string {
  return s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/g, '');
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function formatDateForExport(dateStr: string): string {
  return gymDateKey(dateStr);
}

function formatDateTimeForExport(d: Date): string {
  // sv-SE formats as "YYYY-MM-DD HH:MM:SS".
  return new Intl.DateTimeFormat('sv-SE', { timeZone: GYM_TZ, dateStyle: 'short', timeStyle: 'medium' }).format(d);
}

const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  income: 'Income',
  expense: 'Expense',
  positive_return: 'Positive Return',
  negative_return: 'Negative Return',
};

function isInflow(type: TransactionType): boolean {
  return type === 'income' || type === 'positive_return';
}

const SOURCE_LABELS: Record<NonNullable<Transaction['source']>, string> = {
  membership: 'Membership',
  addon: 'Add-on',
  drop_in: 'Drop-in',
  inventory: 'Inventory sale',
  other: 'Other',
};

/** What the payment was for, as the desktop names it, e.g. "Add-on: Sauna". */
function sourceLabel(tx: Transaction): string {
  if (!tx.source || tx.source === 'other') return tx.category || '-';
  const kind = SOURCE_LABELS[tx.source];
  return tx.sourceName ? `${kind}: ${tx.sourceName}` : kind;
}

type ExportRangePreset = 'daily' | 'weekly' | 'monthly' | 'yearly' | 'custom';
type FilterRangePreset = ExportRangePreset | 'all';

const PERIOD_LABELS: Record<Exclude<FilterRangePreset, 'custom'>, string> = {
  daily: 'Today',
  weekly: 'This week',
  monthly: 'This month',
  yearly: 'This year',
  all: 'All time',
};

const TYPE_DOTS: Record<TransactionType, string> = {
  income: 'bg-emerald-400',
  expense: 'bg-red-400',
  positive_return: 'bg-teal-400',
  negative_return: 'bg-amber-400',
};

/** The applied filter, as the dialog edits it. */
interface TxFilter {
  preset: FilterRangePreset;
  startDate: string;
  endDate: string;
  type: TransactionType | '';
  source: TransactionSource | '';
}

function rangeFor(preset: FilterRangePreset): { startDate: string; endDate: string } {
  if (preset === 'all' || preset === 'custom') return { startDate: '', endDate: '' };
  const r = getRangeFromPreset(preset);
  return { startDate: r.startDate ?? '', endDate: r.endDate ?? '' };
}

function shortDate(d: string): string {
  return new Date(`${d}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function periodLabel(f: Pick<TxFilter, 'preset' | 'startDate' | 'endDate'>): string {
  if (f.preset !== 'custom') return PERIOD_LABELS[f.preset];
  if (f.startDate && f.endDate) return f.startDate === f.endDate ? shortDate(f.startDate) : `${shortDate(f.startDate)} – ${shortDate(f.endDate)}`;
  if (f.startDate) return `From ${shortDate(f.startDate)}`;
  if (f.endDate) return `Until ${shortDate(f.endDate)}`;
  return PERIOD_LABELS.all;
}

function filterCount(f: TxFilter): number {
  return (periodLabel(f) !== PERIOD_LABELS.all ? 1 : 0) + (f.type ? 1 : 0) + (f.source ? 1 : 0);
}

function toDateInputValue(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function getRangeFromPreset(preset: ExportRangePreset): { startDate?: string; endDate?: string } {
  const today = gymTodayLocal();

  if (preset === 'daily') {
    const day = toDateInputValue(today);
    return { startDate: day, endDate: day };
  }

  if (preset === 'weekly') {
    const dayOfWeek = today.getDay();
    const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
    const weekStart = new Date(today);
    weekStart.setDate(today.getDate() + mondayOffset);
    return { startDate: toDateInputValue(weekStart), endDate: toDateInputValue(today) };
  }

  if (preset === 'monthly') {
    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
    return { startDate: toDateInputValue(monthStart), endDate: toDateInputValue(today) };
  }

  const yearStart = new Date(today.getFullYear(), 0, 1);
  return { startDate: toDateInputValue(yearStart), endDate: toDateInputValue(today) };
}

export default function TransactionsPage() {
  const router = useRouter();
  // Exporting needs finance.export on top of finance.view. The file is built in the
  // browser from data this account can already list, so this is a visibility choice.
  const { can } = useAuth();
  const canExport = can('finance.export');
  const [transactions, setTransactions] = useState<PaginatedResponse<Transaction> | null>(null);
  const [stats, setStats] = useState<TransactionStats | null>(null);
  const [filteredCardTotals, setFilteredCardTotals] = useState<{
    income: number;
    outflows: number;
    net: number;
  } | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [typeFilter, setTypeFilter] = useState<string>('');
  const [sourceFilter, setSourceFilter] = useState<string>('');
  const [startDate, setStartDate] = useState(() => getRangeFromPreset('daily').startDate ?? '');
  const [endDate, setEndDate] = useState(() => getRangeFromPreset('daily').endDate ?? '');
  const [filterRangePreset, setFilterRangePreset] = useState<FilterRangePreset>('daily');
  const [showFilters, setShowFilters] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [showExportFilterModal, setShowExportFilterModal] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pendingExportFormat, setPendingExportFormat] = useState<'pdf' | 'excel' | null>(null);
  const [exportRangePreset, setExportRangePreset] = useState<ExportRangePreset>('monthly');
  const [exportStartDate, setExportStartDate] = useState('');
  const [exportEndDate, setExportEndDate] = useState('');
  const exportMenuRef = useRef<HTMLDivElement>(null);
  const limit = 10;

  const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-ET', {
      style: 'currency',
      currency: 'ETB',
      minimumFractionDigits: 0,
    }).format(amount);
  };

  const fetchTransactions = useCallback(async () => {
    try {
      setIsLoading(true);
      const data = await transactionsApi.getAll({
        page,
        limit,
        transactionType: (typeFilter as TransactionType) || undefined,
        source: (sourceFilter as TransactionSource) || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setTransactions(data);
    } catch (err) {
      console.error('Failed to fetch transactions:', err);
    } finally {
      setIsLoading(false);
    }
  }, [page, typeFilter, sourceFilter, startDate, endDate]);

  const fetchAllTransactionsByFilter = useCallback(
    async (options?: {
      transactionType?: TransactionType;
      source?: TransactionSource;
      startDate?: string;
      endDate?: string;
    }): Promise<Transaction[]> => {
      const all: Transaction[] = [];
      const pageLimit = 100;
      let pageNum = 1;
      let hasMore = true;

      while (hasMore) {
        const res = await transactionsApi.getAll({
          page: pageNum,
          limit: pageLimit,
          transactionType: options?.transactionType,
          source: options?.source,
          startDate: options?.startDate,
          endDate: options?.endDate,
        });
        all.push(...res.data);
        hasMore = res.data.length === pageLimit && pageNum * pageLimit < res.meta.total;
        pageNum++;
      }

      return all;
    },
    [],
  );

  const fetchFilteredCardTotals = useCallback(async () => {
    try {
      const allTx = await fetchAllTransactionsByFilter({
        transactionType: (typeFilter as TransactionType) || undefined,
        source: (sourceFilter as TransactionSource) || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });

      const totals = allTx.reduce(
        (acc, tx) => {
          if (isInflow(tx.type)) {
            acc.income += tx.amount;
          } else {
            acc.outflows += tx.amount;
          }
          return acc;
        },
        { income: 0, outflows: 0, net: 0 },
      );
      totals.net = totals.income - totals.outflows;
      setFilteredCardTotals(totals);
    } catch (err) {
      console.error('Failed to fetch filtered card totals:', err);
      setFilteredCardTotals(null);
    }
  }, [fetchAllTransactionsByFilter, typeFilter, sourceFilter, startDate, endDate]);

  const fetchStats = useCallback(async () => {
    try {
      const data = await transactionsApi.getStats({
        transactionType: (typeFilter as TransactionType) || undefined,
        source: (sourceFilter as TransactionSource) || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setStats(data);
    } catch (err) {
      console.error('Failed to fetch stats:', err);
    }
  }, [typeFilter, sourceFilter, startDate, endDate]);

  useEffect(() => {
    fetchTransactions();
  }, [fetchTransactions]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    fetchFilteredCardTotals();
  }, [fetchFilteredCardTotals]);

  const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-GB', { timeZone: GYM_TZ,
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  };

  const getTypeBadgeClass = (type: TransactionType) => {
    switch (type) {
      case 'income':
        return 'bg-emerald-500/10 text-emerald-400';
      case 'expense':
        return 'bg-red-500/10 text-red-400';
      case 'positive_return':
        return 'bg-teal-500/10 text-teal-400';
      case 'negative_return':
        return 'bg-amber-500/10 text-amber-400';
      default:
        return 'bg-gray-500/10 text-gray-400';
    }
  };

  const columns: Column<Transaction>[] = [
    {
      key: 'type',
      header: 'Type',
      render: (transaction: Transaction) => (
        <div
          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium capitalize ${getTypeBadgeClass(
            transaction.type
          )}`}
        >
          <Icon name={isInflow(transaction.type) ? 'arrow_downward' : 'arrow_upward'} className="text-sm" />
          {TRANSACTION_TYPE_LABELS[transaction.type] ?? transaction.type}
        </div>
      ),
    },
    {
      key: 'description',
      header: 'Description',
      render: (transaction: Transaction) => (
        <div>
          <p className="text-white font-medium">
            {transaction.description || transaction.category}
            {(transaction.noteCount ?? 0) > 0 && (
              <span
                title={`${transaction.noteCount} note${transaction.noteCount === 1 ? '' : 's'}`}
                className="ml-2 inline-flex items-center gap-1 rounded-full border border-surface-dark-lighter px-2 py-0.5 align-middle text-xs font-normal text-white/60"
              >
                <Icon name="notes" className="text-sm" />
                {transaction.noteCount}
              </span>
            )}
          </p>
          {transaction.member && (
            <p className="text-white/40 text-xs">{transaction.member.fullName}</p>
          )}
        </div>
      ),
    },
    {
      key: 'category',
      header: 'Category',
      render: (transaction: Transaction) => (
        <span className="text-white/80">{sourceLabel(transaction)}</span>
      ),
    },
    {
      key: 'date',
      header: 'Date',
      render: (transaction: Transaction) => (
        <span className="text-white/80">{formatDate(transaction.transactionDate)}</span>
      ),
    },
    {
      key: 'paymentMethod',
      header: 'Payment',
      render: (transaction: Transaction) => (
        <span className="text-white/60 capitalize">
          {transaction.paymentMethod || 'N/A'}
        </span>
      ),
    },
    {
      key: 'amount',
      header: 'Amount',
      className: 'text-right',
      render: (transaction: Transaction) => (
        <span
          className={`font-semibold ${
            isInflow(transaction.type) ? 'text-emerald-400' : 'text-red-400'
          }`}
        >
          {isInflow(transaction.type) ? '+' : '-'}
          {formatCurrency(transaction.amount)}
          {transaction.discountAmount ? (
            <span className="block text-white/40 text-xs font-normal">
              {formatCurrency(transaction.discountAmount)} off
              {transaction.discountCode ? ` (${transaction.discountCode})` : ''}
            </span>
          ) : null}
        </span>
      ),
    },
    {
      key: 'actions',
      header: '',
      className: 'w-12 text-right',
      render: () => (
        <Icon name="chevron_right" className="text-white/40" />
      ),
    },
  ];

  const calculateChange = (current: number, previous: number) => {
    if (previous === 0) return 0;
    return ((current - previous) / previous) * 100;
  };

  const appliedFilter: TxFilter = {
    preset: filterRangePreset,
    startDate,
    endDate,
    type: typeFilter as TransactionType | '',
    source: sourceFilter as TransactionSource | '',
  };

  const applyFilter = (f: TxFilter) => {
    setFilterRangePreset(f.preset);
    setStartDate(f.startDate);
    setEndDate(f.endDate);
    setTypeFilter(f.type);
    setSourceFilter(f.source);
    setPage(1);
  };
  const currentPeriod = periodLabel(appliedFilter);

  const fetchAllTransactionsForExport = async (
    exportDateRange?: { startDate?: string; endDate?: string },
  ): Promise<Transaction[]> => {
    return fetchAllTransactionsByFilter({
      transactionType: (typeFilter as TransactionType) || undefined,
      source: (sourceFilter as TransactionSource) || undefined,
      startDate: exportDateRange?.startDate || undefined,
      endDate: exportDateRange?.endDate || undefined,
    });
  };

  const buildFilterSummary = (exportDateRange?: { startDate?: string; endDate?: string }): string => {
    const parts: string[] = [];
    if (typeFilter) {
      parts.push(`Type: ${TRANSACTION_TYPE_LABELS[typeFilter as TransactionType] ?? typeFilter}`);
    } else {
      parts.push('Type: All');
    }
    if (sourceFilter) {
      parts.push(`For: ${SOURCE_LABELS[sourceFilter as TransactionSource] ?? sourceFilter}`);
    }
    if (exportDateRange?.startDate || exportDateRange?.endDate) {
      parts.push(`Date: ${exportDateRange.startDate || '...'} -> ${exportDateRange.endDate || '...'}`);
    }
    return parts.length ? parts.join(' | ') : 'All filters';
  };

  const handleExport = async (
    format: 'pdf' | 'excel',
    exportDateRange?: { startDate?: string; endDate?: string },
  ) => {
    setExporting(true);
    setShowExportMenu(false);
    try {
      const allTx = await fetchAllTransactionsForExport(exportDateRange);
      const exportTotals = allTx.reduce(
        (acc, tx) => {
          if (isInflow(tx.type)) {
            acc.income += tx.amount;
          } else {
            acc.expense += tx.amount;
          }
          return acc;
        },
        { income: 0, expense: 0, net: 0 }
      );
      exportTotals.net = exportTotals.income - exportTotals.expense;
      const filterSummary = buildFilterSummary(exportDateRange);
      const now = new Date();
      const generatedAt = formatDateTimeForExport(now);
      const filenameBase = `finance-export-${gymToday()}`;

      if (format === 'excel') {
        const lines: string[] = [];
        lines.push(`"FINANCIAL REPORT"`);
        lines.push(`"Generated: ${generatedAt}"`);
        lines.push(`"${filterSummary}"`);
        lines.push('');
        lines.push(`"SUMMARY"`);
        lines.push(`"Total Income","${exportTotals.income.toFixed(2)} ETB"`);
        lines.push(`"Total Expenses","${exportTotals.expense.toFixed(2)} ETB"`);
        lines.push(`"Net Profit","${exportTotals.net.toFixed(2)} ETB"`);
        lines.push('');
        const header = ['Date', 'Type', 'Description', 'Member', 'Payment Method', 'Category', 'Amount (ETB)', 'Status'];
        lines.push(header.map((h) => `"${h}"`).join(','));
        allTx.forEach((tx) => {
          const typeLabel = TRANSACTION_TYPE_LABELS[tx.type] ?? tx.type;
          const rows = [
            formatDateForExport(tx.transactionDate),
            sanitizeText(typeLabel),
            sanitizeText(tx.description || tx.category || ''),
            sanitizeText(tx.member?.fullName || '-'),
            sanitizeText(tx.paymentMethod || '-'),
            sanitizeText(sourceLabel(tx)),
            (isInflow(tx.type) ? '+' : '-') + tx.amount.toFixed(2),
            '-',
          ];
          lines.push(rows.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','));
        });
        const csv = lines.join('\n') + '\n';
        const blob = new Blob([csv], { type: 'text/csv' });
        triggerDownload(blob, `${filenameBase}.csv`);
      } else {
        const pdfDoc = await PDFDocument.create();
        const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
        const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        const pageWidth = 842;
        const pageHeight = 595;
        const margin = 50;
        const lineHeight = 14;
        const rowHeight = 20;
        const headerHeight = 25;

        let pdfPage = pdfDoc.addPage([pageWidth, pageHeight]);
        let y = pageHeight - margin;

        const addLine = (
          text: string,
          bold = false,
          size = 10,
          align: 'left' | 'center' | 'right' = 'left'
        ) => {
          if (y < margin + lineHeight) {
            pdfPage = pdfDoc.addPage([pageWidth, pageHeight]);
            y = pageHeight - margin;
          }
          let x = margin;
          if (align === 'center') {
            const textWidth = font.widthOfTextAtSize(text, size);
            x = (pageWidth - textWidth) / 2;
          } else if (align === 'right') {
            const textWidth = font.widthOfTextAtSize(text, size);
            x = pageWidth - margin - textWidth;
          }
          pdfPage.drawText(text, {
            x,
            y,
            size,
            font: bold ? fontBold : font,
            color: rgb(0, 0, 0),
          });
          y -= lineHeight + 2;
        };

        addLine(sanitizeText('Gym Management System'), true, 16, 'center');
        y -= 6;
        addLine(sanitizeText('Financial Report'), true, 20, 'center');
        y -= 6;
        addLine(sanitizeText(`Generated: ${generatedAt}`), false, 10, 'center');
        y -= 12;
        addLine(sanitizeText('Filters Applied:'), true, 12);
        y -= 6;
        addLine(sanitizeText(filterSummary), false, 10);
        y -= 12;
        addLine(sanitizeText('Summary:'), true, 12);
        y -= 6;
        addLine(sanitizeText(`Total Income: ${exportTotals.income.toFixed(2)} ETB`), false, 10);
        addLine(sanitizeText(`Total Expenses: ${exportTotals.expense.toFixed(2)} ETB`), false, 10);
        addLine(sanitizeText(`Net Profit: ${exportTotals.net.toFixed(2)} ETB`), false, 10);
        y -= 12;

        const headers = [
          { key: 'date', header: 'Date' },
          { key: 'type', header: 'Type' },
          { key: 'description', header: 'Description' },
          { key: 'member', header: 'Member' },
          { key: 'method', header: 'Payment Method' },
          { key: 'category', header: 'Category' },
          { key: 'amount', header: 'Amount (ETB)' },
          { key: 'status', header: 'Status' },
        ];
        const colWidths = [70, 65, 120, 90, 90, 80, 80, 50];

        const drawTableHeader = (startY: number) => {
          let x = margin;
          headers.forEach((h, i) => {
            pdfPage.drawRectangle({
              x,
              y: startY - headerHeight,
              width: colWidths[i],
              height: headerHeight,
              color: rgb(0.878, 0.878, 0.878),
            });
            pdfPage.drawText(sanitizeText(h.header), {
              x: x + 5,
              y: startY - headerHeight + 8,
              size: 9,
              font: fontBold,
              color: rgb(0, 0, 0),
            });
            x += colWidths[i];
          });
        };

        drawTableHeader(y);
        y -= headerHeight + 5;

        allTx.forEach((tx) => {
          if (y < margin + rowHeight) {
            pdfPage = pdfDoc.addPage([pageWidth, pageHeight]);
            y = pageHeight - margin;
            drawTableHeader(y);
            y -= headerHeight + 5;
          }
          const typeLabel =
            tx.type === 'positive_return'
              ? 'Pos Return'
              : tx.type === 'negative_return'
                ? 'Neg Return'
                : tx.type === 'income'
                  ? 'Income'
                  : 'Expense';
          const vals = [
            formatDateForExport(tx.transactionDate),
            typeLabel,
            (tx.description || tx.category || '-').substring(0, 25),
            (tx.member?.fullName || '-').substring(0, 15),
            (tx.paymentMethod || '-').substring(0, 12),
            sourceLabel(tx).substring(0, 12),
            (isInflow(tx.type) ? '+' : '-') + tx.amount.toFixed(2),
            '-',
          ];
          let x = margin;
          vals.forEach((v, i) => {
            const text = sanitizeText(String(v).substring(0, 20));
            pdfPage.drawText(text, {
              x: x + 5,
              y: y - rowHeight + 5,
              size: 8,
              font,
              color: rgb(0, 0, 0),
            });
            x += colWidths[i];
          });
          y -= rowHeight;
        });

        const pdfBytes = await pdfDoc.save();
        const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
        triggerDownload(blob, `${filenameBase}.pdf`);
      }
    } catch (err) {
      console.error('Export failed', err);
      window.alert(err instanceof Error ? err.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  };

  const openExportFilterModal = (format: 'pdf' | 'excel') => {
    const defaultRange = getRangeFromPreset('monthly');
    setShowExportMenu(false);
    setPendingExportFormat(format);
    setExportRangePreset('monthly');
    setExportStartDate(defaultRange.startDate || '');
    setExportEndDate(defaultRange.endDate || '');
    setShowExportFilterModal(true);
  };

  const handleExportRangePresetChange = (preset: ExportRangePreset) => {
    setExportRangePreset(preset);
    if (preset === 'custom') return;
    const range = getRangeFromPreset(preset);
    setExportStartDate(range.startDate || '');
    setExportEndDate(range.endDate || '');
  };

  const handleConfirmExport = async () => {
    if (!pendingExportFormat) return;
    if (!exportStartDate || !exportEndDate) {
      window.alert('Please select both start and end dates for export.');
      return;
    }
    if (exportStartDate > exportEndDate) {
      window.alert('Start date cannot be after end date.');
      return;
    }
    setShowExportFilterModal(false);
    await handleExport(pendingExportFormat, {
      startDate: exportStartDate,
      endDate: exportEndDate,
    });
  };

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setShowExportMenu(false);
      }
    }
    if (showExportMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }
  }, [showExportMenu]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-white text-2xl font-bold">Transactions</h1>
          <p className="text-white/60 mt-1">Income, outflows and returns</p>
          <FinanceFromTag className="mt-2" />
        </div>
        {canExport && (
        <div className="relative" ref={exportMenuRef}>
          <button
            type="button"
            onClick={() => setShowExportMenu((v) => !v)}
            disabled={exporting}
            className="h-10 px-4 flex items-center gap-2 bg-primary text-black font-medium rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
          >
            <Icon name="download" className="text-lg" />
            {exporting ? 'Exporting...' : 'Export'}
            <Icon name="expand_more" className="text-lg" />
          </button>
          {showExportMenu && (
            <div
              className="absolute right-0 top-full mt-1 py-1 min-w-[160px] bg-surface-dark border border-surface-dark-lighter rounded-lg shadow-xl z-20"
              role="menu"
            >
              <button
                type="button"
                onClick={() => openExportFilterModal('pdf')}
                disabled={exporting}
                className="w-full px-4 py-2 text-left text-white hover:bg-surface-dark-lighter transition-colors flex items-center gap-2 disabled:opacity-60"
                role="menuitem"
              >
                <Icon name="picture_as_pdf" className="text-lg" />
                PDF
              </button>
              <button
                type="button"
                onClick={() => openExportFilterModal('excel')}
                disabled={exporting}
                className="w-full px-4 py-2 text-left text-white hover:bg-surface-dark-lighter transition-colors flex items-center gap-2 disabled:opacity-60"
                role="menuitem"
              >
                <Icon name="table_chart" className="text-lg" />
                Excel (CSV)
              </button>
            </div>
          )}
        </div>
        )}
      </div>

      {/* Toolbar: one Filters button, then what is applied */}
      <div className="flex flex-wrap items-center gap-2">
        <FiltersButton count={filterCount(appliedFilter)} onClick={() => setShowFilters(true)} />
        <ActiveChip
          label={currentPeriod}
          onRemove={
            currentPeriod === PERIOD_LABELS.all ? undefined : () => applyFilter({ ...appliedFilter, ...rangeFor('all'), preset: 'all' })
          }
        />
        {typeFilter && (
          <ActiveChip
            label={TRANSACTION_TYPE_LABELS[typeFilter as TransactionType]}
            onRemove={() => applyFilter({ ...appliedFilter, type: '' })}
          />
        )}
        {sourceFilter && (
          <ActiveChip
            label={SOURCE_LABELS[sourceFilter as TransactionSource]}
            onRemove={() => applyFilter({ ...appliedFilter, source: '' })}
          />
        )}
        {transactions && (
          <span className="ml-auto text-white/40 text-sm tabular-nums">
            {transactions.meta.total} {transactions.meta.total === 1 ? 'transaction' : 'transactions'}
          </span>
        )}
      </div>

      {/* Totals for the applied filter */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatsCard
          title="Income"
          value={formatCurrency(filteredCardTotals?.income ?? stats?.totalIncome ?? 0)}
          icon="trending_up"
          color="green"
          subtitle={currentPeriod}
        />
        <StatsCard
          title="Outflows"
          value={formatCurrency(filteredCardTotals?.outflows ?? stats?.totalOutflows ?? 0)}
          icon="trending_down"
          color="red"
          subtitle={currentPeriod}
        />
        <StatsCard
          title="Net"
          value={formatCurrency(filteredCardTotals?.net ?? stats?.netProfit ?? 0)}
          icon="account_balance"
          color="primary"
          subtitle={currentPeriod}
        />
      </div>

      {/* Month to month, independent of the filter */}
      {stats && <MonthComparison stats={stats} formatCurrency={formatCurrency} change={calculateChange} />}

      {/* Transactions Table */}
      <div>
        <DataTable<Transaction>
          columns={columns}
          data={transactions?.data || []}
          keyExtractor={(transaction) => transaction.id}
          onRowClick={(transaction) => router.push(`/transactions/${transaction.id}`)}
          isLoading={isLoading}
          emptyMessage="No transactions found"
        />
        {transactions && (
          <Pagination
            currentPage={transactions.meta.page}
            totalPages={transactions.meta.totalPages}
            onPageChange={setPage}
          />
        )}
      </div>

      {showFilters && (
        <TransactionFilterModal
          initial={appliedFilter}
          onClose={() => setShowFilters(false)}
          onApply={(f) => {
            applyFilter(f);
            setShowFilters(false);
          }}
        />
      )}

      {showExportFilterModal && (
        <Modal
          title={`Export ${pendingExportFormat === 'pdf' ? 'PDF' : 'CSV'}`}
          subtitle="Pick the dates to include"
          onClose={() => setShowExportFilterModal(false)}
          footer={
            <>
              <span className="flex-1" />
              <button
                type="button"
                onClick={() => setShowExportFilterModal(false)}
                className="h-10 px-4 rounded-lg bg-surface-dark-lighter text-white/80 hover:text-white transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmExport}
                disabled={exporting || !exportStartDate || !exportEndDate || exportStartDate > exportEndDate}
                className="h-10 px-5 rounded-lg bg-primary text-black font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
              >
                {exporting ? 'Exporting…' : 'Export'}
              </button>
            </>
          }
        >
          <div className="space-y-5">
            <ChipGroup title="Period">
              {(['daily', 'weekly', 'monthly', 'yearly', 'custom'] as ExportRangePreset[]).map((preset) => (
                <Chip key={preset} on={exportRangePreset === preset} onClick={() => handleExportRangePresetChange(preset)}>
                  {preset === 'custom' ? 'Custom' : PERIOD_LABELS[preset]}
                </Chip>
              ))}
            </ChipGroup>
            <DateRangeInputs
              start={exportStartDate}
              end={exportEndDate}
              onChange={(s, e) => {
                setExportRangePreset('custom');
                setExportStartDate(s);
                setExportEndDate(e);
              }}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}

const dateInput =
  'w-full h-10 px-3 bg-surface-dark-lighter border border-surface-dark-lighter rounded-lg text-white focus:outline-none focus:border-primary/50';

function DateRangeInputs({
  start,
  end,
  onChange,
}: {
  start: string;
  end: string;
  onChange: (start: string, end: string) => void;
}) {
  return (
    <div className="space-y-1.5">
      <div className="grid grid-cols-2 gap-2">
        <label className="space-y-1">
          <span className="block text-white/50 text-xs">From</span>
          <input type="date" value={start} max={end || undefined} onChange={(e) => onChange(e.target.value, end)} className={dateInput} />
        </label>
        <label className="space-y-1">
          <span className="block text-white/50 text-xs">To</span>
          <input type="date" value={end} min={start || undefined} onChange={(e) => onChange(start, e.target.value)} className={dateInput} />
        </label>
      </div>
      {start && end && start > end && <p className="text-red-400 text-xs">&ldquo;From&rdquo; is after &ldquo;To&rdquo;.</p>}
    </div>
  );
}

/**
 * Period, type and what the payment was for, in one dialog. Nothing changes on the page
 * until Apply; the footer counts what the choice matches first, so an empty result is
 * visible before applying it.
 */
function TransactionFilterModal({
  initial,
  onApply,
  onClose,
}: {
  initial: TxFilter;
  onApply: (f: TxFilter) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<TxFilter>(initial);
  const invalid = !!draft.startDate && !!draft.endDate && draft.startDate > draft.endDate;
  // The count belongs to the query it was made for, so a stale one never shows.
  const queryKey = [draft.type, draft.source, draft.startDate, draft.endDate].join('|');
  const [counted, setCounted] = useState<{ key: string; total: number } | null>(null);
  const preview = counted?.key === queryKey ? counted.total : null;

  useEffect(() => {
    if (invalid) return;
    let alive = true;
    const t = window.setTimeout(() => {
      transactionsApi
        .getAll({
          page: 1,
          limit: 1,
          transactionType: draft.type || undefined,
          source: draft.source || undefined,
          startDate: draft.startDate || undefined,
          endDate: draft.endDate || undefined,
        })
        .then((r) => alive && setCounted({ key: queryKey, total: r.meta.total }))
        .catch(() => {});
    }, 250);
    return () => {
      alive = false;
      window.clearTimeout(t);
    };
  }, [draft.type, draft.source, draft.startDate, draft.endDate, invalid, queryKey]);

  const setPreset = (preset: FilterRangePreset) =>
    setDraft((d) => (preset === 'custom' ? { ...d, preset } : { ...d, preset, ...rangeFor(preset) }));
  const isDefault = draft.preset === 'all' && !draft.type && !draft.source;

  return (
    <Modal
      title="Filter transactions"
      onClose={onClose}
      headerAction={
        !isDefault && (
          <button
            type="button"
            onClick={() => setDraft({ preset: 'all', startDate: '', endDate: '', type: '', source: '' })}
            className="text-white/50 text-sm underline underline-offset-2 hover:text-white mt-0.5"
          >
            Clear all
          </button>
        )
      }
      footer={
        <>
          <span className="flex-1 text-white/50 text-sm tabular-nums">
            {invalid ? '' : preview == null ? 'Counting…' : `${preview} match`}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="h-10 px-4 rounded-lg bg-surface-dark-lighter text-white/80 hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onApply(draft)}
            disabled={invalid}
            className="h-10 px-5 rounded-lg bg-primary text-black font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {preview == null || invalid ? 'Apply' : `Show ${preview}`}
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <ChipGroup title="Period">
          {(['daily', 'weekly', 'monthly', 'yearly', 'all'] as const).map((p) => (
            <Chip key={p} on={draft.preset === p} onClick={() => setPreset(p)}>
              {PERIOD_LABELS[p]}
            </Chip>
          ))}
          <Chip on={draft.preset === 'custom'} onClick={() => setPreset('custom')}>
            Custom
          </Chip>
        </ChipGroup>
        {draft.preset === 'custom' && (
          <DateRangeInputs
            start={draft.startDate}
            end={draft.endDate}
            onChange={(startDate, endDate) => setDraft((d) => ({ ...d, startDate, endDate }))}
          />
        )}

        <ChipGroup title="Type">
          <Chip on={!draft.type} onClick={() => setDraft((d) => ({ ...d, type: '' }))}>
            Any
          </Chip>
          {(Object.keys(TRANSACTION_TYPE_LABELS) as TransactionType[]).map((t) => (
            <Chip key={t} on={draft.type === t} dot={TYPE_DOTS[t]} onClick={() => setDraft((d) => ({ ...d, type: t }))}>
              {TRANSACTION_TYPE_LABELS[t]}
            </Chip>
          ))}
        </ChipGroup>

        <ChipGroup title="For">
          <Chip on={!draft.source} onClick={() => setDraft((d) => ({ ...d, source: '' }))}>
            Anything
          </Chip>
          {(Object.keys(SOURCE_LABELS) as TransactionSource[]).map((s) => (
            <Chip key={s} on={draft.source === s} onClick={() => setDraft((d) => ({ ...d, source: s }))}>
              {SOURCE_LABELS[s]}
            </Chip>
          ))}
        </ChipGroup>
      </div>
    </Modal>
  );
}

/** This month against last month in one compact table. */
function MonthComparison({
  stats,
  formatCurrency,
  change,
}: {
  stats: TransactionStats;
  formatCurrency: (n: number) => string;
  change: (current: number, previous: number) => number;
}) {
  const thisNet = stats.thisMonthIncome - stats.thisMonthOutflows;
  const lastNet = stats.lastMonthIncome - stats.lastMonthOutflows;
  const rows = [
    { label: 'Income', now: stats.thisMonthIncome, before: stats.lastMonthIncome, cls: 'text-emerald-400', goodUp: true },
    { label: 'Outflows', now: stats.thisMonthOutflows, before: stats.lastMonthOutflows, cls: 'text-red-400', goodUp: false },
    { label: 'Net', now: thisNet, before: lastNet, cls: thisNet >= 0 ? 'text-white' : 'text-red-400', goodUp: true },
  ];
  return (
    <div className="bg-surface-dark rounded-xl border border-surface-dark-lighter overflow-hidden">
      <table className="w-full text-sm tabular-nums">
        <thead>
          <tr className="text-white/45 text-[11px] uppercase tracking-[0.1em]">
            <th className="px-4 py-2.5 text-left font-semibold">Month to month</th>
            <th className="px-4 py-2.5 text-right font-semibold">This month</th>
            <th className="px-4 py-2.5 text-right font-semibold hidden sm:table-cell">Change</th>
            <th className="px-4 py-2.5 text-right font-semibold">Last month</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-surface-dark-lighter border-t border-surface-dark-lighter">
          {rows.map((r) => {
            const pct = Math.round(change(r.now, r.before));
            const good = r.now === r.before ? null : (r.now > r.before) === r.goodUp;
            return (
              <tr key={r.label} className={r.label === 'Net' ? 'font-semibold' : ''}>
                <td className="px-4 py-2.5 text-white/80">{r.label}</td>
                <td className={`px-4 py-2.5 text-right ${r.cls}`}>{formatCurrency(r.now)}</td>
                <td
                  className={`px-4 py-2.5 text-right text-xs hidden sm:table-cell ${
                    good == null || r.before === 0 ? 'text-white/30' : good ? 'text-emerald-400' : 'text-red-400'
                  }`}
                >
                  {r.before === 0 ? '—' : `${pct > 0 ? '+' : ''}${pct}%`}
                </td>
                <td className="px-4 py-2.5 text-right text-white/50">{formatCurrency(r.before)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
