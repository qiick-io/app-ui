import {
    cleanup,
    fireEvent,
    render,
    screen,
    waitFor,
} from '@testing-library/react';
import { createInstance } from 'i18next';
import { useState } from 'react';
import { I18nextProvider } from 'react-i18next';
import { afterEach, expect, it } from 'vitest';
import { AssistantPanel } from '@/components/ai/assistant-panel';
import { TooltipProvider } from '@/components/ui/tooltip';
import english from '../../../locales/en.json';

afterEach(cleanup);

it('focuses the named Close button for a disabled composer and restores the opener', async () => {
    const i18n = createInstance();
    await i18n.init({ lng: 'en', resources: { en: { translation: english } } });

    const openerName = 'Open assistant';
    const unavailableMessage = 'Assistant unavailable';

    function PanelProbe() {
        const [isOpen, setIsOpen] = useState(false);

        return (
            <>
                <button type="button" onClick={() => setIsOpen(true)}>
                    {openerName}
                </button>
                <AssistantPanel
                    open={isOpen}
                    onOpenChange={setIsOpen}
                    composer={<textarea disabled aria-label="Message" />}
                >
                    <p>{unavailableMessage}</p>
                </AssistantPanel>
            </>
        );
    }

    render(
        <I18nextProvider i18n={i18n}>
            <TooltipProvider>
                <PanelProbe />
            </TooltipProvider>
        </I18nextProvider>,
    );

    const opener = screen.getByRole('button', {
        name: openerName,
    });
    opener.focus();
    fireEvent.click(opener);

    const drawer = screen.getByRole('dialog', {
        name: 'New chat',
    });
    const overlay = document.querySelector<HTMLElement>(
        '[data-slot="drawer-overlay"]',
    );

    const close = screen.getByRole('button', { name: 'Close' });
    await waitFor(() => expect(document.activeElement).toBe(close));
    // jsdom does not finish Vaul's exit animations. Exercise the reduced-motion path.
    drawer.style.animationName = 'none';
    overlay?.style.setProperty('animation-name', 'none');
    fireEvent.keyDown(close, { key: 'Escape' });
    await waitFor(() => expect(document.activeElement).toBe(opener));
});
