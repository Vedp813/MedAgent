import PharmacyFinder from "@/components/pharmacy/PharmacyFinder";

// Search pharmacies directly. The chat (Ask) can show the same map in a reply.
export default function Pharmacies() {
  return (
    <section className="space-y-3">
      <h1 className="text-xl font-medium">Pharmacies near you</h1>
      <PharmacyFinder />
    </section>
  );
}
