import {
    Bot,
    Bug,
    Globe,
    History,
    Info,
    KeyRound,
    LockKeyhole,
    Palette,
    Plug,
    Shield,
    User,
    Users,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import { SettingsFormActions } from '@/components/settings-form-actions';
import { SettingsNavigation } from '@/components/settings-navigation';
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
    profile: { href: '#/settings', icon: User },
    security: { href: '#/settings', icon: Shield },
    sessions: { href: '#/settings', icon: History },
    general: { href: '#/settings', icon: Info },
    localization: { href: '#/settings', icon: Globe },
    'authentication-security': { href: '#/settings', icon: LockKeyhole },
    appearance: { href: '#/settings', icon: Palette },
    roles: { href: '#/settings', icon: Users },
    permissions: { href: '#/settings', icon: Shield },
    'api-keys': { href: '#/api-key-list-row', icon: KeyRound },
    mcp: { href: '#/mcp-settings', icon: Plug },
    'ai-general': { href: '#/settings', icon: Bot },
    'report-a-bug': { href: '#/settings', icon: Bug },
};

/** The shared settings layout with the canonical navigation and sticky form actions. */
export function SettingsScreen({
    section = 'general',
}: {
    section?: 'general' | 'mcp';
}) {
    const [isSaved, setIsSaved] = useState(false);
    const [isMcpEnabled, setIsMcpEnabled] = useState(false);
    const title = section === 'mcp' ? 'MCP' : 'General';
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
                                            {section === 'mcp'
                                                ? 'Manage access for external MCP clients.'
                                                : 'Name and description of this instance.'}
                                        </p>
                                    </header>
                                    {section === 'mcp' ? (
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

/** Show the MCP switch in the same layout as the rest of Settings. */
export function McpSettingsScreen() {
    return <SettingsScreen section="mcp" />;
}
