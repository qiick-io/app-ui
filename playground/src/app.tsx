import { useEffect, useState } from 'react';
import type { ComponentType, ReactNode } from 'react';
import registry from '../../registry/registry.json';
import beechPreset from '../../registry/src/css/qiick-theme-beech.css?inline';
import bluePreset from '../../registry/src/css/qiick-theme-blue.css?inline';
import signaculumPreset from '../../registry/src/css/qiick-theme-signaculum.css?inline';
import themeSource from '../../registry/src/css/qiick-theme.css?raw';
import ActivityHeatmapDemo from './demos/activity-heatmap';
import ApiKeyListRowDemo from './demos/api-key-list-row';
import DatePickerDemo from './demos/date-picker';
import DateRangePickerDemo from './demos/date-range-picker';
import ManagePasskeysDemo from './demos/manage-passkeys';
import McpOAuthConsentDemo from './demos/mcp-oauth-consent';
import NotificationsDemo from './demos/notifications';
import PageLoadStateDemo from './demos/page-load-state';
import StepUpDialogDemo from './demos/step-up-dialog';
import StepperDemo from './demos/stepper';
import TextPreferencesDemo from './demos/text-preferences';
import UploadQueueDemo from './demos/upload-queue';
import UseDrawerDeepLinkDemo from './demos/use-drawer-deep-link';
import WebhookEndpointsDemo from './demos/webhook-endpoints';
import { AssistantScreen } from './screens/assistant';
import { ChatScreen } from './screens/chat';
import { DashboardScreen } from './screens/dashboard';
import type { ScreenName } from './screens/demo-shell';
import { FilesScreen } from './screens/files';
import { InstanceHealthScreen } from './screens/instance-health';
import { McpSettingsScreen, SettingsScreen } from './screens/settings';
import { UsersScreen } from './screens/users';

const PRESETS = {
    teal: '',
    blue: bluePreset,
    signaculum: signaculumPreset,
    beech: beechPreset,
} as const;

/**
 * Tailwind resolves `--color-x: var(--x)` once, on `:root`. The apps put
 * `.dark` on `<html>`, but the catalogue nests light and dark panels, so they
 * resolve the mappings again.
 */
const NESTED_MODE_CSS = `.light, .dark { ${[
    ...themeSource.matchAll(/(--color-[a-z0-9-]+):\s*(var\(--[a-z0-9-]+\));/g),
]
    .map(([, name, value]) => `${name}: ${value};`)
    .join(' ')} }`;

type PresetName = keyof typeof PRESETS;

const SCREENS: Record<
    | ScreenName
    | 'api-key-list-row'
    | 'date-picker'
    | 'instance-health'
    | 'drawer-deep-link'
    | 'manage-passkeys'
    | 'mcp-oauth-consent'
    | 'mcp-settings'
    | 'notifications'
    | 'page-load-state'
    | 'activity-heatmap'
    | 'step-up-dialog'
    | 'stepper'
    | 'text-preferences'
    | 'upload-queue'
    | 'webhook-endpoints',
    ComponentType
> = {
    dashboard: DashboardScreen,
    'instance-health': InstanceHealthScreen,
    users: UsersScreen,
    settings: SettingsScreen,
    'mcp-oauth-consent': McpOAuthConsentScreen,
    'mcp-settings': McpSettingsScreen,
    notifications: NotificationsScreen,
    assistant: AssistantScreen,
    chat: ChatScreen,
    files: FilesScreen,
    'api-key-list-row': ApiKeyListScreen,
    'date-picker': DatePickerScreen,
    'drawer-deep-link': DrawerDeepLinkScreen,
    'manage-passkeys': ManagePasskeysScreen,
    'page-load-state': PageLoadStateScreen,
    'step-up-dialog': StepUpDialogDemo,
    'activity-heatmap': ActivityHeatmapScreen,
    stepper: StepperScreen,
    'upload-queue': UploadQueueScreen,
    'text-preferences': TextPreferencesScreen,
    'webhook-endpoints': WebhookEndpointsScreen,
};

