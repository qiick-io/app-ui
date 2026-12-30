import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import { Slider } from '@/components/ui/slider';

afterEach(cleanup);

beforeAll(() => {
    vi.stubGlobal(
        'ResizeObserver',
        class {
            observe() {}
            unobserve() {}
            disconnect() {}
        },
    );
});

it('gives both directly labelled and visibly labelled slider thumbs an accessible name', () => {
    const brightnessLabel = 'Brightness';
    render(
        <>
            <Slider defaultValue={[50]} aria-label="Volume" />
            <span id="brightness-label">{brightnessLabel}</span>
            <Slider defaultValue={[50]} aria-labelledby="brightness-label" />
        </>,
    );

    expect(screen.getByRole('slider', { name: 'Volume' })).toBeTruthy();
    expect(screen.getByRole('slider', { name: 'Brightness' })).toBeTruthy();
});
