export interface InvoiceReportSummary {
  totalInvoices: number;
  totalLiters: number;
  totalDpp: number;
  totalPpn: number;
  totalAmount: number;
  totalPaid: number;
  totalOutstanding: number;
}

export interface InvoiceReportRow {
  id: number;
  invoiceNo: string;
  invoiceDate: string;
  dueDate: string;
  poNo: string | null;
  customerName: string;
  customerNpwp: string | null;
  totalLiters: number;
  taxMode: string;
  ppnRate: number;
  dppAmount: number;
  ppnAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: string;
  isOverdue: boolean;
  daysOverdue: number;
}

export interface InvoiceReportResponse {
  from: string;
  to: string;
  summary: InvoiceReportSummary;
  rows: InvoiceReportRow[];
}

export interface CashflowBankBreakdown {
  bankAccountId: number | null;
  bankLabel: string;
  transactionCount: number;
  totalAmount: number;
}

export interface CashflowReportSummary {
  totalTransactions: number;
  totalCashIn: number;
  uniqueInvoicesPaid: number;
  byBank: CashflowBankBreakdown[];
}

export interface CashflowReportRow {
  paymentId: number;
  paymentDate: string;
  invoiceNo: string;
  customerName: string;
  bankLabel: string;
  referenceNo: string | null;
  amount: number;
  notes: string | null;
}

export interface CashflowReportResponse {
  from: string;
  to: string;
  summary: CashflowReportSummary;
  rows: CashflowReportRow[];
}

export interface DeliveryOrderReportSummary {
  totalDos: number;
  totalLiters: number;
  tunaiCount: number;
  tunaiLiters: number;
  tempoCount: number;
  tempoLiters: number;
  deliveredCount: number;
  dispatchedCount: number;
  unbilledDeliveredCount: number;
}

export interface DeliveryOrderReportRow {
  id: number;
  doNo: string;
  poNo: string;
  sentDate: string;
  receivedDate: string | null;
  receiverName: string | null;
  customerName: string;
  fuelType: string;
  plateNumber: string;
  driverName: string;
  qtyLiter: number;
  tankHeight: string | null;
  topSeal: string | null;
  bottomSeal: string | null;
  paymentType: "TUNAI" | "TEMPO";
  status: string;
  isBilled: boolean;
}

export interface DeliveryOrderReportResponse {
  from: string;
  to: string;
  summary: DeliveryOrderReportSummary;
  rows: DeliveryOrderReportRow[];
}

export interface ArAgingSummary {
  totalInvoices: number;
  totalOutstanding: number;
  currentAmount: number;
  bucket1To30: number;
  bucket31To60: number;
  bucketOver60: number;
}

export interface ArAgingRow {
  invoiceId: number;
  invoiceNo: string;
  customerName: string;
  invoiceDate: string;
  dueDate: string;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  daysOverdue: number;
  agingBucket: "CURRENT" | "1-30" | "31-60" | ">60";
  paymentStatus: string;
}

export interface ArAgingReportResponse {
  asOfDate: string;
  summary: ArAgingSummary;
  rows: ArAgingRow[];
}