const demoModules = import.meta.glob<{ default: ComponentType }>(
    './demos/*.tsx',
    { eager: true },
);

/**
 * Light and dark panels side by side.
 */
function LightAndDark({ children }: { children: ReactNode }) {
    return (
        <div className="grid gap-4 lg:grid-cols-2">
            {['light', 'dark'].map((mode) => (
                <div
                    key={mode}
                    className={`${mode} rounded-lg border bg-background p-6 text-foreground`}
                >
                    {children}
                </div>
            ))}
        </div>
    );
}

/** Full-page view for checking the API key list and its own horizontal scroll. */
function ApiKeyListScreen() {
    return (
        <main className="mx-auto max-w-5xl space-y-4 p-4">
            <h1 className="text-xl font-semibold">API keys</h1>
            <ApiKeyListRowDemo />
        </main>
    );
}

/** Full-page Passkeys security section (docs/auth.md). */
function ManagePasskeysScreen() {
    return (
        <main className="mx-auto max-w-xl space-y-4 p-4">
            <h1 className="text-xl font-semibold">Passkeys</h1>
            <ManagePasskeysDemo />
        </main>
    );
}

/**
 * `#/{screen}[/dark][/blue][/high-contrast]`: a full-page screen built from the
 * registry (for side-by-side checks against externa-core); anything else: the
 * component catalogue.
 */
