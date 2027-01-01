import {
    act,
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import i18n from 'i18next';
import { useState } from 'react';
import type { ComponentProps, ReactNode } from 'react';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import en from '../../locales/en.json';
import { StepUpDialog, StepUpForm } from './step-up-dialog';

vi.mock('@inertiajs/react', () => ({ usePage: () => ({ props: {} }) }));

type Transport = ComponentProps<typeof StepUpDialog>['transport'];

const confirmation = {
    method: 'password' as const,
    expires_at: 300,
    proof: 'example-proof',
};

const reviewLabel = 'Review';

/** Radio accessible names include the hint, so query the unique description. */
function methodRadio(description: string) {
    return screen.getByRole('radio', { name: new RegExp(description) });
}

function setup(
    settings: Partial<Transport> = {},
    options: {
        recoveryHref?: string;
        recoveryLabel?: string;
        blockedMessage?: string;
        blockedHelp?: ReactNode;
        submitAction?: () => number;
    } = {},
) {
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
        const [isExpired, setIsExpired] = useState(false);

        return (
            <>
                <input aria-label="Draft" defaultValue="Keep my changes" />
                <button type="button" onClick={() => setIsOpen(true)}>
                    {reviewLabel}
                </button>
                <StepUpDialog
                    key={isExpired ? 'expired' : 'initial'}
                    open={isOpen}
                    expired={isExpired}
                    recoveryHref={options.recoveryHref}
                    recoveryLabel={options.recoveryLabel}
                    blockedMessage={options.blockedMessage}
                    blockedHelp={options.blockedHelp}
                    transport={transport}
                    typedName="Example"
                    description="Change source trust"
                    onCancel={() => setIsOpen(false)}
                    onConfirmed={(value) => {
                        confirmed(value);

                        if (options.submitAction?.() === 423) {
                            setIsExpired(true);

                            return;
                        }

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
    class ResizeObserverStub {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    }
    Object.defineProperty(window, 'ResizeObserver', {
        writable: true,
        configurable: true,
        value: ResizeObserverStub,
    });
    Object.defineProperty(window, 'matchMedia', {
        writable: true,
        configurable: true,
        value: (query: string) => ({
            matches: query.includes('min-width: 640px'),
            media: query,
            onchange: null,
            addEventListener: vi.fn(),
            removeEventListener: vi.fn(),
            addListener: vi.fn(),
            removeListener: vi.fn(),
            dispatchEvent: vi.fn(),
        }),
    });
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
        interpolation: { escapeValue: false },
    });
});

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
});

it('discards credentials and an in-flight proof when the reviewed action list changes', async () => {
    const pending = Promise.withResolvers<typeof confirmation>();
    const transport: Transport = {
        methods: vi.fn(async () => ['password'] as const),
        begin: vi.fn(async () => ({ attempt: 'old-attempt' })),
        verify: vi.fn(() => pending.promise),
        followProvider: vi.fn(),
        problem: () => 'invalid',
    };
    const onConfirmed = vi.fn();
    const onCancel = vi.fn();
    const { rerender } = render(
        <StepUpForm
            reviewKey="old-review"
            transport={transport}
            onCancel={onCancel}
            onConfirmed={onConfirmed}
        />,
    );
    const password = await screen.findByLabelText(en.stepUp.password);
    fireEvent.change(password, { target: { value: 'test-password' } });
    fireEvent.click(screen.getByRole('button', { name: en.stepUp.continue }));
    await waitFor(() => expect(transport.verify).toHaveBeenCalledOnce());
    const verification = vi.mocked(transport.verify).mock.calls[0];

    rerender(
        <StepUpForm
            reviewKey="new-review"
            transport={transport}
            onCancel={onCancel}
            onConfirmed={onConfirmed}
        />,
    );
    expect(verification?.[2].aborted).toBe(true);
    expect(await screen.findByLabelText(en.stepUp.password)).toHaveProperty(
        'value',
        '',
    );
    await act(() => pending.resolve(confirmation));
    expect(onConfirmed).not.toHaveBeenCalled();
});

