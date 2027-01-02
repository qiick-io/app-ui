import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import en from '../../../locales/en.json';
import { ProgressiveLoadButton } from './progressive-load-button';

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
    });
});

afterEach(cleanup);

it('starts a load from the idle state', () => {
    const onLoad = vi.fn();
    render(
        <ProgressiveLoadButton state="idle" onLoad={onLoad} onStop={vi.fn()} />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Load' }));

    expect(onLoad).toHaveBeenCalledOnce();
});

it('shows N of M while loading and stops on click', () => {
    const onStop = vi.fn();
    render(
        <ProgressiveLoadButton
            state="loading"
            loaded={200}
            total={1000}
            onLoad={vi.fn()}
            onStop={onStop}
        />,
    );

    const button = screen.getByRole('button', {
        name: 'Loading 200 of 1,000. Stop loading',
    });
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.textContent).toBe('Loading 200 of 1,000');

    fireEvent.click(button);

    expect(onStop).toHaveBeenCalledOnce();
});

it('keeps the count and time in the loaded button and refreshes on click', () => {
    const onLoad = vi.fn();
    render(
        <ProgressiveLoadButton
            state="loaded"
            loaded={400}
            total={1000}
            loadedAt="2027-01-02T10:00:00Z"
            onLoad={onLoad}
            onStop={vi.fn()}
        />,
    );

    const button = screen.getByRole('button', { name: /Refresh$/ });
    expect(button.textContent).toMatch(/^Loaded 400 of 1,000 · \S/);

    fireEvent.click(button);

    expect(onLoad).toHaveBeenCalledOnce();
});
