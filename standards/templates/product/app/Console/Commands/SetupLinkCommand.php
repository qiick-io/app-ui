<?php

declare(strict_types=1);

namespace App\Console\Commands;

use App\Services\SetupLinkService;
use Illuminate\Console\Command;
use Laravel\Fortify\Features;

/** Replace an expired or lost first-owner link without rerunning installation. */
final class SetupLinkCommand extends Command
{
    protected $signature = '__PRODUCT_COMMAND__:setup-link';

    protected $description = 'Issue a one-hour, single-use first-owner setup link';

    public function handle(SetupLinkService $setupLinks): int
    {
        if (Features::enabled(Features::registration())) {
            $this->error('Disable public Fortify registration before enabling first-owner setup.');

            return self::FAILURE;
        }

        $token = $setupLinks->issue();

        if ($token === null) {
            $this->info('First-owner setup is closed.');

            return self::SUCCESS;
        }

        $this->line(route('setup.show').'#token='.$token);

        return self::SUCCESS;
    }
}
