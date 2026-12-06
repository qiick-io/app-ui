import { useEffect, useRef, useState } from 'react';

/** Default list-search debounce (FilterBar / admin tables). */
export const LIST_SEARCH_DEBOUNCE_MILLISECONDS = 300;

/** Minimum typed characters before a list search hits the server. */
export const LIST_SEARCH_MIN_LENGTH = 2;

type UseDebouncedSearchOptions = {
    /** Debounce delay in milliseconds (default 300). */
    debounceMilliseconds?: number;
    /** Characters required before committing a non-empty query (default 2). */
    minLength?: number;
};

/**
 * Debounced list search for FilterBar and similar controls: commit to the server
 * after 300 ms once the query has at least two characters; clearing the field
 * resets the committed value immediately. Values shorter than the minimum stay
 * local and do not fire `onCommit`.
 *
 * @param onCommit - Called with the value that should reach the URL / server
 * @param options - Optional debounce and minimum length overrides
 * @returns The live input value and its setter for the search field
 */
export function useDebouncedSearch(
    onCommit: (search: string) => void,
    options: UseDebouncedSearchOptions = {},
): {
    search: string;
    setSearch: (value: string) => void;
} {
    const debounceMilliseconds =
        options.debounceMilliseconds ?? LIST_SEARCH_DEBOUNCE_MILLISECONDS;
    const minLength = options.minLength ?? LIST_SEARCH_MIN_LENGTH;
    const [search, setSearch] = useState('');
    const onCommitRef = useRef(onCommit);

    useEffect(() => {
        onCommitRef.current = onCommit;
    }, [onCommit]);

    useEffect(() => {
        const trimmedSearch = search.trim();

        if (trimmedSearch === '') {
            onCommitRef.current('');

            return;
        }

        if (trimmedSearch.length < minLength) {
            return;
        }

        const timeoutId = window.setTimeout(() => {
            onCommitRef.current(trimmedSearch);
        }, debounceMilliseconds);

        return () => {
            window.clearTimeout(timeoutId);
        };
    }, [search, debounceMilliseconds, minLength]);

    return { search, setSearch };
}
