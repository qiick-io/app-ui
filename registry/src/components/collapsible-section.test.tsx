import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { CollapsibleSection } from '@/components/collapsible-section';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import en from '../../locales/en.json';

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
        interpolation: { escapeValue: false },
    });
});

/** Fixture copy as values: the i18n ratchet flags JSX text, even in tests. */
const sectionContent = 'Sync schedule';
const dialogTitle = 'Add source';

afterEach(() => {
    cleanup();
});

describe('CollapsibleSection', () => {
    it('starts closed with the localized default label and its hint as the description', () => {
        render(
            <CollapsibleSection hint="Visibility, sharing and sync schedule">
                <span>{sectionContent}</span>
            </CollapsibleSection>,
        );

        const trigger = screen.getByRole('button', { name: 'Advanced' });

        expect(trigger).toHaveProperty('type', 'button');
        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(trigger.getAttribute('aria-describedby')).toBeTruthy();
        expect(
            document.getElementById(
                trigger.getAttribute('aria-describedby') ?? '',
            )?.textContent,
        ).toBe('Visibility, sharing and sync schedule');
        expect(screen.queryByText('Sync schedule')).toBeNull();
    });

    it('opens the section it controls and closes it again', () => {
        render(
            <CollapsibleSection label="More options">
                <span>{sectionContent}</span>
            </CollapsibleSection>,
        );

        const trigger = screen.getByRole('button', { name: 'More options' });

        fireEvent.click(trigger);

        expect(trigger.getAttribute('aria-expanded')).toBe('true');
        expect(trigger.getAttribute('data-state')).toBe('open');
        expect(
            document
                .getElementById(trigger.getAttribute('aria-controls') ?? '')
                ?.contains(screen.getByText('Sync schedule')),
        ).toBe(true);

        fireEvent.click(trigger);

        expect(trigger.getAttribute('aria-expanded')).toBe('false');
        expect(screen.queryByText('Sync schedule')).toBeNull();
    });

    it('honours a controlled open state, so a form can open it on a validation error', () => {
        render(
            <CollapsibleSection open label="Advanced">
                <span>{sectionContent}</span>
            </CollapsibleSection>,
        );

        expect(screen.getByText('Sync schedule')).toBeTruthy();
    });

    it('is one keyboard stop with a hidden chevron, also inside a dialog', () => {
        render(
            <Dialog open>
                <DialogContent aria-describedby={undefined}>
                    <DialogTitle>{dialogTitle}</DialogTitle>
                    <CollapsibleSection>
                        <span>{sectionContent}</span>
                    </CollapsibleSection>
                </DialogContent>
            </Dialog>,
        );

        const dialog = screen.getByRole('dialog');
        const trigger = screen.getByRole('button', { name: 'Advanced' });

        expect(dialog.contains(trigger)).toBe(true);
        expect(trigger.tabIndex).toBe(0);
        expect(trigger.querySelector('svg')?.getAttribute('aria-hidden')).toBe(
            'true',
        );
        // A native button turns Enter and Space into a click.
        expect(trigger.tagName).toBe('BUTTON');

        fireEvent.click(trigger);

        expect(dialog.contains(screen.getByText('Sync schedule'))).toBe(true);
    });
});
