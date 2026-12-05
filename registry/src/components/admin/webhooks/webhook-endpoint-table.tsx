import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, Send } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
    DataTable,
    DataTableRowActions,
    dataTableExpandColumn,
} from '@/components/admin/data-table';
import { HeaderIconButton } from '@/components/admin/header-icon-button';
import { TruncatedText } from '@/components/admin/truncated-text';
import type { TablePaginationState } from '@/components/layout/page-layout';
import { Badge } from '@/components/ui/badge';
import type { WebhookEndpointValues } from './webhook-endpoint-drawer';

const RECENT_DELIVERY_LIMIT = 5;

type WebhookDeliveryStatus =
    'pending' | 'delivered' | 'failed' | 'refused' | 'exhausted' | 'cancelled';

type WebhookDeliverySummary = {
    public_id: string;
    event_type: string;
    status: WebhookDeliveryStatus;
    http_status: number | null;
    created_at: string;
};

export type WebhookEndpointRow = WebhookEndpointValues & {
    public_id: string;
    recent_deliveries: WebhookDeliverySummary[];
};

type WebhookEndpointTableProps = {
    endpoints: WebhookEndpointRow[];
    pagination?: TablePaginationState;
    emptyState?: ReactNode;
    formatDateTime: (dateTime: string) => string;
    actions?: {
        onEdit: (endpoint: WebhookEndpointRow) => void;
        onTest: (endpointId: string) => void;
        isTestPending?: (endpointId: string) => boolean;
    };
};

/** List webhook endpoints and expose only a bounded, redacted delivery summary for each. */
export function WebhookEndpointTable({
    endpoints,
    pagination,
    emptyState,
    formatDateTime,
    actions,
}: WebhookEndpointTableProps) {
    const { t } = useTranslation();
    const columns: ColumnDef<WebhookEndpointRow, unknown>[] = [
        dataTableExpandColumn({
            expandLabel: t('webhooks.showHistory'),
            collapseLabel: t('webhooks.hideHistory'),
        }),
        {
            id: 'name',
            header: t('webhooks.url'),
            cell: ({ row }) => (
                <TruncatedText
                    text={row.original.url}
                    className="font-medium"
                />
            ),
        },
        {
            id: 'events',
            header: t('webhooks.events'),
            cell: ({ row }) => (
                <TruncatedText
                    text={row.original.events.join(', ')}
                    className="max-w-60"
                />
            ),
        },
        {
            id: 'status',
            header: t('webhooks.status'),
            cell: ({ row }) => (
                <Badge variant={row.original.is_active ? 'success' : 'outline'}>
                    {t(
                        row.original.is_active
                            ? 'webhooks.active'
                            : 'webhooks.inactive',
                    )}
                </Badge>
            ),
        },
    ];

    if (actions) {
        columns.push({
            id: 'actions',
            header: t('webhooks.actions'),
            meta: { isRowClickIgnored: true },
            cell: ({ row }) => {
                const endpoint = row.original;
                const isTestPending =
                    actions.isTestPending?.(endpoint.public_id) === true;

                return (
                    <DataTableRowActions
                        label={t('webhooks.actionsFor', { url: endpoint.url })}
                    >
                        <HeaderIconButton
                            type="button"
                            size="icon-sm"
                            label={t('webhooks.edit')}
                            onClick={() => actions.onEdit(endpoint)}
                        >
                            <Pencil aria-hidden="true" />
                        </HeaderIconButton>
                        <HeaderIconButton
                            label={t(
                                isTestPending
                                    ? 'webhooks.testPending'
                                    : 'webhooks.test',
                            )}
                            type="button"
                            size="icon-sm"
                            disabled={!endpoint.is_active || isTestPending}
                            onClick={() => actions.onTest(endpoint.public_id)}
                        >
                            <Send aria-hidden="true" />
                        </HeaderIconButton>
                    </DataTableRowActions>
                );
            },
        });
    }

    return (
        <DataTable
            columns={columns}
            data={endpoints}
            getRowId={(endpoint) => endpoint.public_id}
            pagination={pagination}
            columnPinning={{
                left: ['expand', 'name'],
                right: actions ? ['actions'] : [],
            }}
            emptyState={emptyState}
            renderExpandedRow={(endpoint) => (
                <div className="space-y-2 py-2">
                    <p className="font-medium">
                        {t('webhooks.recentDeliveries')}
                    </p>
                    {endpoint.recent_deliveries.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            {t('webhooks.noDeliveries')}
                        </p>
                    ) : (
                        <ul className="space-y-1">
                            {endpoint.recent_deliveries
                                .slice(0, RECENT_DELIVERY_LIMIT)
                                .map((delivery) => (
                                    <li
                                        key={delivery.public_id}
                                        className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
                                    >
                                        <span>{delivery.event_type}</span>
                                        <span>
                                            {t(
                                                `webhooks.delivery.${delivery.status}`,
                                            )}
                                        </span>
                                        {delivery.http_status !== null && (
                                            <span>
                                                {t('webhooks.httpStatus', {
                                                    status: delivery.http_status,
                                                })}
                                            </span>
                                        )}
                                        <time
                                            dateTime={delivery.created_at}
                                            className="text-muted-foreground"
                                        >
                                            {formatDateTime(
                                                delivery.created_at,
                                            )}
                                        </time>
                                    </li>
                                ))}
                        </ul>
                    )}
                </div>
            )}
        />
    );
}
