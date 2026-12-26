import type { ServiceSlug } from "./services";

export interface ProjectSummary {
  id: string;
  title: string;
  location: string;
  description: string;
  image?: string;
  service: ServiceSlug;
}

export interface ContractorSummary {
  id: string;
  name: string;
  type: "Individual" | "Team";
  specialization: string;
  services: ServiceSlug[];
  location: string;
  photo?: string;
  /** Only render rating/verification when real data exists. Never default these. */
  rating?: number;
  reviewCount?: number;
  verified?: boolean;
  workPreview?: string[];
}

/* -------------------------------------------------------------------------
 * SAMPLE DATA: development only. Never shown in production builds.
 * No ratings or verification are set on purpose.
 * ---------------------------------------------------------------------- */
const SAMPLE_PROJECTS: ProjectSummary[] = [
  {
    id: "sample-1",
    title: "Two-storey house repaint",
    location: "Lalitpur",
    description: "Exterior and interior repainting with crack filling and primer.",
    service: "paintings",
  },
  {
    id: "sample-2",
    title: "Office interior refresh",
    location: "Kathmandu",
    description: "Walls and ceilings repainted over a weekend to avoid downtime.",
    service: "paintings",
  },
  {
    id: "sample-3",
    title: "Boundary wall weatherproofing",
    location: "Bhaktapur",
    description: "Weatherproof coating applied to a damp-stained boundary wall.",
    service: "paintings",
  },
];

const SAMPLE_CONTRACTORS: ContractorSummary[] = [
  {
    id: "sample-c1",
    name: "Sample Painter A",
    type: "Individual",
    specialization: "Interior painting",
    services: ["paintings"],
    location: "Kathmandu",
  },
  {
    id: "sample-c2",
    name: "Sample Painting Team B",
    type: "Team",
    specialization: "Exterior and weatherproof coatings",
    services: ["paintings"],
    location: "Lalitpur",
  },
  {
    id: "sample-c3",
    name: "Sample Finishing Co. C",
    type: "Team",
    specialization: "Decorative and textured finishes",
    services: ["paintings"],
    location: "Bhaktapur",
  },
];

export const usingSampleData = import.meta.env.DEV;

/**
 * Replace the bodies of these two functions with API calls.
 * Production returns an empty list until real data is wired in.
 */
export function getProjectsForService(slug: ServiceSlug): ProjectSummary[] {
  if (!usingSampleData) return [];
  return SAMPLE_PROJECTS.filter((p) => p.service === slug);
}

export function getContractorsForService(slug: ServiceSlug): ContractorSummary[] {
  if (!usingSampleData) return [];
  return SAMPLE_CONTRACTORS.filter((c) => c.services.includes(slug)).slice(0, 3);
}