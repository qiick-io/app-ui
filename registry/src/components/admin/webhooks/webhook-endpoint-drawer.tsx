import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Drawer,
    DrawerBody,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
} from '@/components/ui/drawer';
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
    FieldLegend,
    FieldSet,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Switch } from '@/components/ui/switch';

export type WebhookEndpointValues = {
    url: string;
    events: string[];
    is_active: boolean;
};

type WebhookEndpointDrawerProps = {
    isOpen: boolean;
    isEditing: boolean;
    isProcessing?: boolean;
    values: WebhookEndpointValues;
    events: readonly { value: string; label: string }[];
    errors?: Partial<Record<keyof WebhookEndpointValues, string>>;
    onOpenChange: (isOpen: boolean) => void;
    onValuesChange: (values: WebhookEndpointValues) => void;
    onSubmit: () => void;
};

/** Edit a single endpoint in the shared settings drawer, with the product's event catalogue and validation. */
export function WebhookEndpointDrawer({
    isOpen,
    isEditing,
    isProcessing = false,
    values,
    events,
    errors = {},
    onOpenChange,
    onValuesChange,
    onSubmit,
}: WebhookEndpointDrawerProps) {
    const { t } = useTranslation();
    const formId = useId();
    const urlId = `${formId}-url`;
    const eventsErrorId = `${formId}-events-error`;
    const activeId = `${formId}-active`;

    return (
        <Drawer
            open={isOpen}
            direction="right"
            onOpenChange={onOpenChange}
            dismissible={!isProcessing}
        >
            <DrawerContent showCloseButton={!isProcessing}>
                <DrawerHeader>
                    <DrawerTitle>
                        {t(isEditing ? 'webhooks.edit' : 'webhooks.create')}
                    </DrawerTitle>
                    <DrawerDescription>
                        {t('webhooks.formDescription')}
                    </DrawerDescription>
                </DrawerHeader>
                <DrawerBody>
                    <form
                        id={formId}
                        onSubmit={(event) => {
                            event.preventDefault();

                            if (!isProcessing) {
                                onSubmit();
                            }
                        }}
                    >
                        <FieldGroup>
                            <Field data-invalid={Boolean(errors.url)}>
                                <FieldLabel htmlFor={urlId}>
                                    {t('webhooks.url')}
                                </FieldLabel>
                                <Input
                                    id={urlId}
                                    type="url"
                                    required
                                    disabled={isProcessing}
                                    value={values.url}
                                    aria-invalid={Boolean(errors.url)}
                                    aria-describedby={
                                        errors.url
                                            ? `${urlId}-error`
                                            : undefined
                                    }
                                    onChange={(event) =>
                                        onValuesChange({
                                            ...values,
                                            url: event.currentTarget.value,
                                        })
                                    }
                                />
                                <FieldError id={`${urlId}-error`}>
                                    {errors.url}
                                </FieldError>
                            </Field>
                            <FieldSet
                                disabled={isProcessing}
                                aria-describedby={
                                    errors.events ? eventsErrorId : undefined
                                }
                                aria-invalid={Boolean(errors.events)}
                            >
                                <FieldLegend>
                                    {t('webhooks.events')}
                                </FieldLegend>
                                <FieldGroup className="gap-3">
                                    {events.map((eventOption, position) => {
                                        const inputId = `${formId}-event-${position}`;
                                        const eventType = eventOption.value;

                                        return (
                                            <Field
                                                key={eventType}
                                                orientation="horizontal"
                                            >
                                                <Checkbox
                                                    id={inputId}
                                                    checked={values.events.includes(
                                                        eventType,
                                                    )}
                                                    onCheckedChange={(
                                                        isChecked,
                                                    ) =>
                                                        onValuesChange({
                                                            ...values,
                                                            events:
                                                                isChecked ===
                                                                true
                                                                    ? [
                                                                          ...values.events,
                                                                          eventType,
                                                                      ]
                                                                    : values.events.filter(
                                                                          (
                                                                              value,
                                                                          ) =>
                                                                              value !==
                                                                              eventType,
                                                                      ),
                                                        })
                                                    }
                                                />
                                                <FieldLabel htmlFor={inputId}>
                                                    {eventOption.label}
                                                </FieldLabel>
                                            </Field>
                                        );
                                    })}
                                </FieldGroup>
                                <FieldError id={eventsErrorId}>
                                    {errors.events}
                                </FieldError>
                            </FieldSet>
                            <Field
                                orientation="horizontal"
                                data-invalid={Boolean(errors.is_active)}
                            >
                                <Switch
                                    id={activeId}
                                    checked={values.is_active}
                                    disabled={isProcessing}
                                    aria-invalid={Boolean(errors.is_active)}
                                    aria-describedby={
                                        errors.is_active
                                            ? `${activeId}-error`
                                            : undefined
                                    }
                                    onCheckedChange={(isActive) =>
                                        onValuesChange({
                                            ...values,
                                            is_active: isActive,
                                        })
                                    }
                                />
                                <FieldLabel htmlFor={activeId}>
                                    {t('webhooks.active')}
                                </FieldLabel>
                                <FieldError id={`${activeId}-error`}>
                                    {errors.is_active}
                                </FieldError>
                            </Field>
                        </FieldGroup>
                    </form>
                </DrawerBody>
                <DrawerFooter>
                    <DrawerClose asChild>
                        <Button
                            type="button"
                            variant="outline"
                            disabled={isProcessing}
                        >
                            {t('webhooks.cancel')}
                        </Button>
                    </DrawerClose>
                    <Button form={formId} type="submit" disabled={isProcessing}>
                        {t(isEditing ? 'webhooks.save' : 'webhooks.create')}
                    </Button>
                </DrawerFooter>
            </DrawerContent>
        </Drawer>
    );
}
