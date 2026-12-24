import type { BankAccountItem, CompanySetting, PagedResult } from "@/types/master";

export type QuotationStatus = "draft" | "sent" | "approved" | "rejected" | "expired";

export interface QuotationSummary {
  total: number;
  draft: number;
  sent: number;
  approved: number;
  closed: number;
}

export interface QuotationItem {
  id: number;
  productId: number;
  itemNameSnapshot: string;
  pricePerLiter: number;
  ppnRate: number;
  isTaxInclusive: boolean;
  paymentTerm: "COD" | "TEMPO";
  tempoDays: number;
}

export interface QuotationListItem {
  id: number;
  quotationNo: string;
  quotationDate: string;
  validUntil: string | null;
  customerId: number;
  customerNameSnapshot: string;
  recipientTitleSnapshot: string;
  subject: string;
  regionNote: string;
  minOrderLiter: number;
  leadTimeDays: number;
  status: QuotationStatus;
  itemCount: number;
  primaryPricePerLiter: number;
  primaryItemName: string;
  updatedAt: string;
}

export interface QuotationDetail {
  id: number;
  quotationNo: string;
  quotationDate: string;
  validUntil: string | null;
  customerId: number;
  customerNameSnapshot: string;
  recipientTitleSnapshot: string;
  customerAddressSnapshot: string | null;
  subject: string;
  regionNote: string;
  minOrderLiter: number;
  leadTimeDays: number;
  termsNotes: string | null;
  status: QuotationStatus;
  createdAt: string;
  updatedAt: string;
  items: QuotationItem[];
}

export interface QuotationListResponse {
  summary: QuotationSummary;
  data: PagedResult<QuotationListItem>;
}

export interface QuotationCustomerOption {
  id: number;
  code: string;
  name: string;
  picTitle: string;
  address: string;
  defaultPaymentTerm: "COD" | "TEMPO";
  defaultTempoDays: number;
}

export interface QuotationProductOption {
  id: number;
  code: string;
  name: string;
  unit: string;
  defaultPrice: number;
  isTaxable: boolean;
}

export interface QuotationFormOptions {
  nextQuotationNoPreview: string;
  defaultPpnRate: number;
  customers: QuotationCustomerOption[];
  products: QuotationProductOption[];
}

export interface QuotationPrintData {
  quotation: QuotationDetail;
  company: CompanySetting;
  bankAccounts: BankAccountItem[];
}

export interface UpsertQuotationPayload {
  quotationDate: string;
  validUntil: string | null;
  customerId: number;
  subject: string;
  regionNote: string;
  minOrderLiter: number;
  leadTimeDays: number;
  termsNotes: string | null;
  items: Array<{
    productId: number;
    pricePerLiter: number;
    ppnRate: number;
    isTaxInclusive: boolean;
    paymentTerm: "COD" | "TEMPO";
    tempoDays: number;
  }>;
}
