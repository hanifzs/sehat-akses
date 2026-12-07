<?php
declare(strict_types=1);

namespace App\Core;

final class FormException extends \RuntimeException
{
    public function __construct(public readonly array $errors, public readonly int $status = 422)
    {
        parent::__construct('Formulir tidak dapat diproses.');
    }
}
