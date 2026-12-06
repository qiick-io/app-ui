import { cleanup, render, screen, within } from '@testing-library/react';
import type { ReactNode } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { FormFooterActions } from '@/components/form-footer-actions';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogBody,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: (key: string) => key }),
}));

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

afterEach(() => {
    cleanup();
});

/**
 * Mirrors product call sites that use Header + fields + Footer without an
 * explicit DialogBody (Externa URL import, Excubia token, Instituta passkey).
 */
describe('DialogContent sticky slots', () => {
    it('pins DialogHeader and DialogFooter outside the scrolling body', () => {
        render(
            <Dialog open>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Import from URL</DialogTitle>
                        <DialogDescription>
                            Download a remote file.
                        </DialogDescription>
                    </DialogHeader>
                    <Input aria-label="URL" defaultValue="https://example.test" />
                    <DialogFooter>
                        <Button type="button" variant="outline">
                            Cancel
                        </Button>
                        <Button type="button">Import</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>,
        );

        const content = document.querySelector('[data-slot="dialog-content"]');
        const body = document.querySelector('[data-slot="dialog-body"]');
        const header = document.querySelector('[data-slot="dialog-header"]');
        const footer = document.querySelector('[data-slot="dialog-footer"]');

        expect(content).toBeTruthy();
        expect(body).toBeTruthy();
        expect(header).toBeTruthy();
        expect(footer).toBeTruthy();
        expect(content?.getAttribute('data-layout')).toBe('sticky');
        expect(body?.contains(header)).toBe(false);
        expect(body?.contains(footer)).toBe(false);
        expect(body?.querySelector('input')).toBeTruthy();
        expect(
            within(screen.getByRole('dialog')).getByRole('button', {
                name: 'Import',
            }),
        ).toBeTruthy();
    });

    it('keeps a single explicit DialogBody without wrapping it again', () => {
        render(
            <Dialog open>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Review checklist</DialogTitle>
                    </DialogHeader>
                    <DialogBody>
                        <p>Only one body.</p>
                    </DialogBody>
                    <DialogFooter>
                        <Button type="button">Confirm</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>,
        );

        const bodies = document.querySelectorAll('[data-slot="dialog-body"]');

        expect(bodies).toHaveLength(1);
        expect(bodies[0]?.textContent).toContain('Only one body.');
        expect(
            document.querySelector('[data-slot="dialog-footer"]'),
        ).toBeTruthy();
    });

    it('keeps sibling alerts when an explicit DialogBody is present', () => {
        render(
            <Dialog open>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Save changes</DialogTitle>
                    </DialogHeader>
                    <p role="alert">This action affects all users.</p>
                    <DialogBody>
                        <Input aria-label="Name" defaultValue="Acme" />
                    </DialogBody>
                    <DialogFooter>
                        <Button type="button">Save</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>,
        );

        const body = document.querySelector('[data-slot="dialog-body"]');
        const warning = screen.getByRole('alert');

        expect(warning.textContent).toBe('This action affects all users.');
        expect(body?.contains(warning)).toBe(true);
        expect(body?.querySelector('input')).toBeTruthy();
        expect(
            within(screen.getByRole('dialog')).getByRole('button', {
                name: 'Save',
            }),
        ).toBeTruthy();
        expect(
            document.querySelector('[data-slot="dialog-footer"]')?.contains(
                screen.getByRole('button', { name: 'Save' }),
            ),
        ).toBe(true);
    });

    it('pins a bare FormFooterActions child as the footer', () => {
        render(
            <Dialog open>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Rename file</DialogTitle>
                    </DialogHeader>
                    <Input aria-label="File name" defaultValue="report.pdf" />
                    <FormFooterActions
                        primaryLabel="Save name"
                        primaryType="button"
                        onCancel={() => undefined}
                    />
                </DialogContent>
            </Dialog>,
        );

        const body = document.querySelector('[data-slot="dialog-body"]');
        const footerGroup = screen.getByRole('group');

        expect(body?.contains(footerGroup)).toBe(false);
        expect(
            within(footerGroup).getByRole('button', { name: 'Save name' }),
        ).toBeTruthy();
    });

    it('rebuilds sticky slots inside a single Form-like wrapper', () => {
        function FakeForm({
            children,
            className,
        }: {
            children: ReactNode;
            className?: string;
        }) {
            return (
                <form data-test="fake-form" className={className}>
                    {children}
                </form>
            );
        }

        render(
            <Dialog open>
                <DialogContent>
                    <FakeForm>
                        <DialogHeader>
                            <DialogTitle>Create agent</DialogTitle>
                        </DialogHeader>
                        <Input aria-label="Name" defaultValue="" />
                        <DialogFooter>
                            <Button type="submit">Add</Button>
                        </DialogFooter>
                    </FakeForm>
                </DialogContent>
            </Dialog>,
        );

        const form = document.querySelector('[data-test="fake-form"]');
        const body = form?.querySelector('[data-slot="dialog-body"]');
        const header = form?.querySelector('[data-slot="dialog-header"]');
        const footer = form?.querySelector('[data-slot="dialog-footer"]');

        expect(form?.className).toContain('flex');
        expect(header).toBeTruthy();
        expect(footer).toBeTruthy();
        expect(body?.contains(header as Node)).toBe(false);
        expect(body?.contains(footer as Node)).toBe(false);
        expect(body?.querySelector('input')).toBeTruthy();
    });
});
