import {
    PaintRoller,
    Home,
    Building2,
    RefreshCw,
    Sparkles,
    type LucideIcon,
  } from "lucide-react";
  import paintingHero from "../assets/images/1_painting.png";
  
  export type ServiceSlug =
    | "paintings"
    | "tiling-and-flooring"
    | "carpentry-and-woodwork"
    | "electrical-works"
    | "plumbing-installation"
    | "minor-renovation";
  
  export interface ServiceWorkType {
    title: string;
    description: string;
    icon: LucideIcon; // shown when no image is available
    image?: string;
  }
  
  export interface ServiceFaq {
    question: string;
    answer: string;
  }
  
  export interface ServiceData {
    slug: ServiceSlug;
    /** Short name used in breadcrumbs and the final CTA, e.g. "Painting" */
    name: string;
    /** Page heading, e.g. "Professional Painting Services" */
    heading: string;
    description: string;
    tags: string[];
    icon: LucideIcon;
    heroImage?: string;
    /** Service-specific project request form */
    requestPath: string;
    about: string[];
    workTypes: ServiceWorkType[];
    included: string[];
    scopeNote: string;
    faqs: ServiceFaq[];
  }
  
  const painting: ServiceData = {
    slug: "paintings", // matches the existing /webservices/paintings link on the landing page
    name: "Painting",
    heading: "Professional Painting Services",
    description:
      "Transform your walls and spaces with skilled painting professionals. Connect with suitable contractors for your painting requirements.",
    tags: ["Interior", "Exterior", "Repainting", "Decorative finishes"],
    icon: PaintRoller,
    heroImage: paintingHero,
    requestPath: "/post-request?service=painting",
    about: [
      "Painting covers more than applying colour. A good job starts with cleaning and repairing the surface, then primer, then the final coats, so the finish lasts.",
      "On BuildConnect you can find contractors for a single room, a full house, or an office. Interior work covers walls and ceilings. Exterior work covers weather-exposed walls that need protective coatings. Repainting refreshes surfaces that are already painted.",
    ],
    workTypes: [
      {
        title: "Interior painting",
        description: "Walls, ceilings, doors and trims inside homes and offices.",
        icon: Home,
      },
      {
        title: "Exterior painting",
        description: "Outer walls, boundary walls and weatherproof coatings.",
        icon: Building2,
      },
      {
        title: "Wall repainting",
        description: "Refresh faded, stained or peeling walls with a new finish.",
        icon: RefreshCw,
      },
      {
        title: "Decorative painting",
        description: "Textures, accent walls and special finishes.",
        icon: Sparkles,
      },
    ],
    included: [
      "Surface preparation and cleaning",
      "Minor crack and hole filling where agreed",
      "Primer application if required",
      "Paint application",
      "Final inspection and cleanup",
    ],
    scopeNote:
      "The actual scope depends on the requirements you agree on and the contractor's quotation. Confirm what is included before work starts.",
    faqs: [
      {
        question: "How much does painting usually cost?",
        answer:
          "Cost depends on the area, the surface condition, the paint you choose and the number of coats. Post your requirements and compare the quotations contractors send you.",
      },
      {
        question: "Do I need to know my wall area?",
        answer:
          "Not exactly. An estimate such as the number of rooms or the size of the house is enough to start. Contractors can confirm measurements when they visit.",
      },
      {
        question: "Can I provide my own paint?",
        answer:
          "Usually yes. Say so in your request, and agree with the contractor who buys the paint and the other materials before work begins.",
      },
      {
        question: "How long does painting usually take?",
        answer:
          "A single room can take a day or two. A full house takes longer, depending on preparation, drying time and weather for exterior work. Ask for a timeline in the quotation.",
      },
    ],
  };
  
  export const services: Record<string, ServiceData> = {
    [painting.slug]: painting,
    // Add the other five services here with the same shape.
  };
  
  export function getService(slug: string | undefined): ServiceData | undefined {
    return slug ? services[slug] : undefined;
  }