it('offers only server methods and sends the exact typed name with the selected attempt', async () => {
    const { transport, confirmed } = setup();
    expect(
        await screen.findByRole('radio', {
            name: new RegExp(en.stepUp.passwordAndTotp),
        }),
    ).toBeTruthy();
    expect(
        screen.queryByRole('radio', {
            name: new RegExp(en.stepUp.passkeyDescription),
        }),
    ).toBeNull();
    expect(screen.getAllByRole('radio')).toHaveLength(2);
    fireEvent.click(methodRadio(en.stepUp.passwordDescription));
    await screen.findByLabelText(en.stepUp.password);
    expect(screen.queryByLabelText(en.stepUp.code)).toBeNull();
    expect(
        screen.getByRole('button', { name: en.stepUp.continue }),
    ).toHaveProperty('disabled', true);
    fireEvent.change(screen.getByLabelText(en.stepUp.password), {
        target: { value: 'test-password' },
    });
    fireEvent.change(screen.getByLabelText(/Example/), {
        target: { value: 'Example' },
    });
    fireEvent.click(screen.getByRole('button', { name: en.stepUp.continue }));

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
    expect(await screen.findByText(en.stepUp.blocked)).toBeTruthy();
    expect(screen.getByText(en.stepUp.enrolMethod)).toBeTruthy();
    expect(
        screen.queryByRole('button', { name: en.stepUp.continue }),
    ).toBeNull();
    expect(transport.begin).not.toHaveBeenCalled();
    expect(confirmed).not.toHaveBeenCalled();
    expect(
        screen.queryByRole('link', { name: en.stepUp.setUpMethod }),
    ).toBeNull();
});

it('retries a failed method lookup and displays the newly available methods', async () => {
    const methods = vi
        .fn<Transport['methods']>()
        .mockRejectedValueOnce(new Error('Network unavailable'))
        .mockResolvedValueOnce(['password']);
    setup({ methods });

    expect((await screen.findByRole('alert')).textContent).toBe(
        en.stepUp.loadFailed,
    );
    fireEvent.click(screen.getByRole('button', { name: en.pageLoad.retry }));
    const passwordField = await screen.findByLabelText(en.stepUp.password);
    expect(methods).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(document.activeElement).toBe(passwordField);
});

it('offers a primary recovery link in the footer when confirmation is blocked', async () => {
    const recoveryHref = '/settings/security';
    const recoveryLabel = 'Open security settings';
    setup({ methods: async () => [] }, { recoveryHref, recoveryLabel });
    const cancelButton = screen.getByRole('button', { name: en.common.cancel });
    expect(document.activeElement).toBe(cancelButton);

    const recoveryLink = await screen.findByRole('link', {
        name: recoveryLabel,
    });
    const warning = screen.getByRole('status');
    expect(recoveryLink.getAttribute('href')).toBe(recoveryHref);
    expect(recoveryLink.parentElement).toBe(cancelButton.parentElement);
    expect(recoveryLink.classList.contains('bg-primary')).toBe(true);
    expect(warning.classList.contains('text-warning')).toBe(true);
    expect(warning.textContent).toBe(en.stepUp.blocked);
});

it('explains a blocked action and offers secondary help while keeping enrollment primary', async () => {
    const blockedMessage =
        'Add a stronger sign-in method to approve this change.';
    const blockedHelpLabel = 'Account recovery';
    setup(
        { methods: async () => [] },
        {
            recoveryHref: '/settings/security',
            blockedMessage,
            blockedHelp: <a href="/account-recovery">{blockedHelpLabel}</a>,
        },
    );

    const warning = await screen.findByText(blockedMessage);
    const help = screen.getByRole('link', { name: blockedHelpLabel });
    const primary = screen.getByRole('link', { name: en.stepUp.setUpMethod });
    expect(warning.closest('[role="status"]')?.contains(help)).toBe(true);
    expect(screen.queryByText(en.stepUp.blocked)).toBeNull();
    expect(primary.getAttribute('href')).toBe('/settings/security');
    expect(primary.parentElement).toBe(
        screen.getByRole('button', { name: en.common.cancel }).parentElement,
    );
});

it('hides enrollment guidance and retry when the session ended', async () => {
    const recoveryHref = '/settings/security';
    setup(
        {
            methods: async () => {
                throw new Error('Session ended');
            },
            problem: () => 'session-ended',
        },
        { recoveryHref },
    );
    expect((await screen.findByRole('alert')).textContent).toBe(
        en.stepUp.sessionEnded,
    );
    expect(
        screen.queryByRole('link', { name: en.stepUp.setUpMethod }),
    ).toBeNull();
    expect(
        screen.queryByRole('button', { name: en.pageLoad.retry }),
    ).toBeNull();
});

