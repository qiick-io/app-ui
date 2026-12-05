<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Traits\EnsuresFreshConfigurationForUpgradeTrait;
use Illuminate\Console\Command;

/** Upgrade the existing instance in place once the new code is deployed. */
final class UpgradeCommand extends Command
{
    use EnsuresFreshConfigurationForUpgradeTrait;

    protected $signature = '__PRODUCT_COMMAND__:upgrade {--force : Apply migrations without confirmation}';

    protected $description = 'Upgrade the existing database and restart queue workers';

    /** Validate runtime configuration before any migration can write to the database. */
    public function handle(): int
    {
        $exitCode = $this->beginUpgradeWithFreshConfiguration();

        if ($exitCode !== null) {
            return $exitCode;
        }

        $steps = [
            'migrate' => ['--force' => (bool) $this->option('force')],
            '__PRODUCT_COMMAND__:sync-permissions' => [],
            // Add each installed package's schema check here after migrations.
            'queue:restart' => [],
        ];

        foreach ($steps as $command => $arguments) {
            $exitCode = $this->call($command, $arguments);

            if ($exitCode !== self::SUCCESS) {
                return $exitCode;
            }
        }

        return self::SUCCESS;
    }

    protected function upgradeCommandName(): string
    {
        return '__PRODUCT_COMMAND__:upgrade';
    }

    protected function upgradeRerunOptionNames(): array
    {
        return ['force'];
    }
}
