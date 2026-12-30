import { cleanup, renderHook } from '@testing-library/react';
import { afterEach, expect, it } from 'vitest';
import { useReturnFocus } from '@/hooks/use-return-focus';

afterEach(() => {
    cleanup();
    document.body.replaceChildren();
});

it('returns to the opener when the overlay closes', () => {
    const opener = document.createElement('button');
    const closeButton = document.createElement('button');
    document.body.append(opener, closeButton);
    const { result } = renderHook(() => useReturnFocus());

    opener.focus();
    result.current.onOpenAutoFocus();
    closeButton.focus();
    result.current.onCloseAutoFocus(new Event('close', { cancelable: true }));

    expect(document.activeElement).toBe(opener);
});

it('returns to the replacement control or main when the opener is removed', () => {
    const opener = document.createElement('button');
    const replacement = document.createElement('button');
    const main = document.createElement('main');
    replacement.id = 'replacement';
    main.id = 'main-content';
    main.tabIndex = -1;
    document.body.append(opener, replacement, main);
    const { result } = renderHook(() => useReturnFocus('#replacement'));

    opener.focus();
    result.current.onOpenAutoFocus();
    opener.remove();
    result.current.onCloseAutoFocus(new Event('close', { cancelable: true }));
    expect(document.activeElement).toBe(replacement);

    result.current.onOpenAutoFocus();
    replacement.disabled = true;
    result.current.onCloseAutoFocus(new Event('close', { cancelable: true }));
    expect(document.activeElement).toBe(main);
});
