import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import PasswordField from './password-field.svelte';

describe('PasswordField', () => {
	it('masks input by default and reveals on toggle', async () => {
		const user = userEvent.setup({ delay: null });
		render(PasswordField, {
			props: { hideLabel: 'Hide password', showLabel: 'Show password', label: 'Password' }
		});
		const input = screen.getByLabelText('Password');
		expect(input).toHaveAttribute('type', 'password');

		await user.click(screen.getByRole('button', { name: 'Show password' }));
		expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');

		await user.click(screen.getByRole('button', { name: 'Hide password' }));
		expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'password');
	});

	it('U-03.1: the text reveal variant writes the names as words; helper text sits below', async () => {
		const user = userEvent.setup({ delay: null });
		render(PasswordField, {
			props: {
				label: 'Κωδικός',
				hideLabel: 'Απόκρυψη',
				showLabel: 'Εμφάνιση',
				revealVariant: 'text',
				helperText: 'Τουλάχιστον 8 χαρακτήρες.'
			}
		});
		await user.click(screen.getByRole('button', { name: 'Εμφάνιση' }));
		expect(screen.getByLabelText('Κωδικός')).toHaveAttribute('type', 'text');
		expect(screen.getByRole('button', { name: 'Απόκρυψη' })).toHaveAttribute(
			'aria-pressed',
			'true'
		);
		expect(screen.getByText('Τουλάχιστον 8 χαρακτήρες.')).toHaveClass('text-muted-foreground');
	});

	it('🔴 D-W61-4F: a stored secret — the field empty, «Αποθηκευμένο · …» in sight at rest, a new password, no spell checking, and read only when asked', () => {
		render(PasswordField, {
			props: {
				hideLabel: 'Απόκρυψη',
				showLabel: 'Εμφάνιση',
				label: 'Κωδικός',
				placeholder: 'Αποθηκευμένο · γράψτε μόνο για να αλλάξει',
				placeholderAtRest: true,
				autocomplete: 'new-password',
				spellcheck: false,
				autocapitalize: 'off',
				readonly: true,
				inputClass: 'read-only:text-muted-foreground'
			}
		});
		const input = screen.getByLabelText('Κωδικός') as HTMLInputElement;
		expect(input.value).toBe('');
		expect(input).toHaveAttribute('type', 'password');
		expect(input).toHaveAttribute('placeholder', 'Αποθηκευμένο · γράψτε μόνο για να αλλάξει');
		expect(input).toHaveAttribute('autocomplete', 'new-password');
		expect(input).toHaveAttribute('spellcheck', 'false');
		expect(input).toHaveAttribute('autocapitalize', 'off');
		expect(input).toHaveAttribute('readonly');
		expect(input).toHaveClass('read-only:text-muted-foreground');
	});

	it('🔴 D-W61-4F: a field that tells of a stored secret has no eye while it is empty, and gets it with the first letter', async () => {
		const user = userEvent.setup({ delay: null });
		const props = { hideLabel: 'Απόκρυψη', showLabel: 'Εμφάνιση', label: 'Κωδικός' };
		const { unmount } = render(PasswordField, {
			props: { ...props, placeholder: 'Αποθηκευμένο', placeholderAtRest: true }
		});
		expect(screen.queryByRole('button', { name: 'Εμφάνιση' })).not.toBeInTheDocument();
		await user.type(screen.getByLabelText('Κωδικός'), 'x');
		expect(screen.getByRole('button', { name: 'Εμφάνιση' })).toBeInTheDocument();
		unmount();

		render(PasswordField, { props });
		expect(screen.getByRole('button', { name: 'Εμφάνιση' })).toBeInTheDocument();
	});

	it('forwards the placeholder and reveals it only while focused', async () => {
		const user = userEvent.setup({ delay: null });
		render(PasswordField, {
			props: {
				hideLabel: 'Hide password',
				showLabel: 'Show password',
				label: 'Password',
				placeholder: 'Enter your password'
			}
		});
		const input = screen.getByLabelText('Password');

		expect(input).toHaveAttribute('placeholder', ' ');
		await user.click(input);
		expect(input).toHaveAttribute('placeholder', 'Enter your password');
		expect(input.className).not.toContain('placeholder:text-transparent');
	});
});
