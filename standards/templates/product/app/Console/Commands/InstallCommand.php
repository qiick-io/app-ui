<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Foundation\Application;
use Illuminate\Support\Env;
use Illuminate\Support\Facades\Process;
use Laravel\Fortify\Features;

/** Initialize the configured instance and print the first-owner link for the operator. */
final class InstallCommand extends Command
{
    private const string RUNTIME_CONFIGURATION_BINDING = 'product.install.has_runtime_configuration';

    protected $signature = '__PRODUCT_COMMAND__:install
        {--force : Apply migrations without confirmation}
        {--write-env : Explicitly allow install on a production or runtime-configured host}
        {--no-npm : Use assets built by CI or the distribution image}';

    protected $description = 'Install the app using the current application configuration';

    /** Capture host settings before Laravel loads dotenv into the same environment repository. */
    public static function captureRuntimeConfiguration(Application $application): void
    {
        $keys = [
            'APP_ENV', 'APP_KEY', 'APP_URL', 'LARAVEL_CLOUD',
            'DB_CONNECTION', 'DB_URL', 'DB_HOST', 'DB_PORT', 'DB_DATABASE', 'DB_USERNAME', 'DB_PASSWORD', 'DB_SOCKET',
        ];
        $environment = Env::getRepository();

        $application->instance(self::RUNTIME_CONFIGURATION_BINDING, array_any($keys, $environment->has(...)));
    }

    /** Migrate and sync roles before offering setup. Never seed production accounts. */
    public function handle(): int
    {
        if (! $this->option('write-env') && $this->requiresExplicitOptIn()) {
            $this->error('Installation on a production or runtime-configured host requires --write-env. For a managed deployment, apply migrations and sync permissions through the deploy process, then run __PRODUCT_COMMAND__:setup-link.');

            return self::FAILURE;
        }

        if (Features::enabled(Features::registration())) {
            $this->error('Disable public Fortify registration before enabling first-owner setup.');

            return self::FAILURE;
        }

        if (! config('app.key')) {
            $this->error('Configure APP_KEY before installing.');

            return self::FAILURE;
        }

        if (! $this->option('force') && ! $this->confirm('Install using the current database configuration?')) {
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

    /** Require consent when the active settings come from the host or cannot be verified against dotenv. */
    private function requiresExplicitOptIn(): bool
    {
        return app()->isProduction()
            || $this->option('env') === 'production'
            || app()->configurationIsCached()
            || ! is_file(app()->environmentFilePath())
            || ! app()->bound(self::RUNTIME_CONFIGURATION_BINDING)
            || app(self::RUNTIME_CONFIGURATION_BINDING) !== false;
    }
}
