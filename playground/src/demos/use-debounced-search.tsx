import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { useDebouncedSearch } from '@/hooks/use-debounced-search';

/** Shows the list-search debounce, URL seed and abort signal. */
export default function UseDebouncedSearchDemo() {
    const [committedSearch, setCommittedSearch] = useState('seed');
    const [wasAborted, setWasAborted] = useState(false);
    const { search, setSearch } = useDebouncedSearch(
        (nextSearch, signal) => {
            setWasAborted(signal.aborted);
            setCommittedSearch(nextSearch);
        },
        { initialSearch: 'seed' },
    );

    return (
        <div className="flex max-w-sm flex-col gap-3">
            <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Type at least two characters"
                aria-label="Search"
            />
            <p className="text-sm text-muted-foreground">
                Committed query:{' '}
                {committedSearch === '' ? '(empty)' : committedSearch}
            </p>
            <p className="text-sm text-muted-foreground">
                Last signal aborted while committing:{' '}
                {wasAborted ? 'yes' : 'no'}
            </p>
        </div>
    );
}
