import { formatNumber } from '@/lib/format';

/** Compare how the same amount appears in the three fleet locales. */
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
                    </dd>
                </div>
            ))}
        </dl>
    );
}