it('decodes browser passkey options and encodes the assertion as base64url', async () => {
    const bytes = (...values: number[]) => Uint8Array.from(values).buffer;
    class Assertion {
        authenticatorData = bytes(255, 254);
        clientDataJSON = bytes(250);
        signature = bytes(251);
        userHandle = bytes(255);
    }
    class Credential {
        id = '-_8';
        rawId = bytes(251, 255);
        response = new Assertion();
    }
    const get = vi.fn(async () => new Credential());
    vi.stubGlobal('PublicKeyCredential', Credential);
    vi.stubGlobal('AuthenticatorAssertionResponse', Assertion);
    vi.stubGlobal('navigator', { credentials: { get } });

    const { transport } = setup({
        methods: vi.fn(async () => ['passkey'] as const),
        begin: vi.fn(async () => ({
            attempt: 'passkey-attempt',
            public_key: {
                challenge: '-_8',
                allowCredentials: [{ id: '_w', type: 'public-key' }],
            },
        })),
    });
    const button = await screen.findByRole('button', {
        name: en.stepUp.continue,
    });
    fireEvent.change(screen.getByLabelText(/Example/), {
        target: { value: 'Example' },
    });
    fireEvent.click(button);

    await waitFor(() =>
        expect(transport.verify).toHaveBeenCalledWith(
            'passkey-attempt',
            expect.objectContaining({
                assertion: {
                    id: '-_8',
                    rawId: '-_8',
                    type: 'public-key',
                    response: {
                        authenticatorData: '__4',
                        clientDataJSON: '-g',
                        signature: '-w',
                        userHandle: '_w',
                    },
                },
            }),
            expect.any(AbortSignal),
        ),
    );
    expect(transport.methods).toHaveBeenCalledWith(
        true,
        expect.any(AbortSignal),
    );
    expect(get).toHaveBeenCalledWith({
        signal: expect.any(AbortSignal),
        publicKey: expect.objectContaining({
            challenge: bytes(251, 255),
            allowCredentials: [
                { id: bytes(255), type: 'public-key', transports: undefined },
            ],
            userVerification: 'required',
        }),
    });
});

it('redirects to the linked provider with no local credential submission', async () => {
    const redirect = 'https://idp.example.test/authorize';
    const { transport } = setup({
        methods: async () => ['identity_provider'],
        begin: async () => ({ attempt: 'provider-attempt', redirect }),
    });
    const button = await screen.findByRole('button', {
        name: en.stepUp.continue,
    });
    fireEvent.change(screen.getByLabelText(/Example/), {
        target: { value: 'Example' },
    });
    fireEvent.click(button);

    await waitFor(() =>
        expect(transport.followProvider).toHaveBeenCalledWith(redirect),
    );
    expect(transport.verify).not.toHaveBeenCalled();
});

it('requests fresh confirmation after a protected submission returns 423 and keeps the draft', async () => {
    const submitAction = vi.fn(() => 423);
    const { transport } = setup(
        { methods: vi.fn(async () => ['password'] as const) },
        { submitAction },
    );
    fireEvent.change(await screen.findByLabelText(en.stepUp.password), {
        target: { value: 'test-password' },
    });
    fireEvent.change(screen.getByLabelText(/Example/), {
        target: { value: 'Example' },
    });
    fireEvent.click(screen.getByRole('button', { name: en.stepUp.continue }));

    expect(await screen.findByText(en.stepUp.expired)).toBeTruthy();
    expect(await screen.findByLabelText(en.stepUp.password)).toHaveProperty(
        'value',
        '',
    );
    expect(screen.getByLabelText('Draft')).toHaveProperty(
        'value',
        'Keep my changes',
    );
    expect(submitAction).toHaveBeenCalledOnce();
    expect(transport.methods).toHaveBeenCalledTimes(2);
});

it('lists every offered method as a radio card and preselects the first server method', async () => {
    setup({
        methods: vi.fn(async () => ['passkey', 'password'] as const),
    });
    const passkey = await screen.findByRole('radio', {
        name: new RegExp(en.stepUp.passkey),
    });
    expect(passkey.getAttribute('aria-checked')).toBe('true');
    expect(methodRadio(en.stepUp.passwordDescription)).toBeTruthy();
    expect(screen.queryByLabelText(en.stepUp.password)).toBeNull();
    expect(
        screen.queryByRole('button', { name: en.stepUp.anotherMethod }),
    ).toBeNull();
    const passwordRadio = methodRadio(en.stepUp.passwordDescription);
    passwordRadio.focus();
    fireEvent.click(passwordRadio);
    expect(await screen.findByLabelText(en.stepUp.password)).toBeTruthy();
    expect(document.activeElement).toBe(passwordRadio);
});

it('keeps authenticator selected when the server lists it before a linked provider', async () => {
    setup({
        methods: vi.fn(async () => ['totp', 'identity_provider'] as const),
    });
    const totp = await screen.findByRole('radio', {
        name: new RegExp(en.stepUp.totpDescription),
    });
    expect(totp.getAttribute('aria-checked')).toBe('true');
    expect(
        methodRadio(en.stepUp.identityProviderDescription).getAttribute(
            'aria-checked',
        ),
    ).toBe('false');
});

