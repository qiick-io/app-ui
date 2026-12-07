import { ApiKeyEffectiveAccess } from '@/components/api-keys/api-key-effective-access';

/** Example of the server copy shown for a key limited to reading reports. */
export default function ApiKeyEffectiveAccessDemo() {
    return (
        <ApiKeyEffectiveAccess
            summary={{
                can: 'This key can read reports in the selected projects.',
                cannot: 'It cannot resolve exceptions or change settings.',
            }}
        />
    );
}
