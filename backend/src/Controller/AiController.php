<?php

namespace App\Controller;

use App\Dto\AiRequestInput;
use App\Entity\AiGeneration;
use App\Entity\Episode;
use App\Entity\User;
use App\Security\JsonAuthHandler;
use App\Service\Ai\StudioAi;
use App\Service\Audit;
use App\Service\Settings;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Request;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\RateLimiter\RateLimiterFactory;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

#[Route('/api/ai')]
#[IsGranted('ROLE_EDITOR')]
final class AiController extends AbstractController
{
    public function __construct(private EntityManagerInterface $em) {}

    #[Route('/status', methods: ['GET'])]
    public function status(Settings $settings): JsonResponse
    {
        $k = $settings->anthropicKey();
        return $this->json(['configured' => $k['key'] !== null, 'source' => $k['source'], 'model' => $settings->aiModel()]);
    }

    /** Generates a proposal; nothing is written to the episode until the editor applies it. */
    #[Route('/generate', methods: ['POST'])]
    public function generate(#[MapRequestPayload] AiRequestInput $in, StudioAi $ai, RateLimiterFactory $aiGenerationLimiter, Audit $audit): JsonResponse
    {
        /** @var User $user */
        $user = $this->getUser();
        if (!$aiGenerationLimiter->create('u' . $user->getId())->consume()->isAccepted()) {
            return JsonAuthHandler::error(429, 'rate_limited', 'Too many AI generations, please try again in a minute.');
        }
        $episode = $this->em->find(Episode::class, $in->episodeId) ?? throw $this->createNotFoundException('Episode not found');
        $res = $ai->forEpisode($in->task, $episode, $in->variant, trim($in->instructions));
        $gen = new AiGeneration($this->em->getReference(User::class, $user->getId()), $episode, $in->task, $res['model'], $res['data'], $res['input'], $res['output']);
        $this->em->persist($gen);
        $this->em->flush();
        $audit->log('ai.generate', (string) $episode->getId(), ['task' => $in->task, 'model' => $res['model'], 'tokens' => ['input' => $res['input'], 'output' => $res['output']]]);
        return $this->json(['id' => $gen->getId(), 'task' => $in->task, 'model' => $res['model'], 'usage' => ['input' => $res['input'], 'output' => $res['output']], 'data' => $res['data']]);
    }

    #[Route('/history', methods: ['GET'])]
    public function history(Request $request): JsonResponse
    {
        $id = (int) $request->query->get('episodeId', 0);
        $rows = $this->em->getRepository(AiGeneration::class)->findBy(['episode' => $id], ['createdAt' => 'DESC'], 20);
        return $this->json(array_map(fn (AiGeneration $g) => $g->toArray(), $rows));
    }
}
