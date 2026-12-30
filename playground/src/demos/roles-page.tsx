import { useState } from 'react';
import { FilterBar } from '@/components/admin/filter-bar';
import { RolesPage } from '@/components/admin/roles-page';
import { Button } from '@/components/ui/button';

const roles = [
    { id: 'admin', name: 'Admin', permissionsCount: 18, isSystem: true },
    { id: 'reader', name: 'Reader', permissionsCount: 6 },
];

/** The shared role list with the official filter bar and row actions. */
export default function RolesPageDemo() {
    const [search, setSearch] = useState('');

    return (
        <RolesPage
            roles={roles.filter((role) =>
                role.name.toLowerCase().includes(search.toLowerCase()),
            )}
            toolbar={
                <FilterBar
                    search={search}
                    onSearchChange={setSearch}
                    searchPlaceholder="Search roles"
                />
            }
            rowActions={(role) =>
                role.isSystem ? null : <Button size="sm">Edit</Button>
            }
        />
    );
}
