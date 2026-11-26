import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/svelte';
import Harness from './pin-map.harness.svelte';

type Handler = (event?: unknown) => void;

const { FakeMap } = vi.hoisted(() => {
	class FakeMap {
		static instances: FakeMap[] = [];
		handlers = new Map<string, Handler[]>();
		setLayoutProperty = vi.fn();
		fitBounds = vi.fn();
		setStyle = vi.fn();
		remove = vi.fn();
		zoomIn = vi.fn();
		zoomOut = vi.fn();
		canvas = document.createElement('canvas');
		center = { lng: 0, lat: 0 };
		constructor(public options: Record<string, unknown>) {
			const [lng, lat] = options.center as [number, number];
			this.center = { lng, lat };
			FakeMap.instances.push(this);
		}
		getCanvas() {
			return this.canvas;
		}
		isStyleLoaded() {
			return true;
		}
		getZoom() {
			return 17;
		}
		getMinZoom() {
			return 0;
		}
		getMaxZoom() {
			return 22;
		}
		getCenter() {
			return this.center;
		}
		on(event: string, handler: Handler) {
			this.handlers.set(event, [...(this.handlers.get(event) ?? []), handler]);
			return this;
		}
		emit(event: string, payload?: unknown) {
			for (const handler of this.handlers.get(event) ?? []) handler(payload);
		}
		getStyle() {
			return { layers: [] };
		}
		project([lng, lat]: [number, number]) {
			return { x: lng, y: lat };
		}
	}
	return { FakeMap };
});
vi.mock('maplibre-gl', () => ({ Map: FakeMap, setWorkerUrl: vi.fn() }));
vi.mock('maplibre-gl/dist/maplibre-gl-worker.mjs?url', () => ({ default: '/worker.mjs' }));

const inert = (node: Element | null) =>
	Boolean(node?.hasAttribute('inert') || (node as (Element & { inert?: boolean }) | null)?.inert);

beforeEach(() => {
	FakeMap.instances = [];
	// The map is made once its box is laid out (U-24.4).
	vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(360);
	vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockReturnValue(400);
});
afterEach(() => vi.restoreAllMocks());

describe('PinMap (D-W53-03: one map with a pin for every address)', () => {
	it('record §6.7.1: a still map is out of reach — `inert`, no pointer — with its capsule; no pin without one', async () => {
		render(Harness, { props: { marker: false } });
		const box = screen.getByTestId('map');
		expect(box).toHaveAttribute('data-slot', 'pin-map');
		expect(box).toHaveClass('h-hero-h', 'tablet:h-office-map-lg', 'rounded-xl');
		expect(inert(box.firstElementChild)).toBe(true);
		expect(box.querySelector('[data-slot="pin-map-marker"]')).toBeNull();
		expect(screen.getByTestId('pill')).toHaveTextContent('Κηφισίας 220, 152 31 Χαλάνδρι');
		await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
		expect(FakeMap.instances[0].options.center).toEqual([23.7997, 38.0274]);
	});

	it('D-W53-23: the pin is the registration’s «+» unless told it is a house', () => {
		const view = render(Harness, { props: { live: true } });
		expect(screen.getByTestId('map').querySelector('[data-slot="pin-map-marker"]')).toHaveAttribute(
			'data-icon',
			'add'
		);
		view.unmount();
		render(Harness, { props: { live: true, markerIcon: 'home' } });
		expect(screen.getByTestId('map').querySelector('[data-slot="pin-map-marker"]')).toHaveAttribute(
			'data-icon',
			'home'
		);
	});

	it('record §6.7.4 · U-109.4: the live map — the pin fixed in the middle, the dark hint until the person moves, the moves told with who made them', async () => {
		const onMoveStart = vi.fn();
		const onMoveEnd = vi.fn();
		const view = render(Harness, {
			props: { live: true, tip: 'Σύρετε τον χάρτη', onMoveStart, onMoveEnd }
		});
		const box = screen.getByTestId('map');
		expect(inert(box.firstElementChild)).toBe(false);
		expect(box.querySelector('[data-slot="pin-map-marker"]')).toHaveAttribute(
			'aria-hidden',
			'true'
		);
		expect(screen.getByTestId('map-tip')).toHaveTextContent('Σύρετε τον χάρτη');
		await waitFor(() => expect(FakeMap.instances).toHaveLength(1));
		const map = FakeMap.instances[0];
		map.emit('movestart', { originalEvent: new MouseEvent('mousedown') });
		map.center = { lng: 23.8, lat: 38.03 };
		map.emit('moveend', { originalEvent: new MouseEvent('mouseup') });
		await waitFor(() => expect(onMoveEnd).toHaveBeenCalled());
		expect(onMoveStart).toHaveBeenCalledWith(expect.objectContaining({ byUser: true }));
		expect(onMoveEnd.mock.calls[0][0]).toMatchObject({ latitude: 38.03, longitude: 23.8 });
		await view.rerender({ tip: null });
		expect(screen.queryByTestId('map-tip')).toBeNull();
	});
});
