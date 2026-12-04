import { useEffect, useState } from 'react';
import {
    applyTextPreferences,
    TextPreferences,
} from '@/components/settings/text-preferences';
import type { TextDisplayPreferences } from '@/components/settings/text-preferences';
import '../../../registry/src/css/qiick-text-preferences.css';

/** Previews text settings across the playground until the demo is closed. */
export default function TextPreferencesDemo() {
    const [preferences, setPreferences] = useState<TextDisplayPreferences>({
        size: 'default',
        font: 'default',
    });

    useEffect(() => {
        applyTextPreferences(preferences);

        return () => applyTextPreferences({ size: 'default', font: 'default' });
    }, [preferences]);

    return (
        <TextPreferences preferences={preferences} onChange={setPreferences} />
    );
}
