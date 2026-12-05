import { Webhook } from 'lucide-react';
import { useRef, useState } from 'react';
import { FilterBar, FilterBarNoResults } from '@/components/admin/filter-bar';
import { PageEmptyState } from '@/components/admin/page-empty-state';
import { WebhookEndpointDrawer } from '@/components/admin/webhooks/webhook-endpoint-drawer';
import type { WebhookEndpointValues } from '@/components/admin/webhooks/webhook-endpoint-drawer';
import {
    WebhookEndpointTable,
    WebhookSecretRotationDialog,
} from '@/components/admin/webhooks/webhook-endpoint-table';
import type { WebhookEndpointRow } from '@/components/admin/webhooks/webhook-endpoint-table';
import { SecretOnceDialog } from '@/components/secrets/secret-once-dialog';
import { Button } from '@/components/ui/button';
import { announce } from '@/lib/live-announcer';

const events = [
    { value: 'record.created', label: 'Record created' },
    { value: 'record.updated', label: 'Record updated' },
];
const initialRows: WebhookEndpointRow[] = [
    {
        public_id: 'primary',
        url: 'https://receiver.example/events',
        events: ['record.created'],
        is_active: true,
        recent_deliveries: [
            {
                public_id: 'delivery-example',
                event_type: 'record.created',
                status: 'delivered',
                http_status: 200,
                created_at: '2026-12-05T10:00:00Z',
            },
        ],
    },
    {
        public_id: 'secondary',
        url: 'https://receiver.example/backup',
        events: ['record.updated'],
        is_active: false,
        recent_deliveries: [],
    },
];
const initialValues: WebhookEndpointValues = {
    url: '',
    events: [],
    is_active: true,
};

/** Exercise the shared webhook UI with fixture data and no external delivery. */
export default function WebhookEndpointsDemo() {
    const [rows, setRows] = useState(initialRows);
    const [search, setSearch] = useState('');
    const [editor, setEditor] = useState<{
        endpointId: string | null;
        values: WebhookEndpointValues;
    } | null>(null);
    const [eventsError, setEventsError] = useState<string>();
    const [secret, setSecret] = useState<string | null>(null);
    const [rotation, setRotation] = useState<{
        endpointUrl: string;
        returnFocusTargetSelector: string;
    } | null>(null);
    const createButtonRef = useRef<HTMLButtonElement>(null);
    const rotationFocusSelectorRef = useRef<string>(null);
    const visibleRows = rows.filter((row) =>
        row.url.toLowerCase().includes(search.toLowerCase()),
    );
    const create = () => {
        rotationFocusSelectorRef.current = null;
        setEventsError(undefined);
        setEditor({ endpointId: null, values: initialValues });
    };

    function save() {
        if (editor === null) {
            return;
        }

        if (editor.values.events.length === 0) {
            setEventsError('Select at least one event.');

            return;
        }

        const { endpointId, values } = editor;

        if (endpointId === null) {
            const newRow = {
                ...values,
                public_id: crypto.randomUUID(),
                recent_deliveries: [],
            };
            setRows((current) => [...current, newRow]);
            setSecret(['whsec', 'playground-example'].join('_'));
        } else {
            setRows((current) =>
                current.map((row) =>
                    row.public_id === endpointId ? { ...row, ...values } : row,
                ),
            );
        }

        setEditor(null);
    }

    function queueTest(endpointId: string) {
        const delivery = {
            public_id: crypto.randomUUID(),
            event_type: 'webhook.test',
            status: 'pending' as const,
            http_status: null,
            created_at: new Date().toISOString(),
        };
        setRows((current) =>
            current.map((row) =>
                row.public_id === endpointId
                    ? {
                          ...row,
                          recent_deliveries: [
                              delivery,
                              ...row.recent_deliveries,
                          ].slice(0, 5),
                      }
                    : row,
            ),
        );
        announce('Test delivery queued.');
    }

    return (
        <div className="space-y-4">
            <header className="flex items-center justify-between gap-3">
                <h1 className="text-xl font-semibold">Webhooks</h1>
                <Button ref={createButtonRef} onClick={create}>
                    Create webhook
                </Button>
            </header>
            <FilterBar
                search={search}
                onSearchChange={setSearch}
                searchPlaceholder="Search endpoints"
                isDisabled={rows.length === 0}
            />
            {rows.length === 0 ? (
                <PageEmptyState
                    icon={Webhook}
                    title="No webhooks"
                    description="Create an endpoint to receive events."
                    action={<Button onClick={create}>Create webhook</Button>}
                />
            ) : visibleRows.length === 0 ? (
                <FilterBarNoResults onClearAll={() => setSearch('')} />
            ) : (
                <WebhookEndpointTable
                    endpoints={visibleRows}
                    formatDateTime={(dateTime) =>
                        new Date(dateTime).toLocaleString()
                    }
                    actions={{
                        onEdit: (endpoint) => {
                            setEventsError(undefined);
                            setEditor({
                                endpointId: endpoint.public_id,
                                values: {
                                    url: endpoint.url,
                                    events: endpoint.events,
                                    is_active: endpoint.is_active,
                                },
                            });
                        },
                        onRotate: (endpoint, returnFocusTargetSelector) => {
                            setRotation({
                                endpointUrl: endpoint.url,
                                returnFocusTargetSelector,
                            });
                        },
                        onTest: queueTest,
                    }}
                />
            )}
            <WebhookEndpointDrawer
                isOpen={editor !== null}
                isEditing={editor !== null && editor.endpointId !== null}
                values={editor?.values ?? initialValues}
                events={events}
                errors={{ events: eventsError }}
                onOpenChange={(isOpen) => {
                    if (!isOpen) {
                        setEditor(null);
                    }
                }}
                onValuesChange={(values) => {
                    setEditor((current) => current && { ...current, values });
                    setEventsError(undefined);
                }}
                onSubmit={save}
            />
            <WebhookSecretRotationDialog
                endpointUrl={rotation?.endpointUrl ?? null}
                returnFocusTargetSelector={rotation?.returnFocusTargetSelector}
                gracePeriodLabel="24 hours"
                onCancel={() => setRotation(null)}
                onConfirm={() => {
                    rotationFocusSelectorRef.current =
                        rotation?.returnFocusTargetSelector ?? null;
                    setRotation(null);
                    setSecret(['whsec', crypto.randomUUID()].join('_'));
                }}
            />
            <SecretOnceDialog
                secret={secret}
                onAcknowledge={() => {
                    setSecret(null);
                    const selector = rotationFocusSelectorRef.current;
                    rotationFocusSelectorRef.current = null;
                    requestAnimationFrame(() => {
                        const opener = selector
                            ? document.querySelector<HTMLButtonElement>(
                                  selector,
                              )
                            : null;
                        (opener ?? createButtonRef.current)?.focus();
                    });
                }}
                title="Webhook signing secret"
                announcement="Webhook signing secret issued"
            />
        </div>
    );
}
