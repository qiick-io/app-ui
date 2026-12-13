import { formatDateTime, formatNumber } from '@/lib/format';

/** Compare account formatting for the same amount and instant. */
export default function FormatDemo() {
    return (
        <dl>
            {['en', 'it', 'de'].map((language) => (
                <div key={language} className="flex gap-3">
                    <dt>{language}</dt>
                    <dd>
                        {formatNumber(
                            1234.5,
                            { style: 'currency', currency: 'EUR' },
                            language,
                        )}
                        {' · '}
                        {formatDateTime(
                            '2026-12-07T22:00:00Z',
                            undefined,
                            language,
                            'Europe/Berlin',
                            {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                                hourCycle: 'h23',
                            },
                        )}
                    </dd>
                </div>
            ))}
        </dl>
    );
}
