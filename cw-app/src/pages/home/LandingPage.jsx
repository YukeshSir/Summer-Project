import Navbar from "../../components/public/Navbar";
import HomePage from "../../components/public/Home";

import HowItWorks from "../../components/public/HowItWorks";

import ContractorCTA from "../../components/public/ContractorCTA";

import Footer from "../../components/public/Footer";
import PopularServices from "../../components/public/PopularServices";
import FindContractors from "../../components/public/FindContractors";

import RecentProjects from "../../components/public/RecentProjects";
export default function LandingPage() {
  return (
    <>
      <Navbar />

      <main>
        <HomePage />
        <PopularServices />
        <FindContractors />
        <HowItWorks />
        <RecentProjects/>
        <ContractorCTA />
       
      </main>

      <Footer />
    </>
  );
}