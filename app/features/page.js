import { features } from "../../content/features";
import FeatureBrowser from "../../components/FeatureBrowser";
import "../bean.css";
import "./features.css";

export const metadata = { title: "Features" };

export default function Features() {
  return (
    <main className="wrap">
      <h1>Features</h1>
      <p>Everything the bot can do. Click a command to copy it.</p>
      <FeatureBrowser groups={features} />
    </main>
  );
}
