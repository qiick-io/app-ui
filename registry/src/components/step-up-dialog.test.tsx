import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import i18n from 'i18next';
import { useState } from 'react';
import type { ComponentProps } from 'react';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import en from '../../locales/en.json';
import { StepUpDialog } from './step-up-dialog';

vi.mock('@inertiajs/react', () => ({ usePage: () => ({ props: {} }) }));

type Transport = ComponentProps<typeof StepUpDialog>['transport'];

const confirmation = {
    method: 'password' as const,
    expires_at: 300,
    proof: 'example-proof',
};

const reviewLabel = 'Review';

function setup(settings: Partial<Transport> = {}) {
    const transport = {
        methods: vi.fn(async () => ['password_and_totp', 'password'] as const),
        begin: vi.fn(async () => ({ attempt: 'one-use-attempt' })),
        verify: vi.fn(async () => confirmation),
        followProvider: vi.fn(),
        problem: () => 'invalid' as const,
        ...settings,
    };
    const confirmed = vi.fn();

    function Harness() {
        const [isOpen, setIsOpen] = useState(false);

        return (
            <>
                <input aria-label="Draft" defaultValue="Keep my changes" />
                <button type="button" onClick={() => setIsOpen(true)}>
                    {reviewLabel}
                </button>
                <StepUpDialog
                    open={isOpen}
                    transport={transport}
                    typedName="Example"
                    description="Change source trust"
                    onCancel={() => setIsOpen(false)}
                    onConfirmed={(value) => {
                        confirmed(value);
                        setIsOpen(false);
                    }}
                />
            </>
        );
    }

    render(<Harness />);
    const opener = screen.getByRole('button', { name: reviewLabel });
    opener.focus();
    fireEvent.click(opener);

    return { transport, confirmed, opener };
}

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
        interpolation: { escapeValue: false },
    });
});

afterEach(cleanup);

it('offers only server methods and sends the exact typed name with the selected attempt', async () => {
    const { transport, confirmed } = setup();
    await screen.findByLabelText(en.stepUp.code);
    expect(
        screen.getByRole('button', { name: en.stepUp.confirm }),
    ).toHaveProperty('disabled', true);
    fireEvent.click(
        screen.getByRole('button', { name: en.stepUp.anotherMethod }),
    );
    expect(
        screen.queryByRole('button', { name: en.stepUp.passkey }),
    ).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: en.stepUp.password }));
    expect(screen.queryByLabelText(en.stepUp.code)).toBeNull();
    fireEvent.change(screen.getByLabelText(en.stepUp.password), {
        target: { value: 'test-password' },
    });
    fireEvent.change(screen.getByLabelText(/Example/), {
        target: { value: 'Example' },
    });
    fireEvent.click(screen.getByRole('button', { name: en.stepUp.confirm }));

    await waitFor(() => expect(confirmed).toHaveBeenCalledWith(confirmation));
    expect(transport.begin).toHaveBeenCalledWith(
        'password',
        'Example',
        expect.any(AbortSignal),
    );
    expect(transport.verify).toHaveBeenCalledWith(
        'one-use-attempt',
        expect.objectContaining({
            password: 'test-password',
            typed_name: 'Example',
        }),
        expect.any(AbortSignal),
    );
});

it('abandons the action and returns focus while retaining the parent draft', async () => {
    const { transport, confirmed, opener } = setup();
    await screen.findByRole('alertdialog');
    fireEvent.keyDown(document, { key: 'Escape' });

    await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull());
    await waitFor(() => expect(document.activeElement).toBe(opener));
    expect(screen.getByLabelText('Draft')).toHaveProperty(
        'value',
        'Keep my changes',
    );
    expect(transport.verify).not.toHaveBeenCalled();
    expect(confirmed).not.toHaveBeenCalled();
});

it('blocks execution when there are no eligible methods', async () => {
    const { transport, confirmed } = setup({ methods: async () => [] });
    expect((await screen.findByRole('alert')).textContent).toBe(
        en.stepUp.blocked,
    );
    expect(
        screen.queryByRole('button', { name: en.stepUp.confirm }),
    ).toBeNull();
    expect(transport.begin).not.toHaveBeenCalled();
    expect(confirmed).not.toHaveBeenCalled();
});
