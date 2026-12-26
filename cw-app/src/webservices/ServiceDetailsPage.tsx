import { useEffect } from "react";
import { Link, useParams } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { getService } from "../data/services";
import {
  getContractorsForService,
  getProjectsForService,
  usingSampleData,
} from "../data/serviceListings";
import {
  HowItWorks,
  RecommendedContractors,
  RelatedProjects,
  ServiceCTA,

  ServiceHero,
  ServiceInclusions,
  ServiceOverview,
  ServiceTypes,
} from "../components/service/ServiceSections";
import Navbar from "../components/public/Navbar";
import Footer from "../components/public/Footer";

// Slim link under the navbar. Same cream as the page, with the landing page's border colour.
function BackToHome() {
  return (
    <div className="border-b border-[#E5E2DA] bg-[#F7F5F0]">
      <div className="mx-auto max-w-7xl px-5 py-3 sm:px-8">
        <Link
          to="/#projects"
          className="inline-flex items-center gap-2 text-sm font-semibold text-[#777A72] transition-colors hover:text-[#244C3B]"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to home
        </Link>
      </div>
    </div>
  );
}

export default function ServiceDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const service = getService(slug);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (service) document.title = `${service.heading} | BuildConnect`;
  }, [service]);

  return (
    <div className="cw-body bg-[#F7F5F0] text-[#303A34]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Archivo:wght@500;600;700&family=Inter:wght@400;500;600&display=swap');
        .cw-display { font-family: 'Archivo', sans-serif; }
        .cw-body { font-family: 'Inter', sans-serif; }
      `}</style>

      <Navbar />
      <BackToHome />

      {!service ? (
        <main className="mx-auto max-w-xl px-5 py-24 text-center">
          <h1 className="cw-display text-2xl font-bold tracking-tight text-[#303A34]">
            This service page isn&rsquo;t available yet
          </h1>
          <p className="mt-2 text-[#777A72]">
            We couldn&rsquo;t find details for &ldquo;{slug}&rdquo;.
          </p>
          <Link
            to="/#projects"
            className="mt-6 inline-flex items-center rounded-md bg-[#244C3B] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1c3b2d]"
          >
            See all services
          </Link>
        </main>
      ) : (
        <main>
          <ServiceHero service={service} />
          <ServiceOverview service={service} />
          <ServiceTypes service={service} />
          <ServiceInclusions service={service} />
          <HowItWorks />
          <RelatedProjects
            service={service}
            projects={getProjectsForService(service.slug)}
            isSample={usingSampleData}
          />
          <RecommendedContractors
            service={service}
            contractors={getContractorsForService(service.slug)}
            isSample={usingSampleData}
          />
    
          <ServiceCTA service={service} />
        </main>
      )}

      <Footer />
    </div>
  );
}