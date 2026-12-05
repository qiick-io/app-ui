import { Library } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { SettingsFormActions } from '@/components/settings-form-actions';
import {
    SettingsNavigation,
    settingsNavigationIcons,
} from '@/components/settings-navigation';
import {
    Field,
    FieldDescription,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { DemoShell } from './demo-shell';
import navigation from './settings-navigation.json';

const links = {
    profile: { href: '#/settings', icon: settingsNavigationIcons.profile },
    security: { href: '#/settings', icon: settingsNavigationIcons.security },
    sessions: { href: '#/settings', icon: settingsNavigationIcons.sessions },
    'connected-apps': {
        href: '#/settings',
        icon: settingsNavigationIcons['connected-apps'],
    },
    'api-keys': {
        href: '#/api-key-list-row',
        icon: settingsNavigationIcons['api-keys'],
    },
    general: { href: '#/settings', icon: settingsNavigationIcons.general },
    localization: {
        href: '#/settings',
        icon: settingsNavigationIcons.localization,
    },
    'authentication-security': {
        href: '#/settings',
        icon: settingsNavigationIcons['authentication-security'],
    },
    mail: { href: '#/settings', icon: settingsNavigationIcons.mail },
    appearance: {
        href: '#/settings',
        icon: settingsNavigationIcons.appearance,
    },
    sidebar: { href: '#/settings', icon: settingsNavigationIcons.sidebar },
    performance: {
        href: '#/settings',
        icon: settingsNavigationIcons.performance,
    },
    integrations: {
        href: '#/mcp-settings',
        icon: settingsNavigationIcons.integrations,
    },
    roles: { href: '#/settings', icon: settingsNavigationIcons.roles },
    permissions: {
        href: '#/settings',
        icon: settingsNavigationIcons.permissions,
    },
    jobs: { href: '#/settings', icon: settingsNavigationIcons.jobs },
    system: { href: '#/settings', icon: settingsNavigationIcons.system },
    models: {
        href: '#/settings',
        icon: settingsNavigationIcons.models,
    },
    tools: {
        href: '#/settings',
        icon: settingsNavigationIcons.tools,
    },
    repositories: {
        href: '#/settings',
        icon: Library,
    },
    'report-a-bug': {
        href: '#/settings',
        icon: settingsNavigationIcons['report-a-bug'],
    },
};

/** The shared settings layout with the canonical navigation and sticky form actions. */
export function SettingsScreen({
    section = 'general',
}: {
    section?: 'general' | 'integrations';
}) {
    const [isSaved, setIsSaved] = useState(false);
    const [isMcpEnabled, setIsMcpEnabled] = useState(false);
    const title = section === 'integrations' ? 'Integrations' : 'General';
    const currentLink = links[section];

    const save = (event: FormEvent) => {
        event.preventDefault();
        setIsSaved(true);
    };

    return (
        <DemoShell
            active="settings"
            breadcrumbs={[
                { title: 'Settings', href: '#/settings' },
                { title, href: currentLink.href },
            ]}
        >
            <div className="settings-scroll-area flex min-h-0 flex-1 flex-col overflow-y-auto px-4 py-6 lg:overflow-hidden">
                <div className="mb-8 space-y-0.5">
                    <h2 className="text-xl font-semibold tracking-tight">
                        Settings
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        Manage your account and settings.
                    </p>
                </div>
                <div className="flex flex-col lg:min-h-0 lg:flex-1 lg:flex-row lg:space-x-12">
                    <aside className="w-full max-w-xl shrink-0 lg:w-48">
                        <SettingsNavigation
                            navigation={navigation}
                            links={{
                                ...links,
                                [section]: { ...currentLink, isActive: true },
                            }}
                        />
                    </aside>
                    <Separator className="my-6 shrink-0 lg:hidden" />
                    <div className="settings-scroll-area md:max-w-2xl lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
                        <section className="max-w-xl space-y-12 pb-6">
                            <form className="space-y-12" onSubmit={save}>
                                <div className="space-y-6">
                                    <header>
                                        <h3 className="mb-0.5 text-base font-medium">
                                            {title}
                                        </h3>
                                        <p className="text-sm text-muted-foreground">
                                            {section === 'integrations'
                                                ? 'Outgoing connections: webhooks, Slack and the MCP server.'
                                                : 'Name and description of this instance.'}
                                        </p>
                                    </header>
                                    {section === 'integrations' ? (
                                        <Field orientation="horizontal">
                                            <div>
                                                <FieldLabel htmlFor="mcp-enabled">
                                                    Enable MCP server
                                                </FieldLabel>
                                                <FieldDescription id="mcp-description">
                                                    Allow authenticated external
                                                    clients to use the server.
                                                </FieldDescription>
                                                <a
                                                    className="text-sm underline"
                                                    href="#/api-key-list-row"
                                                >
                                                    API keys
                                                </a>
                                            </div>
                                            <Switch
                                                id="mcp-enabled"
                                                aria-describedby="mcp-description"
                                                checked={isMcpEnabled}
                                                onCheckedChange={(
                                                    isEnabled,
                                                ) => {
                                                    setIsMcpEnabled(isEnabled);
                                                    setIsSaved(false);
                                                }}
                                            />
                                        </Field>
                                    ) : (
                                        <FieldGroup className="gap-6">
                                            <Field>
                                                <FieldLabel htmlFor="name">
                                                    Instance name
                                                </FieldLabel>
                                                <Input
                                                    id="name"
                                                    defaultValue="Externa"
                                                />
                                            </Field>
                                            <Field>
                                                <FieldLabel htmlFor="description">
                                                    Description
                                                </FieldLabel>
                                                <Textarea id="description" />
                                                <FieldDescription>
                                                    Shown on the dashboard.
                                                </FieldDescription>
                                            </Field>
                                            <Field>
                                                <FieldLabel htmlFor="url">
                                                    Site URL
                                                </FieldLabel>
                                                <Input
                                                    id="url"
                                                    defaultValue="https://qiick.io"
                                                />
                                            </Field>
                                        </FieldGroup>
                                    )}
                                </div>
                                <SettingsFormActions
                                    processing={false}
                                    recentlySuccessful={isSaved}
                                />
                            </form>
                        </section>
                    </div>
                </div>
            </div>
        </DemoShell>
    );
}

/** Show the MCP switch under Instance → Integrations. */
export function McpSettingsScreen() {
    return <SettingsScreen section="integrations" />;
}
