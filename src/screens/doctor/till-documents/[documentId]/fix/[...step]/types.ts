import type { DoctorTillFixStep } from '$modules/doctor-dashboard/lib/paths';

/** 🔴 D-W64-5A: what the route's load answers — the document's server id and which page of «Διόρθωση», read by their rule. */
export type DoctorTillFixScreenData = { documentId: string; step: DoctorTillFixStep };

export type DoctorTillFixScreenProps = { data: DoctorTillFixScreenData };
