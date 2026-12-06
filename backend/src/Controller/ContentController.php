<?php

namespace App\Controller;

use App\Dto\CaseStudyInput;
use App\Dto\TestimonialInput;
use App\Entity\CaseStudy;
use App\Entity\Testimonial;
use App\Security\JsonAuthHandler;
use App\Service\Audit;
use Doctrine\ORM\EntityManagerInterface;
use Symfony\Bundle\FrameworkBundle\Controller\AbstractController;
use Symfony\Component\HttpFoundation\JsonResponse;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpKernel\Attribute\MapRequestPayload;
use Symfony\Component\Routing\Attribute\Route;
use Symfony\Component\Security\Http\Attribute\IsGranted;

/** Back-office management of the portfolio (case studies) and client testimonials. */
#[Route('/api')]
final class ContentController extends AbstractController
{
    public function __construct(private EntityManagerInterface $em, private Audit $audit) {}

    /* ---------------- case studies ---------------- */

    #[Route('/case-studies', methods: ['GET'])]
    public function caseStudies(): JsonResponse
    {
        return $this->json(array_map(fn (CaseStudy $c) => $c->toArray(), $this->em->getRepository(CaseStudy::class)->findBy([], ['sort' => 'ASC', 'id' => 'DESC'])));
    }

    #[Route('/case-studies', methods: ['POST'])]
    #[IsGranted('ROLE_EDITOR')]
    public function createCaseStudy(#[MapRequestPayload] CaseStudyInput $in): JsonResponse
    {
        if ($this->em->getRepository(CaseStudy::class)->findOneBy(['slug' => $in->slug])) {
            return JsonAuthHandler::error(409, 'conflict', 'This slug is already used.', [['path' => 'slug', 'message' => 'Already used.']]);
        }
        $c = new CaseStudy($in->slug, $in->title);
        $this->apply($c, $in);
        $this->em->persist($c);
        $this->em->flush();
        $this->audit->log('case_study.create', $c->slug);
        return $this->json($c->toArray(), 201);
    }

    #[Route('/case-studies/{id}', methods: ['PUT'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function updateCaseStudy(int $id, #[MapRequestPayload] CaseStudyInput $in): JsonResponse
    {
        $c = $this->em->find(CaseStudy::class, $id) ?? throw $this->createNotFoundException('Case study not found');
        $other = $this->em->getRepository(CaseStudy::class)->findOneBy(['slug' => $in->slug]);
        if ($other && $other->getId() !== $id) {
            return JsonAuthHandler::error(409, 'conflict', 'This slug is already used.', [['path' => 'slug', 'message' => 'Already used.']]);
        }
        $c->slug = $in->slug;
        $this->apply($c, $in);
        $this->em->flush();
        $this->audit->log('case_study.update', $c->slug, ['published' => $c->published]);
        return $this->json($c->toArray());
    }

    #[Route('/case-studies/{id}', methods: ['DELETE'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function deleteCaseStudy(int $id): Response
    {
        $c = $this->em->find(CaseStudy::class, $id) ?? throw $this->createNotFoundException('Case study not found');
        $this->em->remove($c);
        $this->em->flush();
        $this->audit->log('case_study.delete', $c->slug);
        return new Response(null, 204);
    }

    private function apply(CaseStudy $c, CaseStudyInput $in): void
    {
        $c->title = trim($in->title);
        $c->client = trim($in->client);
        $c->industry = trim($in->industry);
        $c->services = array_values(array_unique($in->services));
        $c->summary = trim($in->summary);
        $c->challenge = trim($in->challenge);
        $c->solution = trim($in->solution);
        $c->results = array_values(array_filter(array_map('trim', $in->results)));
        $c->year = $in->year;
        $c->url = trim($in->url);
        $c->published = $in->published;
        $c->sort = $in->sort;
        $c->updatedAt = new \DateTimeImmutable();
    }

    /* ---------------- testimonials ---------------- */

    #[Route('/testimonials', methods: ['GET'])]
    public function testimonials(): JsonResponse
    {
        return $this->json(array_map(fn (Testimonial $t) => $t->toArray(true), $this->em->getRepository(Testimonial::class)->findBy([], ['sort' => 'ASC', 'id' => 'DESC'])));
    }

    #[Route('/testimonials', methods: ['POST'])]
    #[IsGranted('ROLE_EDITOR')]
    public function createTestimonial(#[MapRequestPayload] TestimonialInput $in): JsonResponse
    {
        if ($error = $this->consentError($in)) {
            return $error;
        }
        $t = new Testimonial(trim($in->author));
        $this->applyTestimonial($t, $in);
        $this->em->persist($t);
        $this->em->flush();
        $this->audit->log('testimonial.create', $t->author);
        return $this->json($t->toArray(true), 201);
    }

    #[Route('/testimonials/{id}', methods: ['PUT'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function updateTestimonial(int $id, #[MapRequestPayload] TestimonialInput $in): JsonResponse
    {
        $t = $this->em->find(Testimonial::class, $id) ?? throw $this->createNotFoundException('Testimonial not found');
        if ($error = $this->consentError($in)) {
            return $error;
        }
        $t->author = trim($in->author);
        $this->applyTestimonial($t, $in);
        $this->em->flush();
        $this->audit->log('testimonial.update', $t->author, ['published' => $t->published]);
        return $this->json($t->toArray(true));
    }

    #[Route('/testimonials/{id}', methods: ['DELETE'], requirements: ['id' => '\d{1,9}'])]
    #[IsGranted('ROLE_EDITOR')]
    public function deleteTestimonial(int $id): Response
    {
        $t = $this->em->find(Testimonial::class, $id) ?? throw $this->createNotFoundException('Testimonial not found');
        $this->em->remove($t);
        $this->em->flush();
        $this->audit->log('testimonial.delete', $t->author);
        return new Response(null, 204);
    }

    /** A testimonial can only be published with the client's recorded consent. */
    private function consentError(TestimonialInput $in): ?JsonResponse
    {
        return $in->published && !$in->consent
            ? JsonAuthHandler::error(400, 'validation_error', 'Invalid data', [['path' => 'consent', 'message' => 'Record the client\'s consent before publishing.']])
            : null;
    }

    private function applyTestimonial(Testimonial $t, TestimonialInput $in): void
    {
        $t->role = trim($in->role);
        $t->company = trim($in->company);
        $t->quote = trim($in->quote);
        $t->rating = $in->rating;
        $t->consent = $in->consent;
        $t->published = $in->published;
        $t->sort = $in->sort;
        $t->updatedAt = new \DateTimeImmutable();
    }
}
