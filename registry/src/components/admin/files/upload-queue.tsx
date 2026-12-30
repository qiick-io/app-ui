import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';

export type UploadQueueEntry = { id: string; name: string } & (
    | { state: 'queued' | 'processing' | 'complete' }
    | { state: 'uploading'; percentage: number }
    | { state: 'error'; message: string; canRetry: boolean }
);

type UploadQueueProps = {
    entries: readonly UploadQueueEntry[];
    onRetry: (id: string) => void;
    onCancel: (id: string) => void;
};

/** Show independent progress and recovery for each selected file. The app owns the upload sessions. */
export function UploadQueue({ entries, onRetry, onCancel }: UploadQueueProps) {
    const { t } = useTranslation();

    if (entries.length === 0) {
        return null;
    }

    return (
        <ul
            aria-label={t('upload.queue')}
            className="divide-y rounded-lg border"
        >
            {entries.map((entry) => (
                <li key={entry.id} className="flex items-start gap-3 p-3">
                    <div className="min-w-0 flex-1 space-y-1">
                        <p className="text-sm font-medium break-all">
                            {entry.name}
                        </p>
                        {entry.state === 'uploading' && (
                            <Progress
                                value={entry.percentage}
                                aria-label={t('upload.progress', {
                                    name: entry.name,
                                })}
                            />
                        )}
                        {entry.state === 'error' ? (
                            <p
                                role="alert"
                                className="text-sm text-destructive"
                            >
                                <span className="sr-only">{entry.name} </span>
                                {entry.message}
                            </p>
                        ) : (
                            <p
                                role="status"
                                className="text-sm text-muted-foreground"
                            >
                                <span className="sr-only">{entry.name} </span>
                                {t(`upload.${entry.state}`)}
                            </p>
                        )}
                    </div>
                    {entry.state === 'error' && entry.canRetry && (
                        <Button
                            type="button"
                            variant="outline"
                            aria-label={t('upload.retryFile', {
                                name: entry.name,
                            })}
                            onClick={() => onRetry(entry.id)}
                        >
                            {t('upload.retry')}
                        </Button>
                    )}
                    {(entry.state === 'queued' ||
                        entry.state === 'uploading') && (
                        <Button
                            type="button"
                            variant="ghost"
                            aria-label={t('upload.cancelFile', {
                                name: entry.name,
                            })}
                            onClick={() => onCancel(entry.id)}
                        >
                            {t('upload.cancel')}
                        </Button>
                    )}
                </li>
            ))}
        </ul>
    );
}
