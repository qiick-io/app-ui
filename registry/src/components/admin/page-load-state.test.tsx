import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import en from '../../../locales/en.json';
import { PageLoadState } from './page-load-state';

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
    });
});

afterEach(cleanup);

it('gives loading one accessible label and hides the skeleton placeholders', () => {
    render(<PageLoadState state="loading" layout="grid" />);

    const progress = screen.getByRole('progressbar', {
        name: en.pageLoad.loading,
    });

    expect(
        progress.querySelector('[aria-hidden=true] [data-slot=skeleton]'),
    ).not.toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
});

it('keeps focus on Retry and guards repeat clicks during the retry', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
        <PageLoadState state="error" onRetry={onRetry} />,
    );
    const button = screen.getByRole('button', { name: en.pageLoad.retry });
    button.focus();
    fireEvent.click(button);
    expect(onRetry).toHaveBeenCalledOnce();
    expect(screen.getByRole('alert').textContent).toBe(en.pageLoad.description);

    rerender(<PageLoadState state="retrying" onRetry={onRetry} />);
    fireEvent.click(button);

    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('aria-disabled')).toBe('true');
    expect(onRetry).toHaveBeenCalledOnce();
});
