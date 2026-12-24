import type { BankAccountItem, CompanySetting, PagedResult } from "@/types/master";

export type InvoicePaymentStatus = "unpaid" | "partial" | "paid" | "void";
export type InvoiceTaxMode = "inclusive" | "exclusive";

export interface InvoiceSummary {
  totalInvoices: number;
  unpaidOrPartialCount: number;
  overdueCount: number;
  totalBilledAmount: number;
  totalPaidAmount: number;
  totalOutstandingAmount: number;
}

export interface InvoiceItemDto {
  id: number;
  deliveryOrderId: number | null;
  deliveryOrderNo: string | null;
  productId: number;
  descriptionSnapshot: string;
  qtyLiter: number;
  unitPriceDpp: number;
  inputPricePreview: number;
  lineDppAmount: number;
}

export interface InvoicePaymentDto {
  id: number;
  invoiceId: number;
  bankAccountId: number | null;
  bankName: string | null;
  bankAccountNumber: string | null;
  paymentDate: string;
  amount: number;
  referenceNo: string | null;
  notes: string | null;
  createdAt: string;
}

export interface InvoiceListItem {
  id: number;
  invoiceNo: string;
  poNo: string | null;
  quotationId: number | null;
  customerId: number;
  customerNameSnapshot: string;
  invoiceDate: string;
  dueDate: string;
  taxMode: InvoiceTaxMode;
  ppnRate: number;
  dppAmount: number;
  ppnAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  paymentStatus: InvoicePaymentStatus;
  isOverdue: boolean;
  daysOverdue: number;
  itemCount: number;
  totalLiters: number;
  updatedAt: string;
}

export interface InvoiceDetail {
  id: number;
  invoiceNo: string;
  poNo: string | null;
  quotationId: number | null;
  quotationNo: string | null;
  customerId: number;
  customerNameSnapshot: string;
  customerAddressSnapshot: string;
  customerNpwpSnapshot: string | null;
  invoiceDate: string;
  dueDate: string;
  paymentMethod: string;
  taxMode: InvoiceTaxMode;
  ppnRate: number;
  dppAmount: number;
  ppnAmount: number;
  totalAmount: number;
  paidAmount: number;
  remainingAmount: number;
  amountInWords: string;
  paymentStatus: InvoicePaymentStatus;
  isOverdue: boolean;
  daysOverdue: number;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items: InvoiceItemDto[];
  payments: InvoicePaymentDto[];
}

export interface InvoiceListResponse {
  summary: InvoiceSummary;
  data: PagedResult<InvoiceListItem>;
}

export interface InvoiceCustomerOption {
  id: number;
  code: string;
  name: string;
  address: string;
  npwp: string | null;
  defaultPaymentTerm: "COD" | "TEMPO";
  defaultTempoDays: number;
}

export interface InvoiceProductOption {
  id: number;
  code: string;
  name: string;
  unit: string;
  defaultPrice: number;
  isTaxable: boolean;
}

export interface UnbilledDeliveryOrderOption {
  id: number;
  doNo: string;
  poNo: string;
  sentDate: string;
  customerId: number;
  quotationId: number | null;
  productId: number;
  fuelTypeSnapshot: string;
  plateNumberSnapshot: string;
  qtyLiter: number;
  suggestedUnitPrice: number;
  paymentType: "TUNAI" | "TEMPO";
  status: string;
}

export interface InvoiceFormOptions {
  nextInvoiceNoPreview: string;
  defaultPpnRate: number;
  customers: InvoiceCustomerOption[];
  products: InvoiceProductOption[];
  unbilledDeliveryOrders: UnbilledDeliveryOrderOption[];
  bankAccounts: BankAccountItem[];
}

export interface InvoicePrintData {
  invoice: InvoiceDetail;
  company: CompanySetting;
  bankAccounts: BankAccountItem[];
}

export interface UpsertInvoicePayload {
  invoiceDate: string;
  dueDate: string;
  customerId: number;
  quotationId: number | null;
  poNo: string | null;
  paymentMethod: string;
  taxMode: InvoiceTaxMode;
  ppnRate: number;
  notes: string | null;
  items: Array<{
    deliveryOrderId: number | null;
    productId: number;
    descriptionSnapshot: string;
    qtyLiter: number;
    inputPrice: number;
  }>;
}

export interface CreateInvoicePaymentPayload {
  bankAccountId: number | null;
  paymentDate: string;
  amount: number;
  referenceNo: string | null;
  notes: string | null;
}
