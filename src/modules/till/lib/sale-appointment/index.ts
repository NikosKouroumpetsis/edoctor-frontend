import { m } from '$paraglide/messages.js';
import { PLATFORM_TIME_ZONE } from '$shared/config/time-zone';
import { formatCalendarDay } from '$shared/lib/calendar-day';
import { zonedDay } from '$shared/lib/format';
import type {
	TillSaleAppointment,
	TillSaleAppointmentService,
	TillSaleCart
} from '$modules/till/api/cart';
import type { TillItemFacts } from '$modules/till/api/items';
import { tillHomeClock } from '$modules/till/lib/home';
import { tillAmountText } from '$modules/till/lib/items';
import { tillSaleVatText } from '$modules/till/lib/sale';

/*
 * Wave 6.2 · screen 117 on 107 (D-W62-G9 · GA; `review/wave6/sale.js` `apRow`, `apMissCards`, `apMissSheet`, `q-apmok`): the
 * words of a receipt cut from an appointment — pure, no runes. The appointment, its services and their prices are the
 * server's (`appointment` of the receipt); here only what each line says.
 */

type Locale = 'el' | 'en';

/**
 * 🔴 D-W62-G9 (`sale.js:1507` `apRow`): «Ραντεβού»'s line — «Σήμερα {ώρα} · {υπηρεσίες}», or (an appointment of another day,
 * 96's precedent) «{ημερομηνία} {ώρα} · {υπηρεσίες}»; `day` is the platform's today.
 */
export function tillSaleAppointmentLine(
	appointment: TillSaleAppointment,
	day: string,
	locale: Locale
): string {
	const options = { locale };
	const services = appointment.services.map((service) => service.title).join(', ');
	const time = tillHomeClock(appointment.startTime);
	const on = zonedDay(Date.parse(appointment.startTime), PLATFORM_TIME_ZONE);
	if (on === day) return m.payments_sale_appointment_today({ time, services }, options);
	const date = formatCalendarDay(on, locale, { day: 'numeric', month: 'short' }) ?? '';
	return m.payments_sale_appointment_on({ date, time, services }, options);
}

/** 🔴 D-W62-GA (`sale.js` `S.apMiss`): the services of the receipt's appointment still waiting for «Διαλέξτε είδος». */
export function tillSaleMissingServices(
	cart: Pick<TillSaleCart, 'appointment'>
): TillSaleAppointmentService[] {
	return cart.appointment?.services.filter((service) => service.missingItem) ?? [];
}

/**
 * 🔴 D-W62-GA (`sale.js:1509` `apMissCards`): the box of a service without an item — «Η «{υπηρεσία}» δεν έχει είδος» and
 * «Διαλέξτε με ποιο είδος κόβεται. Μένει η τιμή του ραντεβού, {ποσό}.».
 */
export function tillSaleMissingBox(
	service: TillSaleAppointmentService,
	locale: Locale
): { title: string; body: string } {
	const options = { locale };
	return {
		title: m.payments_sale_appointment_missing_title({ service: service.title }, options),
		body: m.payments_sale_appointment_missing_body(
			{ amount: tillAmountText(service.amountInCents, locale) },
			options
		)
	};
}

/**
 * 🔴 D-W62-GA (`sale.js:1513` `apMissSheet`): the doctor's items that are services, each its description and under it its
 * price (or «Χωρίς σταθερή τιμή») and its VAT — 104's order; an archived one is none.
 */
export function tillSaleServiceItemChoices(
	items: readonly TillItemFacts[],
	locale: Locale
): { value: string; label: string; detail: string }[] {
	const options = { locale };
	return items
		.filter((item) => item.type === 'service' && item.archivedAt === null)
		.map((item) => {
			const price =
				item.totalInCents > 0
					? tillAmountText(item.totalInCents, locale)
					: m.payments_sale_add_item_no_price({}, options);
			return {
				value: item.id,
				label: item.description,
				detail: `${price} · ${tillSaleVatText(item.vatRate, false, locale)}`
			};
		});
}

/**
 * 🔴 D-W62-GA (`sale.js:1679` `q-apmok`): the word after «Διαλέξτε είδος» — «Η «{υπηρεσία}» θα κόβεται πάντα ως «{είδος}»» only
 * when the server tied them (the service names the item in its answer), else «Προστέθηκε: {είδος}».
 */
export function tillSaleServiceAddedText(
	service: string,
	item: string,
	tied: boolean,
	locale: Locale
): string {
	const options = { locale };
	return tied
		? m.payments_sale_appointment_item_tied({ service, item }, options)
		: m.payments_sale_add_added({ item }, options);
}