function useRoute() {
    const [hash, setHash] = useState(window.location.hash);

    useEffect(() => {
        const onHashChange = () => setHash(window.location.hash);
        window.addEventListener('hashchange', onHashChange);

        return () => window.removeEventListener('hashchange', onHashChange);
    }, []);

    const parts = hash.replace(/^#\/?/, '').split('/');

    return {
        screen: parts[0] in SCREENS ? (parts[0] as keyof typeof SCREENS) : null,
        isDark: parts.includes('dark'),
        preset:
            (Object.keys(PRESETS) as PresetName[]).find((preset) =>
                parts.slice(1).includes(preset),
            ) ?? 'teal',
        isHighContrast: parts.includes('high-contrast'),
    };
}

export function App() {
    const route = useRoute();

    useEffect(() => {
        document.documentElement.classList.toggle(
            'dark',
            route.screen !== null && route.isDark,
        );
    }, [route.screen, route.isDark]);

    if (route.screen === null) {
        return <Catalogue />;
    }

    const Screen = SCREENS[route.screen];

    return (
        <>
            <style>{PRESETS[route.preset]}</style>
            <HighContrastClass isHighContrast={route.isHighContrast} />
            <Screen />
        </>
    );
}

function HighContrastClass({ isHighContrast }: { isHighContrast: boolean }) {
    useEffect(() => {
        document.documentElement.classList.toggle(
            'high-contrast',
            isHighContrast,
        );
    }, [isHighContrast]);

    return null;
}

/** Full-page demo so the calendar portal inherits the selected theme. */
function DatePickerScreen() {
    return (
        <main className="space-y-6 p-6">
            <DatePickerDemo />
            <DateRangePickerDemo />
        </main>
    );
}

/** Run the URL-backed drawer on its own page so its history can be tested. */
function DrawerDeepLinkScreen() {
    return (
        <main className="p-6">
            <UseDrawerDeepLinkDemo />
        </main>
    );
}

/** The consent body at auth-layout width, as products render `oauth/authorize`. */
function McpOAuthConsentScreen() {
    return (
        <main className="mx-auto grid max-w-md gap-6 p-6">
            <h1 className="text-center text-xl font-medium">
                Connect an MCP client
            </h1>
            <McpOAuthConsentDemo />
        </main>
    );
}

/** Full-page view for checking pending and failed states in both themes. */
function PageLoadStateScreen() {
    return (
        <main className="mx-auto max-w-3xl p-4">
            <PageLoadStateDemo />
        </main>
    );
}

/** Full-page notification drawer with light and dark portal themes. */
function NotificationsScreen() {
    return (
        <main className="p-6">
            <NotificationsDemo />
        </main>
    );
}

/** Full-page view for checking the heatmap at every width, theme and contrast. */
function ActivityHeatmapScreen() {
    return (
        <main className="mx-auto max-w-5xl p-4">
            <ActivityHeatmapDemo />
        </main>
    );
}

/** Full-page view for checking the stepper at drawer width (390px) in both themes. */
function StepperScreen() {
    return (
        <main className="p-4">
            <StepperDemo />
        </main>
    );
}

/** Full-page view for checking upload feedback independently of the catalogue. */
function UploadQueueScreen() {
    return (
        <main className="mx-auto max-w-3xl p-4">
            <UploadQueueDemo />
        </main>
    );
}

/** Render endpoint management in a wide settings pane. */
function WebhookEndpointsScreen() {
    return (
        <main className="mx-auto max-w-4xl p-4">
            <WebhookEndpointsDemo />
        </main>
    );
}

/** Full-page demo for testing zoom and small viewports independently of the catalogue. */
function TextPreferencesScreen() {
    return (
        <main className="space-y-4 p-6">
            <h1 className="text-xl font-semibold">Text preferences</h1>
            <TextPreferencesDemo />
        </main>
    );
}

/**
 * Every registry item, rendered side by side in light and
 * dark mode, with a brand preset and a high-contrast switch.
 * Demos live in `demos/{item name}.tsx` (`npm run registry:check` fails when one is missing).
 */
function Catalogue() {
    const [preset, setPreset] = useState<PresetName>('teal');
    const [isHighContrast, setIsHighContrast] = useState(false);

    return (
        <main className="flex flex-col gap-10 p-6">
            <style>{PRESETS[preset] + NESTED_MODE_CSS}</style>
            <HighContrastClass isHighContrast={isHighContrast} />
            <header className="flex flex-wrap items-end justify-between gap-4">
                <div>
                    <h1 className="text-xl font-semibold">qiick app UI</h1>
                    <p className="text-sm text-muted-foreground">
                        {registry.items.length} registry items, light and dark.
                        Screens:{' '}
                        {Object.keys(SCREENS).map((screen) => (
                            <span key={screen}>
                                <a
                                    className="text-primary underline"
                                    href={`#/${screen}`}
                                >
                                    {screen}
                                </a>{' '}
                                (
                                <a
                                    className="text-primary underline"
                                    href={`#/${screen}/dark`}
                                >
                                    dark
                                </a>
                                ){' '}
                            </span>
                        ))}
                    </p>
                </div>
                <div className="flex items-center gap-4 text-sm">
                    <label className="flex items-center gap-2">
                        Preset
                        <select
                            className="h-control rounded-md border border-input bg-background px-2"
                            value={preset}
                            onChange={(event) =>
                                setPreset(event.target.value as PresetName)
                            }
                        >
                            {Object.keys(PRESETS).map((name) => (
                                <option key={name} value={name}>
                                    {name}
                                </option>
                            ))}
                        </select>
                    </label>
                    <label className="flex items-center gap-2">
                        <input
                            type="checkbox"
                            checked={isHighContrast}
                            onChange={(event) =>
                                setIsHighContrast(event.target.checked)
                            }
                        />
                        High contrast
                    </label>
                </div>
            </header>
            {registry.items.map((item) => {
                const Demo = demoModules[`./demos/${item.name}.tsx`]?.default;

                return (
                    <section
                        key={item.name}
                        id={item.name}
                        className="flex flex-col gap-3"
                    >
                        <div>
                            <h2 className="font-mono text-sm font-semibold">
                                {item.name}
                            </h2>
                            <p className="text-sm text-muted-foreground">
                                {item.description}
                            </p>
                        </div>
                        {item.name === 'use-drawer-deep-link' && Demo ? (
                            <Demo />
                        ) : (
                            <LightAndDark>
                                {Demo ? <Demo /> : <p>No demo.</p>}
                            </LightAndDark>
                        )}
                    </section>
                );
            })}
        </main>
    );
}
