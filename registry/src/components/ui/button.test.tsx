import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';

import { Button } from './button';

it('gives enabled section actions a themed outline and keeps disabled actions distinct', () => {
    render(
        <form>
            <Button type="button" variant="primary-outline">
                Review move
            </Button>
            <Button type="button" variant="primary-outline" disabled>
                Save agent use
            </Button>
        </form>,
    );

    const enabledAction = screen.getByRole('button', { name: 'Review move' });
    const disabledAction = screen.getByRole('button', { name: 'Save agent use' });

    expect(enabledAction.hasAttribute('disabled')).toBe(false);
    expect(enabledAction.classList).toContain('border-primary');
    expect(enabledAction.classList).toContain('text-primary');
    expect(enabledAction.classList).toContain('hover:underline');
    expect(enabledAction.classList).toContain('focus-visible:ring-2');
    expect(disabledAction.hasAttribute('disabled')).toBe(true);
    expect(disabledAction.classList).toContain('disabled:opacity-50');
});
