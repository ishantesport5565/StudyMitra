import { DEFAULT_PLANS } from "../../config/plans.config";
import { LandingInteractive } from "@/components/landing/LandingInteractive";

export default function HomePage() {
  return <LandingInteractive plans={Object.values(DEFAULT_PLANS)} />;
}
