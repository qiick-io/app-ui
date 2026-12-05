import {
    cleanup,
    fireEvent,
    render,
    screen,
    within,
} from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { TooltipProvider } from '@/components/ui/tooltip';
import en from '../../../../locales/en.json';
import { WebhookEndpointTable } from './webhook-endpoint-table';
import type { WebhookEndpointRow } from './webhook-endpoint-table';

const activeEndpoint: WebhookEndpointRow = {
    public_id: 'webhook-active',
    url: 'https://receiver.example/events',
    is_active: true,
    events: ['record.created'],
    recent_deliveries: [
        {
            public_id: 'test-delivery',
            event_type: 'webhook.test',
            status: 'failed',
            http_status: 503,
            created_at: '2026-12-05T10:00:00Z',
        },
    ],
};
const inactiveEndpoint: WebhookEndpointRow = {
    public_id: 'webhook-inactive',
    url: 'https://receiver.example/backup',
    is_active: false,
    events: ['record.created'],
    recent_deliveries: [],
};

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
    });
});

afterEach(cleanup);

it('shows only the five newest summaries from the ordered history', () => {
    const exampleSummary = activeEndpoint.recent_deliveries[0];
    const endpoint = {
        ...activeEndpoint,
        recent_deliveries: Array.from({ length: 6 }, (_, position) => ({
            ...exampleSummary,
            public_id: `delivery-${position}`,
            event_type: `record.example_${position}`,
        })),
    };

    render(
        <TooltipProvider>
            <WebhookEndpointTable
                endpoints={[endpoint]}
                formatDateTime={(value) => value}
            />
        </TooltipProvider>,
    );
    fireEvent.click(
        screen.getByRole('button', { name: en.webhooks.showHistory }),
    );

    expect(screen.getAllByRole('listitem')).toHaveLength(5);
    expect(screen.queryByText('record.example_5')).toBeNull();
    expect(screen.queryByRole('button', { name: en.webhooks.test })).toBeNull();
});

it('targets one endpoint, and history stays with the endpoint that received the delivery', () => {
    const onTest = vi.fn();
    const onEdit = vi.fn();
    render(
        <TooltipProvider>
            <WebhookEndpointTable
                endpoints={[activeEndpoint, inactiveEndpoint]}
                formatDateTime={(value) => value}
                actions={{ onEdit, onTest }}
            />
        </TooltipProvider>,
    );
    const activeRow = within(
        screen.getByRole('row', { name: /receiver.example\/events/ }),
    );
    const inactiveRow = within(
        screen.getByRole('row', { name: /receiver.example\/backup/ }),
    );

    expect(
        inactiveRow.getByRole('button', { name: en.webhooks.test }),
    ).toHaveProperty('disabled', true);
    fireEvent.click(activeRow.getByRole('button', { name: en.webhooks.test }));
    fireEvent.click(activeRow.getByRole('button', { name: en.webhooks.edit }));

    expect(onTest).toHaveBeenCalledExactlyOnceWith(activeEndpoint.public_id);
    expect(onEdit).toHaveBeenCalledExactlyOnceWith(activeEndpoint);
    expect(screen.queryByText('HTTP 503')).toBeNull();

    fireEvent.click(
        inactiveRow.getByRole('button', { name: en.webhooks.showHistory }),
    );
    expect(screen.getByText(en.webhooks.noDeliveries)).toBeTruthy();
    expect(screen.queryByText('HTTP 503')).toBeNull();

    fireEvent.click(
        activeRow.getByRole('button', { name: en.webhooks.showHistory }),
    );
    expect(screen.getByText('HTTP 503')).toBeTruthy();
    expect(screen.getByText(en.webhooks.delivery.failed)).toBeTruthy();
});
