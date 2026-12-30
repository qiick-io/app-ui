import { useState } from 'react';
import { ManagePasskeys } from '@/components/auth/manage-passkeys';
import type { ManagePasskeysItem } from '@/components/auth/manage-passkeys';

const seedPasskeys: ManagePasskeysItem[] = [
    {
        id: 1,
        name: 'Chrome on Mac',
        createdAtDiff: '2 days ago',
    },
];

/** Empty and populated Passkeys security section. */
export default function ManagePasskeysDemo() {
    const [passkeys, setPasskeys] = useState<ManagePasskeysItem[]>([]);
    const [deletingPasskeyId, setDeletingPasskeyId] = useState<number | null>(
        null,
    );
    const [isRegistering, setIsRegistering] = useState(false);

    return (
        <div className="space-y-10">
            <ManagePasskeys
                passkeys={passkeys}
                isSupported
                isRegistering={isRegistering}
                registerErrorMessage={null}
                deletingPasskeyId={deletingPasskeyId}
                onRegister={(name) => {
                    setIsRegistering(true);
                    window.setTimeout(() => {
                        setPasskeys((current) => [
                            ...current,
                            {
                                id: Date.now(),
                                name,
                                createdAtDiff: 'just now',
                            },
                        ]);
                        setIsRegistering(false);
                    }, 400);
                }}
                onDelete={(passkeyId) => {
                    setDeletingPasskeyId(passkeyId);
                    window.setTimeout(() => {
                        setPasskeys((current) =>
                            current.filter(
                                (passkey) => passkey.id !== passkeyId,
                            ),
                        );
                        setDeletingPasskeyId(null);
                    }, 300);
                }}
            />

            <ManagePasskeys
                passkeys={seedPasskeys}
                isSupported={false}
                isRegistering={false}
                registerErrorMessage={null}
                deletingPasskeyId={null}
                unsupportedReason="https"
                onRegister={() => undefined}
                onDelete={() => undefined}
            />
        </div>
    );
}
