import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PasswordInput } from '@/components/password-input';
import { evaluatePasswordStrength } from '@/lib/password-strength';
import en from '../../locales/en.json';

const guidance =
    'Use at least 15 characters, up to 128. A few unrelated words make a strong password; you do not need symbols or numbers.';

vi.mock('@inertiajs/react', () => ({
    usePage: () => ({
        props: { passwordGuidance: guidance, passwordMinLength: 15 },
    }),
}));

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
        interpolation: { escapeValue: false },
    });
});

afterEach(() => {
    cleanup();
});

describe('evaluatePasswordStrength', () => {
    it('counts length only, in code points', () => {
        expect(evaluatePasswordStrength('Aa1!Aa1!Aa1', 15).level).toBe('weak');
        expect(evaluatePasswordStrength('a'.repeat(12), 15)).toEqual({
            level: 'medium',
            progress: 80,
            meetsPolicy: false,
        });
        // 15 emoji are 30 UTF-16 units but 15 characters for the server.
        expect(evaluatePasswordStrength('🔒'.repeat(15), 15)).toEqual({
            level: 'strong',
            progress: 100,
            meetsPolicy: true,
        });
        expect(evaluatePasswordStrength('a'.repeat(8), 8).meetsPolicy).toBe(
            true,
        );
    });
});

describe('PasswordInput', () => {
    it('shows the meter and the server guidance on a new-password field, linked to the input', () => {
        render(<PasswordInput aria-label="Password" isNewPassword />);
        const input = screen.getByLabelText('Password');

        expect(input).toHaveProperty('autocomplete', 'new-password');
        expect(screen.getByText(guidance)).toBeTruthy();
        expect(screen.getByText('Weak')).toBeTruthy();

        fireEvent.change(input, { target: { value: 'correct horse battery' } });

        expect(screen.getByText('Strong')).toBeTruthy();
        expect(screen.getByText('Meets the password policy.')).toBeTruthy();

        const describedBy = (input.getAttribute('aria-describedby') ?? '')
            .split(' ')
            .map(
                (identifier) =>
                    document.getElementById(identifier)?.textContent,
            );

        expect(describedBy).toEqual([guidance, 'Meets the password policy.']);
    });

    it('shows no meter or guidance on a current-password field and toggles visibility', () => {
        render(
            <PasswordInput
                aria-label="Current password"
                autoComplete="current-password"
                aria-describedby="current-password-error"
            />,
        );
        const input = screen.getByLabelText('Current password');

        expect(screen.queryByText(guidance)).toBeNull();
        expect(input.getAttribute('aria-describedby')).toBe(
            'current-password-error',
        );
        expect(input.getAttribute('type')).toBe('password');

        fireEvent.click(screen.getByRole('button', { name: 'Show password' }));

        expect(input.getAttribute('type')).toBe('text');
    });
});
