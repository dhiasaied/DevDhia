<?php

namespace App\MessageHandler;

use App\Entity\Lead;
use App\Message\TriageLead;
use App\Service\Ai\AiException;
use App\Service\Ai\StudioAi;
use App\Service\Audit;
use Doctrine\ORM\EntityManagerInterface;
use Psr\Log\LoggerInterface;
use Symfony\Component\Messenger\Attribute\AsMessageHandler;
use Symfony\Component\Messenger\Exception\RecoverableMessageHandlingException;
use Symfony\Component\Messenger\Exception\UnrecoverableMessageHandlingException;

#[AsMessageHandler]
final class TriageLeadHandler
{
    public function __construct(private EntityManagerInterface $em, private StudioAi $ai, private Audit $audit, private LoggerInterface $logger) {}

    public function __invoke(TriageLead $msg): void
    {
        $lead = $this->em->find(Lead::class, $msg->leadId);
        if (!$lead) {
            return; // deleted in the meantime (e.g. GDPR erasure)
        }
        if (!$this->ai->isConfigured()) {
            $lead->triageStatus = 'skipped';
            $this->em->flush();
            return;
        }
        try {
            $res = $this->ai->triageLead($lead);
            $lead->triage = $res['data'];
            $lead->triageStatus = 'done';
            $this->em->flush();
            $this->audit->log('ai.lead_triage', (string) $lead->getId(), ['model' => $res['model'], 'tokens' => ['input' => $res['input'], 'output' => $res['output']], 'async' => true], 'system');
        } catch (AiException $e) {
            // transient provider problems are retried by Messenger (3×, back-off); the rest is final
            $transient = in_array($e->errorCode, ['ai_rate_limited', 'ai_overloaded', 'ai_timeout', 'ai_unreachable'], true);
            $lead->triageStatus = $transient ? 'pending' : 'failed';
            $this->em->flush();
            $this->logger->warning('Lead triage failed', ['lead' => $lead->getId(), 'code' => $e->errorCode]);
            if ($transient) {
                throw new RecoverableMessageHandlingException($e->getMessage(), 0, $e);
            }
            throw new UnrecoverableMessageHandlingException($e->getMessage(), 0, $e);
        }
    }
}
