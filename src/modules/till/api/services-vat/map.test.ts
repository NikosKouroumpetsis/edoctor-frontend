import { afterEach, describe, expect, it, vi } from 'vitest';
import { setTillServicesVat } from './endpoints';
import { mapTillServicesVat, mapTillServicesVatChange, toTillServicesVatBody } from './map';
import { tillServicesVatQuery } from './queries';

afterEach(() => {
	vi.unstubAllGlobals();
});

// Widened by D-W61-82 (card w61-w8): the contract's answer now carries `issuerVatCategory` (`w61-b8`), so each answer below
// carries it too; no expectation changed — «ΦΠΑ στις υπηρεσίες σας» reads none of it.
describe('«ΦΠΑ στις υπηρεσίες σας» of the till (wave 6.1, screen 99, U-253, D-W61-25)', () => {
	it('🔴 U-253 · D-W61-25 (the orchestrator’s measure): a cardiologist’s 0 % with reason 7 is «Χωρίς ΦΠΑ (άρθρο 22)», a counsellor’s 24 % is VAT; the doctor’s own choice and the count are kept', () => {
		expect(
			mapTillServicesVat({
				vatExemption: 7,
				vatRate: 0,
				chosenByDoctor: false,
				servicesOnDefault: 5,
				issuerVatCategory: null
			})
		).toEqual({ exempt: true, chosenByDoctor: false, servicesOnDefault: 5 });
		expect(
			mapTillServicesVat({
				vatExemption: null,
				vatRate: 24,
				chosenByDoctor: false,
				servicesOnDefault: 6,
				issuerVatCategory: null
			})
		).toEqual({ exempt: false, chosenByDoctor: false, servicesOnDefault: 6 });
		expect(
			mapTillServicesVat({
				vatExemption: null,
				vatRate: 24,
				chosenByDoctor: true,
				servicesOnDefault: 0,
				issuerVatCategory: null
			})?.chosenByDoctor
		).toBe(true);
	});

	it('U-65.6 (negative): 0 % without a reason is no exemption; no rate is no answer; a count that is no whole number reads 0', () => {
		expect(
			mapTillServicesVat({
				vatExemption: null,
				vatRate: 0,
				chosenByDoctor: false,
				servicesOnDefault: 1,
				issuerVatCategory: null
			})?.exempt
		).toBe(false);
		expect(mapTillServicesVat({ vatExemption: 7 } as never)).toBeNull();
		expect(mapTillServicesVat(null)).toBeNull();
		for (const count of [-1, 1.5, '5', 1_000_000, null]) {
			expect(
				mapTillServicesVat({
					vatExemption: 7,
					vatRate: 0,
					chosenByDoctor: false,
					servicesOnDefault: count as never,
					issuerVatCategory: null
				})?.servicesOnDefault,
				String(count)
			).toBe(0);
		}
	});

	it('🔴 D-W61-22 (`w61-b2` §8): the box is sent only when ticked — never `applyToExistingServices: false` by itself', () => {
		expect(toTillServicesVatBody({ exempt: false, applyToExistingServices: true })).toEqual({
			exempt: false,
			applyToExistingServices: true
		});
		expect(toTillServicesVatBody({ exempt: true, applyToExistingServices: false })).toEqual({
			exempt: true
		});
	});

	it('🔴 D-W61-25: the write is a `PUT` of the choice, its answer the new facts and how many services moved', async () => {
		const fetchMock = vi.fn(
			async () =>
				new Response(
					JSON.stringify({
						status: 'success',
						message: '',
						data: {
							vatExemption: null,
							vatRate: 24,
							chosenByDoctor: true,
							servicesOnDefault: 6,
							issuerVatCategory: null,
							changedItems: 5
						}
					}),
					{ status: 200 }
				)
		);
		vi.stubGlobal('fetch', fetchMock);
		await expect(
			setTillServicesVat({ exempt: false, applyToExistingServices: true })
		).resolves.toEqual({
			exempt: false,
			chosenByDoctor: true,
			servicesOnDefault: 6,
			changedItems: 5
		});
		const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
		expect(url).toMatch(/\/erp-item\/items\/defaults$/u);
		expect(init.method).toBe('PUT');
		expect(JSON.parse(String(init.body))).toEqual({ exempt: false, applyToExistingServices: true });
		expect(
			mapTillServicesVatChange({
				vatExemption: 7,
				vatRate: 0,
				chosenByDoctor: true,
				servicesOnDefault: 5,
				issuerVatCategory: null,
				changedItems: 'x' as never
			})?.changedItems
		).toBe(0);
	});

	it('the query is personal, under the till’s one root', () => {
		const options = tillServicesVatQuery();
		expect(options.queryKey).toEqual(['till', 'services-vat']);
		expect(options.meta).toEqual({ personal: true });
	});
});
