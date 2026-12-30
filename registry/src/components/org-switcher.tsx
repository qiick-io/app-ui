import { Building2, ChevronsUpDown } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuRadioGroup,
    DropdownMenuRadioItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';

type Organisation = { id: string; name: string };

type OrgSwitcherProps = {
    organisations: Organisation[];
    activeOrganisationId: string;
    onOrganisationChange: (organisationId: string) => void;
};

/** Switches the organisation context from the sidebar using the product's authorized membership list. */
export function OrgSwitcher({
    organisations,
    activeOrganisationId,
    onOrganisationChange,
}: OrgSwitcherProps) {
    const { t } = useTranslation();
    const activeOrganisation = organisations.find(
        (organisation) => organisation.id === activeOrganisationId,
    );

    if (!activeOrganisation || organisations.length < 2) {
        return null;
    }

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            aria-label={`${t('orgSwitcher.label')}: ${activeOrganisation.name}`}
                        >
                            <Building2 />
                            <span className="truncate">
                                {activeOrganisation.name}
                            </span>
                            <ChevronsUpDown className="ml-auto" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        align="start"
                        side="bottom"
                        className="min-w-48"
                    >
                        <DropdownMenuRadioGroup
                            value={activeOrganisationId}
                            onValueChange={onOrganisationChange}
                        >
                            {organisations.map((organisation) => (
                                <DropdownMenuRadioItem
                                    key={organisation.id}
                                    value={organisation.id}
                                >
                                    {organisation.name}
                                </DropdownMenuRadioItem>
                            ))}
                        </DropdownMenuRadioGroup>
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}
