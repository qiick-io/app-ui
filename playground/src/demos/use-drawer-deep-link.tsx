import { useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Drawer,
    DrawerContent,
    DrawerDescription,
    DrawerHeader,
    DrawerTitle,
} from '@/components/ui/drawer';
import { useDrawerDeepLink } from '@/hooks/use-drawer-deep-link';

/** Exercise query-backed creation and editing on the playground page. */
export default function UseDrawerDeepLinkDemo() {
    const [record, setRecord] = useState<{ id?: string } | null>(null);
    const { syncEdit, syncNew, syncClosed } = useDrawerDeepLink({
        onEdit: (id) => setRecord({ id }),
        onNew: () => setRecord({}),
    });

    return (
        <Drawer
            direction="right"
            open={record !== null}
            onOpenChange={(isOpen) => {
                if (!isOpen) {
                    setRecord(null);
                    syncClosed();
                }
            }}
        >
            <div className="flex gap-2">
                <Button
                    type="button"
                    onClick={() => {
                        setRecord({});
                        syncNew();
                    }}
                >
                    New record
                </Button>
                <Button
                    type="button"
                    variant="outline"
                    onClick={() => {
                        setRecord({ id: '42' });
                        syncEdit('42');
                    }}
                >
                    Edit record
                </Button>
            </div>
            <DrawerContent>
                <DrawerHeader>
                    <DrawerTitle>
                        {record?.id ? `Edit record ${record.id}` : 'New record'}
                    </DrawerTitle>
                    <DrawerDescription>
                        Reload this URL to open the same drawer.
                    </DrawerDescription>
                </DrawerHeader>
            </DrawerContent>
        </Drawer>
    );
}
