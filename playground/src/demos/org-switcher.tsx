import { useState } from 'react';
import { OrgSwitcher } from '@/components/org-switcher';
import {
    Sidebar,
    SidebarHeader,
    SidebarProvider,
} from '@/components/ui/sidebar';

const organisations = [
    { id: 'design', name: 'Design' },
    { id: 'operations', name: 'Operations' },
];

/** Change organisations with the keyboard or pointer from a representative sidebar. */
export default function OrgSwitcherDemo() {
    const [activeOrganisationId, setActiveOrganisationId] = useState('design');

    return (
        <SidebarProvider className="min-h-0">
            <Sidebar collapsible="none">
                <SidebarHeader>
                    <OrgSwitcher
                        organisations={organisations}
                        activeOrganisationId={activeOrganisationId}
                        onOrganisationChange={setActiveOrganisationId}
                    />
                </SidebarHeader>
            </Sidebar>
        </SidebarProvider>
    );
}
