import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import i18n from 'i18next';
import { initReactI18next } from 'react-i18next';
import { afterEach, beforeAll, expect, it, vi } from 'vitest';
import en from '../../../../locales/en.json';
import { UploadQueue } from './upload-queue';

beforeAll(async () => {
    await i18n.use(initReactI18next).init({
        lng: 'en',
        resources: { en: { translation: en } },
    });
});

afterEach(cleanup);

it('retries one file while a second file retains its progress and a third needs replacement', () => {
    const onRetry = vi.fn();
    const onCancel = vi.fn();
    render(
        <UploadQueue
            entries={[
                {
                    id: 'one',
                    name: 'Interrupted.pdf',
                    state: 'error',
                    canRetry: true,
                    message: 'Connection lost',
                },
                {
                    id: 'two',
                    name: 'Guide.pdf',
                    state: 'uploading',
                    percentage: 40,
                },
                {
                    id: 'three',
                    name: 'Rejected.pdf',
                    state: 'error',
                    canRetry: false,
                    message: 'Wrong file type',
                },
            ]}
            onRetry={onRetry}
            onCancel={onCancel}
        />,
    );

    fireEvent.click(
        screen.getByRole('button', {
            name: 'Retry upload for Interrupted.pdf',
        }),
    );

    expect(onRetry).toHaveBeenCalledExactlyOnceWith('one');
    expect(
        screen.queryByRole('button', { name: 'Retry upload for Rejected.pdf' }),
    ).toBeNull();
    expect(
        screen
            .getByRole('progressbar', { name: 'Upload progress for Guide.pdf' })
            .getAttribute('aria-valuenow'),
    ).toBe('40');

    fireEvent.click(
        screen.getByRole('button', { name: 'Cancel upload for Guide.pdf' }),
    );

    expect(onCancel).toHaveBeenCalledExactlyOnceWith('two');
    expect(
        screen.getAllByRole('alert').map((alert) => alert.textContent),
    ).toEqual([
        'Interrupted.pdf Connection lost',
        'Rejected.pdf Wrong file type',
    ]);
});
