import type { TillSaleReceiptSheet } from '$modules/till/lib/sale-print';

/**
 * 🔴 D-W62-E9 · D-W63-40 · D-W63-41: the A4 receipt of the web — ONE paper, in words — drawn for the printer by 115 (and
 * 129) and as 127's A4 preview.
 */
export type TillReceiptProps = { sheet: TillSaleReceiptSheet };
