import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { useDebouncedSearch } from '@/hooks/use-debounced-search';

/** Shows the list-search debounce: local typing vs committed server query. */
export default function UseDebouncedSearchDemo() {
    const [committedSearch, setCommittedSearch] = useState('');
    const { search, setSearch } = useDebouncedSearch(setCommittedSearch);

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
        </div>
    );
}
