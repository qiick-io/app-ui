<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Process;
use Laravel\Fortify\Features;

/** Initialize the configured instance and print the first-owner link for the operator. */
final class InstallCommand extends Command
{
    protected $signature = '__PRODUCT_COMMAND__:install
        {--force : Apply migrations without confirmation}
        {--no-npm : Use assets built by CI or the distribution image}';

    protected $description = 'Install the app using the database and URL configured in .env';

    /** Migrate and sync roles before offering setup. Never seed production accounts. */
    public function handle(): int
    {
        if (Features::enabled(Features::registration())) {
            $this->error('Disable public Fortify registration before enabling first-owner setup.');

            return self::FAILURE;
        }

        if (! $this->option('force') && ! $this->confirm('Install using the current database configuration?')) {
            return self::FAILURE;
        }

        if (! config('app.key') && $this->call('key:generate', ['--force' => true]) !== self::SUCCESS) {
            return self::FAILURE;
        }

        foreach (['migrate' => ['--force' => true], '__PRODUCT_COMMAND__:sync-permissions' => []] as $command => $arguments) {
            $exitCode = $this->call($command, $arguments);

            if ($exitCode !== self::SUCCESS) {
                return $exitCode;
            }
        }

        if (! $this->option('no-npm')) {
            foreach ([['npm', 'ci'], ['npm', 'run', 'build']] as $command) {
                $build = Process::path(base_path())->forever()->run($command, fn (string $stream, string $output) => $this->output->write($output));

                if ($build->failed()) {
                    return $build->exitCode() ?? self::FAILURE;
                }
            }
        }

        return $this->call('__PRODUCT_COMMAND__:setup-link');
    }
}
