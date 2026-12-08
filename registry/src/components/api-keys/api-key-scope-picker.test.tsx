import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { useState } from 'react';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { ApiKeyScopePicker } from '@/components/api-keys/api-key-scope-picker';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import en from '../../../locales/en.json';

const DIALOG_TITLE = 'Create API key';
const DIALOG_DESCRIPTION = 'Choose permissions for the key.';

/** The create form keeps the persisted scopes shape while a user changes a permission. */
function ScopePickerDialog() {
    const [scopes, setScopes] = useState(['files:read']);

    return (
        <Dialog open>
            <DialogContent>
                <DialogTitle>{DIALOG_TITLE}</DialogTitle>
                <DialogDescription>{DIALOG_DESCRIPTION}</DialogDescription>
                <form>
                    <ApiKeyScopePicker
                        resources={[
                            {
                                resource: 'mcp',
                                label: 'AI clients (MCP server)',
                            },
                            {
                                resource: 'files',
                                label: 'Files',
                                availableActions: ['read'],
                            },
                        ]}
                        value={scopes}
                        onChange={setScopes}
                    />
                    <output aria-label="Selected scopes">
                        {scopes.join(', ')}
                    </output>
                </form>
            </DialogContent>
        </Dialog>
    );
}

beforeAll(async () => {
    globalThis.ResizeObserver ??= class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
    };

    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
    });
});

afterEach(cleanup);

it('lets the user choose and clear an MCP scope inside a dialog', () => {
    render(<ScopePickerDialog />);

    const permission = screen.getByRole('combobox', {
        name: 'AI clients (MCP server)',
    });
    const scopes = screen.getByRole('status', { name: 'Selected scopes' });
    const filesPermission = screen.getByRole('combobox', { name: 'Files' });

    fireEvent.click(permission);
    expect(
        screen.getAllByRole('option').map((option) => option.textContent),
    ).toEqual(['No access', 'Read', 'Write']);
    fireEvent.click(screen.getByRole('option', { name: 'Write' }));
    expect(scopes.textContent).toBe('files:read, mcp:write');

    fireEvent.click(permission);
    fireEvent.click(screen.getByRole('option', { name: 'Read' }));
    expect(scopes.textContent).toBe('files:read, mcp:read');

    fireEvent.click(permission);
    fireEvent.click(screen.getByRole('option', { name: 'No access' }));
    expect(scopes.textContent).toBe('files:read');

    fireEvent.click(filesPermission);
    expect(screen.queryByRole('option', { name: 'Write' })).toBeNull();
});

it('shows why access is unavailable when no action is grantable', () => {
    render(
        <ApiKeyScopePicker
            resources={[
                {
                    resource: 'mcp',
                    label: 'AI clients (MCP server)',
                    availableActions: [],
                },
            ]}
            value={[]}
            onChange={vi.fn()}
        />,
    );

    const permission = screen.getByRole('combobox', {
        name: 'AI clients (MCP server)',
        description: en.apiKeys.scopes.unavailable,
    });
    expect(permission).toHaveProperty('disabled', true);
    expect(permission.textContent).toContain('No access');
});

it('caps Set all to Maximum available at each resource ceiling', () => {
    const onChange = vi.fn();

    render(
        <ApiKeyScopePicker
            resources={[
                {
                    resource: 'mcp',
                    label: 'AI clients (MCP server)',
                    availableActions: ['read', 'write'],
                },
                {
                    resource: 'files',
                    label: 'Files',
                    availableActions: ['read'],
                },
                {
                    resource: 'reports',
                    label: 'Reports',
                    availableActions: [],
                },
            ]}
            value={[]}
            onChange={onChange}
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Set all to' }));
    fireEvent.click(screen.getByRole('option', { name: 'Maximum available' }));

    expect(onChange).toHaveBeenCalledWith(['mcp:write', 'files:read']);
});

it('applies Set all to again after a row was changed by hand', () => {
    const onChange = vi.fn();
    const resources = [
        {
            resource: 'files',
            label: 'Files',
            availableActions: ['read', 'write'] as const,
        },
    ];
    const { rerender } = render(
        <ApiKeyScopePicker
            resources={resources}
            value={[]}
            onChange={onChange}
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Set all to' }));
    fireEvent.click(screen.getByRole('option', { name: 'Maximum available' }));
    rerender(
        <ApiKeyScopePicker
            resources={resources}
            value={['files:read']}
            onChange={onChange}
        />,
    );
    fireEvent.click(screen.getByRole('combobox', { name: 'Set all to' }));
    fireEvent.click(screen.getByRole('option', { name: 'Maximum available' }));

    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith(['files:write']);
});

it('caps Set all to Write when a resource cannot grant write', () => {
    const onChange = vi.fn();

    render(
        <ApiKeyScopePicker
            resources={[
                {
                    resource: 'files',
                    label: 'Files',
                    availableActions: ['read'],
                },
            ]}
            value={[]}
            onChange={onChange}
        />,
    );

    fireEvent.click(screen.getByRole('combobox', { name: 'Set all to' }));
    fireEvent.click(screen.getByRole('option', { name: 'Write' }));

    expect(onChange).toHaveBeenCalledWith(['files:read']);
});

it('shows a stale permission until the user clears it', () => {
    const onChange = vi.fn();
    render(
        <ApiKeyScopePicker
            resources={[
                {
                    resource: 'mcp',
                    label: 'AI clients (MCP server)',
                    availableActions: [],
                },
            ]}
            value={['mcp:read']}
            onChange={onChange}
        />,
    );

    const permission = screen.getByRole('combobox', {
        name: 'AI clients (MCP server)',
        description: en.apiKeys.scopes.unavailableLevel,
    });
    expect(permission.textContent).toContain('Read');
    fireEvent.click(permission);
    expect(
        screen
            .getByRole('option', { name: 'Read' })
            .getAttribute('data-disabled'),
    ).not.toBeNull();
    fireEvent.click(screen.getByRole('option', { name: 'No access' }));
    expect(onChange).toHaveBeenCalledWith([]);
});
