<?php

namespace App\Message;

/** Run the AI triage of a project request in the background (Messenger "async" transport). */
final class TriageLead
{
    public function __construct(public readonly int $leadId) {}
}