it('submits from Enter on a radio card without opening a second dialog', async () => {
    const { transport, confirmed } = setup({
        methods: vi.fn(async () => ['password_and_totp', 'password'] as const),
    });
    const passwordAndTotp = await screen.findByRole('radio', {
        name: new RegExp(en.stepUp.passwordAndTotp),
    });
    fireEvent.change(await screen.findByLabelText(en.stepUp.password), {
        target: { value: 'test-password' },
    });
    fireEvent.change(screen.getByLabelText(en.stepUp.code), {
        target: { value: '123456' },
    });
    fireEvent.change(screen.getByLabelText(/Example/), {
        target: { value: 'Example' },
    });
    fireEvent.keyDown(passwordAndTotp, { key: 'Enter' });

    await waitFor(() =>
        expect(transport.begin).toHaveBeenCalledWith(
            'password_and_totp',
            'Example',
            expect.any(AbortSignal),
        ),
    );
    await waitFor(() => expect(confirmed).toHaveBeenCalled());
    expect(
        screen.queryByRole('button', { name: en.stepUp.anotherMethod }),
    ).toBeNull();
});

it('shows a verification error under the credential field', async () => {
    setup({
        methods: vi.fn(async () => ['password'] as const),
        verify: vi.fn(async () => {
            throw new Error('invalid');
        }),
    });
    fireEvent.change(await screen.findByLabelText(en.stepUp.password), {
        target: { value: 'wrong-password' },
    });
    fireEvent.change(screen.getByLabelText(/Example/), {
        target: { value: 'Example' },
    });
    fireEvent.click(screen.getByRole('button', { name: en.stepUp.continue }));

    const error = await screen.findByRole('alert');
    expect(error.textContent).toBe(en.stepUp.invalid);
    expect(
        screen
            .getByLabelText(en.stepUp.password)
            .getAttribute('aria-describedby'),
    ).toBe(error.id);
});

it('goes straight to the only eligible method and still names it', async () => {
    setup({ methods: vi.fn(async () => ['password'] as const) });
    expect(await screen.findByLabelText(en.stepUp.password)).toBeTruthy();
    expect(screen.getByText(en.stepUp.methodPassword)).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(
        screen.getByRole('button', { name: en.stepUp.continue }),
    ).toBeTruthy();
});

it('names a sole passkey or linked-provider method without a picker', async () => {
    setup({ methods: vi.fn(async () => ['passkey'] as const) });
    expect(await screen.findByText(en.stepUp.passkey)).toBeTruthy();
    expect(screen.getByText(en.stepUp.passkeyDescription)).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();

    cleanup();
    setup({ methods: vi.fn(async () => ['identity_provider'] as const) });
    expect(await screen.findByText(en.stepUp.identityProvider)).toBeTruthy();
    expect(
        screen.getByText(en.stepUp.identityProviderDescription),
    ).toBeTruthy();
    expect(screen.queryByRole('radio')).toBeNull();
});

it('keeps radio focus after choosing a method that reveals a credential field', async () => {
    setup({
        methods: vi.fn(async () => ['passkey', 'totp', 'password'] as const),
    });
    const passkey = await screen.findByRole('radio', {
        name: new RegExp(en.stepUp.passkeyDescription),
    });
    passkey.focus();
    const totp = methodRadio(en.stepUp.totpDescription);
    fireEvent.click(totp);
    const codeField = await screen.findByLabelText(en.stepUp.code);
    totp.focus();
    expect(document.activeElement).toBe(totp);
    expect(document.activeElement).not.toBe(codeField);
    fireEvent.keyDown(totp, { key: 'ArrowDown' });
    expect(screen.getByLabelText(en.stepUp.code)).toBeTruthy();
});

it('keeps Cancel available during a pending attempt and aborts it', async () => {
    let beginSignal: AbortSignal | undefined;
    setup({
        methods: vi.fn(async () => ['passkey'] as const),
        begin: vi.fn((_method, _typedName, signal: AbortSignal) => {
            beginSignal = signal;

            return new Promise<never>(() => undefined);
        }),
    });
    fireEvent.change(await screen.findByLabelText(/Example/), {
        target: { value: 'Example' },
    });
    fireEvent.click(screen.getByRole('button', { name: en.stepUp.continue }));
    const cancelButton = screen.getByRole('button', { name: en.common.cancel });
    await waitFor(() => expect(beginSignal).toBeDefined());
    expect(cancelButton).toHaveProperty('disabled', false);
    fireEvent.click(cancelButton);
    await waitFor(() => expect(beginSignal?.aborted).toBe(true));
    expect(screen.queryByRole('alertdialog')).toBeNull();
});

it('shows a short description on each method card', async () => {
    setup({
        methods: vi.fn(
            async () => ['password_and_totp', 'identity_provider'] as const,
        ),
    });
    expect(
        await screen.findByRole('radio', {
            name: new RegExp(en.stepUp.passwordAndTotp),
        }),
    ).toBeTruthy();
    expect(screen.getByText(en.stepUp.passwordAndTotpDescription)).toBeTruthy();
    expect(
        screen.getByText(en.stepUp.identityProviderDescription),
    ).toBeTruthy();
    expect(await screen.findByLabelText(en.stepUp.password)).toBeTruthy();
});
