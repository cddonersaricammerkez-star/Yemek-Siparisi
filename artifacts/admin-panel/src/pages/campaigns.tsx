import { useLocation } from "wouter";
import { CampaignModal } from "@/components/campaign-modal";

export default function CampaignsPage() {
  const [, navigate] = useLocation();
  return <CampaignModal onClose={() => navigate("/")} />;
}
