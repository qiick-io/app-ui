import { Check, Copy } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { copyTextWithFeedback } from '@/lib/clipboard';

export default function ClipboardDemo() {
    const [isCopied, setIsCopied] = useState(false);

    return (
        <Button
            variant="outline"
            onClick={() => {
                void copyTextWithFeedback({
                    text: 'qk_live_demo_key',
                    onSuccess: () => setIsCopied(true),
                    onFailure: () => setIsCopied(false),
                });
            }}
        >
            {isCopied ? <Check /> : <Copy />}
            {isCopied ? 'Copied' : 'Copy API key'}
        </Button>
    );
}
