import type { ColumnDef } from '@tanstack/react-table';
import { Pencil, RotateCw, Send } from 'lucide-react';
import { useId } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import {
    DataTable,
    DataTableRowActions,
    dataTableExpandColumn,
} from '@/components/admin/data-table';
import { HeaderIconButton } from '@/components/admin/header-icon-button';
import { TruncatedText } from '@/components/admin/truncated-text';
import { ConfirmDestructiveDialog } from '@/components/confirm-destructive-dialog';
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
        onRotate: (
            endpoint: WebhookEndpointRow,
            returnFocusTargetSelector: string,
        ) => void;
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
    const tableId = useId();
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
            // Three 24px buttons, two gaps and cell padding.
            size: 96,
            header: t('webhooks.actions'),
            meta: { isRowClickIgnored: true },
            cell: ({ row }) => {
                const endpoint = row.original;
                const rotateActionId = `${tableId}-rotate-${endpoint.public_id}`;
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
                            id={rotateActionId}
                            type="button"
                            size="icon-sm"
                            label={t('webhooks.rotateSecret')}
                            onClick={() =>
                                actions.onRotate(
                                    endpoint,
                                    `[id="${rotateActionId}"]`,
                                )
                            }
                        >
                            <RotateCw aria-hidden="true" />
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

type WebhookSecretRotationDialogProps = {
    endpointUrl: string | null;
    returnFocusTargetSelector?: string;
    /** Localized grace duration applied by the server, or null for immediate retirement. */
    gracePeriodLabel: string | null;
    isRotating?: boolean;
    error?: string;
    onCancel: () => void;
    onConfirm: () => void;
};

/** Confirm replacement of one endpoint's secret before the product requests a new one. */
export function WebhookSecretRotationDialog({
    endpointUrl,
    returnFocusTargetSelector,
    gracePeriodLabel,
    isRotating = false,
    error,
    onCancel,
    onConfirm,
}: WebhookSecretRotationDialogProps) {
    const { t } = useTranslation();
    const graceDescription =
        gracePeriodLabel === null
            ? t('webhooks.rotation.immediate')
            : t('webhooks.rotation.gracePeriod', {
                  duration: gracePeriodLabel,
              });

    return (
        <ConfirmDestructiveDialog
            open={endpointUrl !== null}
            title={t('webhooks.rotation.title')}
            description={
                <>
                    <p className="break-all">{endpointUrl}</p>
                    <p className="mt-2">
                        {graceDescription} {t('webhooks.rotation.shownOnce')}
                    </p>
                    {error && (
                        <p className="mt-2 text-destructive" role="alert">
                            {error}
                        </p>
                    )}
                </>
            }
            confirmLabel={t('webhooks.rotateSecret')}
            confirming={isRotating}
            returnFocusTargetSelector={returnFocusTargetSelector}
            onOpenChange={(isOpen) => {
                if (!isOpen && !isRotating) {
                    onCancel();
                }
            }}
            onConfirm={onConfirm}
        />
    );
}
