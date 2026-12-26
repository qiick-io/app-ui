import { useState } from 'react';
import { ApiKeyScopePicker } from '@/components/api-keys/api-key-scope-picker';

export default function ApiKeyScopePickerDemo() {
    const [scopes, setScopes] = useState<string[]>(['posts:write']);

    return (
        <div className="max-w-xl">
            <ApiKeyScopePicker
                resources={[
                    {
                        resource: 'posts',
                        label: 'Posts',
                        description:
                            'No access hides posts. Read lists collection items. Write creates and edits them.',
                        helpLabel: 'About posts',
                        help: 'Write includes publishing. A key without Write cannot change a post another person owns.',
                    },
                    {
                        resource: 'files',
                        label: 'Files',
                        description:
                            'No access hides files. Read lists and downloads. Write uploads and deletes.',
                    },
                    {
                        resource: 'users',
                        label: 'Users',
                        description:
                            'No access hides users. Read lists them. Write is not offered; users are managed in the app.',
                        availableActions: ['read'],
                    },
                    {
                        resource: 'mcp',
                        label: 'MCP',
                        description:
                            'No access hides MCP tools. Read lists tools. Write runs tools that change data.',
                    },
                ]}
                value={scopes}
                onChange={setScopes}
            />
        </div>
    );
}
