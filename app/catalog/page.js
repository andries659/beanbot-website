import CatalogBrowser from "../../components/CatalogBrowser";
import "../bean.css";
import "../features/features.css";
import "./catalog.css";

export const metadata = {
  title: "Catalog",
  description: "Every shop item, crate drop and collectible in BeanBot.",
};

export default function Catalog() {
  return (
    <main className="wrap">
      <h1>Catalog</h1>
      <p>Everything you can buy, open and collect. Looking for commands? Those are on the Features page.</p>
      <CatalogBrowser />
    </main>
  );
}
