export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export interface CustomerSummary {
  total: number;
  active: number;
  cod: number;
  tempo: number;
}

export interface CustomerItem {
  id: number;
  code: string;
  name: string;
  picTitle: string;
  picName: string | null;
  address: string;
  npwp: string | null;
  phone: string | null;
  email: string | null;
  defaultPaymentTerm: "COD" | "TEMPO";
  defaultTempoDays: number;
  isActive: boolean;
  quotationsCount: number;
  deliveryOrdersCount: number;
  invoicesCount: number;
  updatedAt: string;
}

export interface CustomerListResponse {
  summary: CustomerSummary;
  data: PagedResult<CustomerItem>;
}

export interface UpsertCustomerPayload {
  code: string;
  name: string;
  picTitle: string;
  picName: string | null;
  address: string;
  npwp: string | null;
  phone: string | null;
  email: string | null;
  defaultPaymentTerm: "COD" | "TEMPO";
  defaultTempoDays: number;
  isActive: boolean;
}
