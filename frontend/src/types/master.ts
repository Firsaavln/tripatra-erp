
// untuk modules customer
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

// Untuk product
export interface ProductSummary {
  totalProducts: number;
  activeProducts: number;
  latestSolarPrice: number;
  latestEffectiveDate: string | null;
  totalPriceRevisions: number;
}

export interface ProductItem {
  id: number;
  code: string;
  name: string;
  unit: string;
  defaultPrice: number;
  isTaxable: boolean;
  isActive: boolean;
  priceHistoryCount: number;
  updatedAt: string;
}

export interface FuelPriceHistoryItem {
  id: number;
  productId: number;
  productCode: string;
  productName: string;
  effectiveDate: string;
  priceInclTax: number;
  ppnRate: number;
  estimatedDpp: number;
  notes: string | null;
  createdAt: string;
}

export interface ProductOverviewResponse {
  summary: ProductSummary;
  products: ProductItem[];
  priceHistories: FuelPriceHistoryItem[];
}

export interface UpsertProductPayload {
  code: string;
  name: string;
  unit: string;
  defaultPrice: number;
  isTaxable: boolean;
  isActive: boolean;
}

export interface CreateFuelPricePayload {
  productId: number;
  effectiveDate: string;
  priceInclTax: number;
  ppnRate: number;
  notes: string | null;
}


// untuk fleet
export interface FleetSummary {
  totalVehicles: number;
  activeVehicles: number;
  totalCapacityLiter: number;
  totalDrivers: number;
  activeDrivers: number;
}

export interface VehicleItem {
  id: number;
  plateNumber: string;
  vehicleType: string;
  capacityLiter: number;
  isActive: boolean;
  deliveryOrdersCount: number;
  updatedAt: string;
}

export interface DriverItem {
  id: number;
  name: string;
  phone: string | null;
  licenseNumber: string | null;
  isActive: boolean;
  deliveryOrdersCount: number;
  updatedAt: string;
}

export interface FleetOverviewResponse {
  summary: FleetSummary;
  vehicles: VehicleItem[];
  drivers: DriverItem[];
}

export interface UpsertVehiclePayload {
  plateNumber: string;
  vehicleType: string;
  capacityLiter: number;
  isActive: boolean;
}

export interface UpsertDriverPayload {
  name: string;
  phone: string | null;
  licenseNumber: string | null;
  isActive: boolean;
}


// untuk bank account
export interface BankAccountSummary {
  total: number;
  active: number;
  shownOnQuotation: number;
  shownOnInvoice: number;
}

export interface BankAccountItem {
  id: number;
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  showOnQuotation: boolean;
  showOnInvoice: boolean;
  sortOrder: number;
  isActive: boolean;
  updatedAt: string;
}

export interface BankAccountListResponse {
  summary: BankAccountSummary;
  items: BankAccountItem[];
}

export interface UpsertBankAccountPayload {
  bankName: string;
  accountNumber: string;
  accountHolder: string;
  showOnQuotation: boolean;
  showOnInvoice: boolean;
  sortOrder: number;
  isActive: boolean;
}

// Untuk setting Company

export interface CompanySetting {
  id: number;
  companyName: string;
  tagline: string | null;
  address: string;
  city: string;
  npwp: string;
  phonePrimary: string;
  phoneSecondary: string | null;
  complaintPhone: string | null;
  directorName: string;
  directorTitle: string;
  defaultPpnRate: number;
  updatedAt: string;
}

export interface UpdateCompanySettingPayload {
  companyName: string;
  tagline: string | null;
  address: string;
  city: string;
  npwp: string;
  phonePrimary: string;
  phoneSecondary: string | null;
  complaintPhone: string | null;
  directorName: string;
  directorTitle: string;
  defaultPpnRate: number;
}
