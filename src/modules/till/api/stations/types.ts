import type { ApiRequestBody, ApiResponseData } from '$shared/lib/api-client';

/** `POST /erp-print-station/office/stations` as the contract writes it (screen 112, this browser's station). */
export type TillStationCreateBody = ApiRequestBody<'createErpPrintStation'>;
export type TillStationView = ApiResponseData<'createErpPrintStation', 201>;

/** `GET /erp-print-station/office/stations?officeId` (🔴 D-W63-0A: where this browser finds its station by its key). */
export type TillStationsView = ApiResponseData<'listErpPrintStations', 200>;
