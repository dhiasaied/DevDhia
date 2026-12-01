<?php

namespace App\Service;

/** Business rules of a shot list: contiguous, non-overlapping, each shot ends after it starts, ≤ 180 s. */
final class ShotRules
{
    /** @param array<array{start: float|int, end: float|int}> $shots @return array<array{path: string, message: string}> */
    public static function errors(array $shots): array
    {
        $errors = [];
        $prev = 0.0;
        foreach (array_values($shots) as $i => $s) {
            $start = (float) $s['start'];
            $end = (float) $s['end'];
            if ($end <= $start) {
                $errors[] = ['path' => "shots.$i.end", 'message' => 'la fin doit suivre le début'];
            }
            if ($start < $prev) {
                $errors[] = ['path' => "shots.$i.start", 'message' => 'les plans se chevauchent'];
            }
            if ($end > 180) {
                $errors[] = ['path' => "shots.$i.end", 'message' => '180 s maximum'];
            }
            $prev = $end;
        }
        return $errors;
    }
}
