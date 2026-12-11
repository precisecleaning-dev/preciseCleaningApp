// src/features/houses/payrollRecords.ts
// Pagos (`payroll`) tal como los abre el modal "Register Payment" del
// detalle y del formulario de casas. Extraído de HousesView.tsx.
import type { PayrollRecord } from "../../types/index";
import { todayIso } from "../../utils/dateFormat";

const ISO_DAY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Pago NUEVO para la casa (montos en cero). Su fecha inicial es la Schedule
 * Date de la casa (pedido de Omar, 12/2026): es el día que se trabajó, y con el
 * que el pago cae en su semana de nómina. Sin Schedule Date, la de hoy. Queda
 * editable en el modal.
 */
export const newPayrollRecord = (propertyId: string, scheduleDate?: string | null): PayrollRecord => ({
  propertyId,
  date: typeof scheduleDate === "string" && ISO_DAY_PATTERN.test(scheduleDate) ? scheduleDate : todayIso(),
  employeeId: "",
  baseAmount: 0,
  extraAmount: 0,
  extraNote: "",
  discountAmount: 0,
  discountNote: "",
  totalAmount: 0,
});

/** El mismo modal precargado con un pago existente (para editarlo). */
export const editablePayroll = (record: PayrollRecord): PayrollRecord => ({
  propertyId: String(record.propertyId || ""),
  date: record.date || todayIso(),
  employeeId: String(record.employeeId || ""),
  baseAmount: Number(record.baseAmount || 0),
  extraAmount: Number(record.extraAmount || 0),
  extraNote: String(record.extraNote || ""),
  discountAmount: Number(record.discountAmount || 0),
  discountNote: String(record.discountNote || ""),
  totalAmount: Number(record.totalAmount || 0),
});

/** Total del pago: base + extra − descuento. */
export const payrollTotal = (f: PayrollRecord): number =>
  Number(f.baseAmount) + Number(f.extraAmount) - Number(f.discountAmount);
