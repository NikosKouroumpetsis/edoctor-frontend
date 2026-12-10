import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import { encodeQr } from '$shared/lib/qr';
import QrCode from './qr-code.svelte';

const LINK = 'https://example.test/receipt/q1?SIG=3A18F6D4';

describe('QrCode (wave 6.2 · screen 115, D-W62-E6)', () => {
	it('D-W62-E6: an image named by its caller, the symbol of our encoder with a quiet zone of four modules', () => {
		render(QrCode, { props: { value: LINK, label: 'QR της απόδειξης', testId: 'qr' } });
		const qr = screen.getByRole('img', { name: 'QR της απόδειξης' });
		expect(qr).toBe(screen.getByTestId('qr'));
		const symbol = encodeQr(LINK);
		expect(symbol?.size).toBe(33);
		expect(qr).toHaveAttribute('viewBox', '-4 -4 41 41');
		expect(qr).toHaveAttribute('data-version', '4');
		// Every dark module of the symbol, and only those, is inside one of the runs drawn.
		const drawn = new Set<string>();
		for (const rect of qr.querySelectorAll('[data-slot="qr-code-modules"] rect')) {
			const x = Number(rect.getAttribute('x'));
			const y = Number(rect.getAttribute('y'));
			for (let step = 0; step < Number(rect.getAttribute('width')); step += 1)
				drawn.add(`${x + step}:${y}`);
		}
		const dark = (symbol?.rows ?? []).flatMap((row, y) =>
			[...row].flatMap((cell, x) => (cell === '1' ? [`${x}:${y}`] : []))
		);
		expect(drawn.size).toBe(dark.length);
		for (const module of dark) expect(drawn.has(module), module).toBe(true);
	});

	it('D-W62-E6 · U-128: dark on white in both themes, tokens only — the white of both themes, the dark ink of each', () => {
		render(QrCode, { props: { value: LINK, label: 'QR', class: 'size-qr-code', testId: 'qr' } });
		const qr = screen.getByTestId('qr');
		expect(qr).toHaveClass('block', 'size-qr-code');
		expect(qr.querySelector(':scope > rect')).toHaveClass('fill-media-scrim');
		expect(qr.querySelector('[data-slot="qr-code-modules"]')).toHaveClass(
			'fill-foreground',
			'dark:fill-background'
		);
		expect(qr.outerHTML).not.toMatch(/#[0-9a-f]{3,8}\b|fill-(?:white|black)|<image|href=/iu);
	});

	it('D-W62-E6 (negative): a text that no version holds draws nothing — never half a symbol', () => {
		const { container } = render(QrCode, {
			props: { value: 'a'.repeat(2332), label: 'QR', testId: 'qr' }
		});
		expect(screen.queryByTestId('qr')).toBeNull();
		expect(container.querySelector('svg')).toBeNull();
	});
});
