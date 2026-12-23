export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: "superadmin" | "admin" | "finance" | "operasional" | "viewer";
}

export interface DeltaMetric {
  percent: number;
  direction: "up" | "down" | "flat";
  label: string;
}

export interface CompanyBranding {
  companyName: string;
  tagline: string | null;
  address: string;
  city: string;
  npwp: string;
  defaultPpnRate: number;
}

export interface DashboardKpi {
  monthlyLiters: number;
  monthlyDoCount: number;
  litersDelta: DeltaMetric;
  monthlyRevenue: number;
  monthlyDpp: number;
  monthlyPpn: number;
  monthlyInvoiceCount: number;
  revenueDelta: DeltaMetric;
  unpaidReceivables: number;
  unpaidInvoiceCount: number;
  overdueInvoiceCount: number;
  collectionRate: number;
  totalCollected: number;
  totalBilled: number;
}

export interface DashboardPipeline {
  quotationsTotal: number;
  quotationsPending: number;
  doTotal: number;
  doInTransit: number;
  invoicesTotal: number;
  invoicesUnpaid: number;
  invoicesPaid: number;
}

export interface MonthlyTrendPoint {
  monthKey: string;
  label: string;
  liters: number;
  revenueJuta: number;
  revenueExact: number;
}

export interface DashboardInsights {
  doTunaiPct: number;
  doTempoPct: number;
  doTunaiLiters: number;
  doTempoLiters: number;
  invPaidCount: number;
  invPartialCount: number;
  invUnpaidCount: number;
  invAllCount: number;
  invPaidPct: number;
  invPartialPct: number;
  invUnpaidPct: number;
  quotApprovedCount: number;
  quotPendingCount: number;
  quotAllCount: number;
  quotApprovedPct: number;
  quotPendingPct: number;
}

export interface TopCustomer {
  id: number;
  code: string;
  name: string;
  defaultPaymentTerm: "COD" | "TEMPO";
  totalLiter: number;
  doCount: number;
}

export interface FuelPricePoint {
  effectiveDate: string;
  label: string;
  priceInclTax: number;
  ppnRate: number;
}

export interface RecentDo {
  id: number;
  doNo: string;
  customerName: string;
  plateNumber: string;
  driverName: string;
  qtyLiter: number;
  paymentType: "TUNAI" | "TEMPO";
  status: string;
  sentDate: string;
}

export interface RecentInvoice {
  id: number;
  invoiceNo: string;
  customerName: string;
  totalAmount: number;
  paidAmount: number;
  paymentStatus: "unpaid" | "partial" | "paid" | "void";
  invoiceDate: string;
  dueDate: string;
}

export interface MasterSnapshot {
  customers: number;
  vehicles: number;
  drivers: number;
  bankAccounts: number;
}

export interface DashboardResponse {
  selectedMonth: string;
  rangeMonths: number;
  company: CompanyBranding;
  kpi: DashboardKpi;
  pipeline: DashboardPipeline;
  trendSeries: MonthlyTrendPoint[];
  insights: DashboardInsights;
  topCustomers: TopCustomer[];
  latestFuelPrice: FuelPricePoint;
  fuelPriceSeries: FuelPricePoint[];
  recentDos: RecentDo[];
  recentInvoices: RecentInvoice[];
  masterCounts: MasterSnapshot;
}
