import type { CompanySetting, PagedResult } from "@/types/master";

export type DeliveryOrderStatus = "draft" | "dispatched" | "delivered" | "cancelled";
export type DoPaymentType = "TUNAI" | "TEMPO";

export interface DeliveryOrderSummary {
  total: number;
  dispatched: number;
  delivered: number;
  totalLitersActive: number;
  tunaiLiters: number;
  tempoLiters: number;
}

export interface DeliveryOrderItem {
  id: number;
  doNo: string;
  poNo: string;
  sentDate: string;
  receivedDate: string | null;
  receiverName: string | null;
  quotationId: number | null;
  quotationNo: string | null;
  customerId: number;
  customerNameSnapshot: string;
  customerAddressSnapshot: string;
  customerNpwpSnapshot: string | null;
  productId: number;
  fuelTypeSnapshot: string;
  vehicleId: number;
  vehicleTypeSnapshot: string;
  plateNumberSnapshot: string;
  driverId: number;
  driverNameSnapshot: string;
  qtyLiter: number;
  tankHeight: string | null;
  topSeal: string | null;
  bottomSeal: string | null;
  paymentType: DoPaymentType;
  status: DeliveryOrderStatus;
  notes: string | null;
  updatedAt: string;
}

export interface DeliveryOrderListResponse {
  summary: DeliveryOrderSummary;
  data: PagedResult<DeliveryOrderItem>;
}

export interface DoQuotationOption {
  id: number;
  quotationNo: string;
  customerId: number;
  customerName: string;
  primaryProductId: number;
  primaryPaymentTerm: "COD" | "TEMPO";
  quotationDate: string;
}

export interface DoCustomerOption {
  id: number;
  code: string;
  name: string;
  address: string;
  npwp: string | null;
  defaultPaymentTerm: "COD" | "TEMPO";
}

export interface DoProductOption {
  id: number;
  code: string;
  name: string;
  unit: string;
}

export interface DoVehicleOption {
  id: number;
  plateNumber: string;
  vehicleType: string;
  capacityLiter: number;
}

export interface DoDriverOption {
  id: number;
  name: string;
  phone: string | null;
}

export interface DeliveryOrderFormOptions {
  nextDoNoPreview: string;
  approvedQuotations: DoQuotationOption[];
  customers: DoCustomerOption[];
  products: DoProductOption[];
  vehicles: DoVehicleOption[];
  drivers: DoDriverOption[];
}

export interface DeliveryOrderPrintData {
  deliveryOrder: DeliveryOrderItem;
  company: CompanySetting;
}

export interface UpsertDeliveryOrderPayload {
  sentDate: string;
  poNo: string | null;
  quotationId: number | null;
  customerId: number;
  customerAddress: string | null;
  productId: number;
  vehicleId: number;
  driverId: number;
  qtyLiter: number;
  tankHeight: string | null;
  topSeal: string | null;
  bottomSeal: string | null;
  paymentType: DoPaymentType;
  notes: string | null;
}
