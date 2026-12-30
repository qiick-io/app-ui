import { Button } from '@/components/ui/button';
import {
    Drawer,
    DrawerBody,
    DrawerClose,
    DrawerContent,
    DrawerDescription,
    DrawerFooter,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from '@/components/ui/drawer';

/**
 * Short drawer and a long-body drawer that prove the sticky header / scrolling
 * body / sticky footer layout from docs/forms.md.
 */
export default function DrawerDemo() {
    return (
        <div className="flex flex-wrap gap-3">
            <Drawer direction="right">
                <DrawerTrigger asChild>
                    <Button variant="outline">Open drawer</Button>
                </DrawerTrigger>
                <DrawerContent>
                    <DrawerHeader>
                        <DrawerTitle>File details</DrawerTitle>
                        <DrawerDescription>report-q3.pdf</DrawerDescription>
                    </DrawerHeader>
                    <DrawerBody className="text-sm">
                        The body scrolls between a fixed header and footer.
                    </DrawerBody>
                    <DrawerFooter>
                        <DrawerClose asChild>
                            <Button variant="outline">Close</Button>
                        </DrawerClose>
                    </DrawerFooter>
                </DrawerContent>
            </Drawer>

            <Drawer direction="right">
                <DrawerTrigger asChild>
                    <Button variant="outline">Long content</Button>
                </DrawerTrigger>
                <DrawerContent>
                    <DrawerHeader>
                        <DrawerTitle>Create record</DrawerTitle>
                        <DrawerDescription>
                            Header and footer stay put; only this body scrolls.
                        </DrawerDescription>
                    </DrawerHeader>
                    <DrawerBody className="gap-3 text-sm">
                        {Array.from({ length: 30 }, (_, index) => (
                            <p key={index}>
                                Field group {index + 1}: name, permission,
                                expiry and the product-specific restriction that
                                would otherwise push actions off-screen.
                            </p>
                        ))}
                    </DrawerBody>
                    <DrawerFooter>
                        <DrawerClose asChild>
                            <Button variant="outline">Cancel</Button>
                        </DrawerClose>
                        <Button>Save</Button>
                    </DrawerFooter>
                </DrawerContent>
            </Drawer>
        </div>
    );
}
