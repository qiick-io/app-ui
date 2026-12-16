import { useEffect, useState } from 'react';
import { ApiKeyForm } from '@/components/api-keys/api-key-form';
import type { ApiKeyFormValues } from '@/components/api-keys/api-key-form';
import { FormFooterActions } from '@/components/form-footer-actions';
import { Button } from '@/components/ui/button';
import {
    Drawer,
    DrawerBody,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
} from '@/components/ui/drawer';
import { UnsavedChangesGuard } from '@/components/unsaved-changes-guard';

const EMPTY_VALUES: ApiKeyFormValues = {
    name: '',
    scopes: [],
    expires_at: '',
    ip_allowlist: '',
    rate_limit_per_minute: '',
};

function isFormDirty(
    values: ApiKeyFormValues,
    role: string,
    baseline: ApiKeyFormValues,
    baselineRole: string,
): boolean {
    return (
        values.name !== baseline.name ||
        values.scopes.length !== baseline.scopes.length ||
        values.scopes.some(
            (scope, index) => scope !== baseline.scopes[index],
        ) ||
        values.expires_at !== baseline.expires_at ||
        values.ip_allowlist !== baseline.ip_allowlist ||
        values.rate_limit_per_minute !== baseline.rate_limit_per_minute ||
        role !== baselineRole
    );
}

/** The create drawer of docs/api-keys.md; the server's errors are faked on submit. */
export default function ApiKeyFormDemo() {
    const [isOpen, setIsOpen] = useState(false);
    const [values, setValues] = useState(EMPTY_VALUES);
    const [baselineValues, setBaselineValues] = useState(EMPTY_VALUES);
    const [role, setRole] = useState('');
    const [baselineRole, setBaselineRole] = useState('');
    const [errors, setErrors] = useState<
        Partial<Record<keyof ApiKeyFormValues, string>>
    >({});

    const resetForm = (): void => {
        setValues(EMPTY_VALUES);
        setBaselineValues(EMPTY_VALUES);
        setRole('');
        setBaselineRole('');
        setErrors({});
    };

    // ApiKeyForm seeds expires_at on mount; adopt that as the clean baseline
    // so an untouched drawer does not trip the unsaved-changes guard.
    useEffect(() => {
        if (!isOpen) {
            return;
        }

        if (
            baselineValues.expires_at === '' &&
            values.expires_at !== '' &&
            values.name === '' &&
            values.scopes.length === 0 &&
            role === ''
        ) {
            setBaselineValues(values);
            setBaselineRole(role);
        }
    }, [baselineValues.expires_at, isOpen, role, values]);

    return (
        <UnsavedChangesGuard
            isDirty={
                isOpen &&
                isFormDirty(values, role, baselineValues, baselineRole)
            }
            onDiscard={resetForm}
        >
            {(confirmLeave) => {
                const closeDrawer = (): void => {
                    confirmLeave(() => {
                        resetForm();
                        setIsOpen(false);
                    });
                };

                return (
                    <Drawer
                        direction="right"
                        open={isOpen}
                        onOpenChange={(isNextOpen) => {
                            if (isNextOpen) {
                                setIsOpen(true);

                                return;
                            }

                            closeDrawer();
                        }}
                    >
                        <Button onClick={() => setIsOpen(true)}>
                            Create API key
                        </Button>
                        <DrawerContent className="sm:max-w-lg">
                            <DrawerHeader>
                                <DrawerTitle>Create API key</DrawerTitle>
                                <DrawerDescription>
                                    The key acts with your permissions, narrowed
                                    to the ones you pick.
                                </DrawerDescription>
                            </DrawerHeader>
                            <DrawerBody>
                                <ApiKeyForm
                                    id="api-key-create-form"
                                    values={values}
                                    errors={errors}
                                    role={{
                                        value: role,
                                        onChange: setRole,
                                        options: [
                                            {
                                                value: 'editor',
                                                label: 'Editor',
                                            },
                                            {
                                                value: 'reader',
                                                label: 'Reader',
                                            },
                                        ],
                                    }}
                                    resources={[
                                        {
                                            resource: 'posts',
                                            label: 'Posts',
                                            description:
                                                'No access hides posts. Read lists them. Write creates and edits them.',
                                        },
                                        {
                                            resource: 'mcp',
                                            label: 'AI clients (MCP server)',
                                            description:
                                                'No access hides MCP tools. Read lists tools. Write runs tools that change data.',
                                        },
                                        {
                                            resource: 'audit-logs',
                                            label: 'Audit logs',
                                            description:
                                                'Your account cannot grant access to audit logs.',
                                            availableActions: [],
                                        },
                                    ]}
                                    onFieldChange={(field, value) =>
                                        setValues((current) => ({
                                            ...current,
                                            [field]: value,
                                        }))
                                    }
                                    onSubmit={() =>
                                        setErrors({
                                            name:
                                                values.name.trim() === ''
                                                    ? 'The name field is required.'
                                                    : undefined,
                                            scopes:
                                                values.scopes.length === 0
                                                    ? 'Pick at least one permission.'
                                                    : undefined,
                                        })
                                    }
                                />
                            </DrawerBody>
                            <DrawerFooter>
                                <FormFooterActions
                                    primaryLabel="Create API key"
                                    primaryType="submit"
                                    primaryForm="api-key-create-form"
                                    onCancel={closeDrawer}
                                />
                            </DrawerFooter>
                        </DrawerContent>
                    </Drawer>
                );
            }}
        </UnsavedChangesGuard>
    );
}
